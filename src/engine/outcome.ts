// Application des résultats d'une séance aux données (fonction pure).

import { byId } from './exercises';
import { effectiveLevel } from './generate';
import { progressAfterSession, resetAfterRegression } from './progress';
import { weeksSince } from './dates';
import { levelsOf } from './levels';
import { regressionsAfterSession } from './pain';
import { PARAMS } from './params';
import type { AppData, Exercise, Family, GeneratedSession, ISODate, Levels, PainEvent, SessionLog, Zone } from './types';

export interface SessionOutcome {
  actualMinutes: number;
  tooHard: Record<string, number>;
  painEvents: PainEvent[];
  painStops: { exercise: Exercise; intensity: number }[];
  tierDown: boolean;
  completed: boolean;
  stoppedBySignal?: string;
  rpe: number;
  pain: number;
  painZone?: Zone;
  note?: string;
}

/** Niveau maximal permis aujourd'hui pour une famille (palier de l'épaule, sol, espace). */
function ceilingFor(data: AppData, date: ISODate) {
  const all6 = { knee: 6, hip: 6, push: 6, pull: 6, scap: 6, coreFront: 6, coreLat: 6, coreBack: 6, hams: 6, agility: 6, cardio: 6 } as Levels;
  const week = weeksSince(data.profile!.cycleStart, date);
  return (f: Family) => effectiveLevel(f, { profile: data.profile!, levels: all6, excluded: new Set(), noHeadRisk: false }, week);
}

/** Régressions, palier de l'épaule et progression, calculés ensemble (fonction pure). */
function compute(data: AppData, s: GeneratedSession, o: SessionOutcome, date: ISODate) {
  const levels = levelsOf(data);
  const reg = regressionsAfterSession(levels, o.tooHard, o.painStops, byId);
  const shoulderPainAfter = s.upper && (o.painZone === 'epaule_droite' || o.painZone === 'epaule_gauche') && o.pain >= PARAMS.pain.upperStopAt;
  const tierDown = o.tierDown || shoulderPainAfter;
  let progress = resetAfterRegression(data.progress ?? {}, levels, reg.levels, date);
  let newLevels = reg.levels;
  const changes = [...reg.changes];
  if (reg.changes.length === 0) {
    const p = progressAfterSession({ ...data, progress }, s, { ...o, tierDown }, reg.levels, date, ceilingFor(data, date));
    progress = p.progress;
    newLevels = p.levels;
    changes.push(...p.changes);
  }
  if (tierDown && data.profile!.shoulderTier > 1) changes.push(`Épaule : palier ${data.profile!.shoulderTier} → ${data.profile!.shoulderTier - 1}.`);
  return { levels: newLevels, progress, tierDown, changes };
}

/** Familles de force présentes dans la séance (blocs A et B). */
function familiesOf(s: GeneratedSession): Family[] {
  const out = new Set<Family>();
  for (const b of s.blocks) if (b.key === 'A' || b.key === 'B') for (const i of b.items) out.add(i.exercise.family as Family);
  return [...out];
}

/** Ajustements affichés au bilan, avant l'enregistrement. */
export function previewChanges(data: AppData, s: GeneratedSession, o: SessionOutcome, date: ISODate): string[] {
  return compute(data, s, o, date).changes;
}

export function applySession(data: AppData, s: GeneratedSession, o: SessionOutcome, id: string, date: ISODate): AppData {
  const c = compute(data, s, o, date);
  const tierDown = c.tierDown;
  const profile = { ...data.profile! };
  if (tierDown && profile.shoulderTier > 1) {
    profile.shoulderTier -= 1;
    profile.shoulderTierChangedOn = date;
  } else if (tierDown) profile.shoulderTierChangedOn = date;
  const log: SessionLog = {
    id, date, dayType: s.dayType, intensity: s.intensity, plannedMinutes: s.estimatedMinutes, actualMinutes: o.actualMinutes,
    rpe: o.rpe, pain: o.pain, painZone: o.painZone, note: o.note, upper: s.upper, stoppedBySignal: o.stoppedBySignal,
    tooHard: Object.keys(o.tooHard), completed: o.completed,
    families: familiesOf(s),
  };
  const pains = [...data.pains, ...o.painEvents];
  if (o.pain > 0 && o.painZone) pains.push({ id: id + 'p', date, zone: o.painZone, intensity: o.pain });
  // Signal d'alerte : verrou jusqu'à la validation de la reprise (règles 1 et 2)
  const stopLock = o.stoppedBySignal ? { since: date, signal: o.stoppedBySignal, symptomsGone: false, medicalOk: false } : data.stopLock;
  return { ...data, profile, levels: c.levels, progress: c.progress, sessions: [...data.sessions, log], pains, stopLock };
}
