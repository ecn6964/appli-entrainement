// Application des résultats d'une séance aux données (fonction pure).

import { byId } from './exercises';
import { regressionsAfterSession } from './pain';
import { PARAMS } from './params';
import type { AppData, Exercise, GeneratedSession, ISODate, Levels, PainEvent, SessionLog, Zone } from './types';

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

export function previewChanges(data: AppData, o: Pick<SessionOutcome, 'tooHard' | 'painStops' | 'tierDown'>): string[] {
  const levels = data.levels ?? (PARAMS.defaultLevels as Levels);
  const r = regressionsAfterSession(levels, o.tooHard, o.painStops, byId);
  const out = [...r.changes];
  if (o.tierDown && data.profile!.shoulderTier > 1) out.push(`Épaule : palier ${data.profile!.shoulderTier} → ${data.profile!.shoulderTier - 1}.`);
  return out;
}

export function applySession(data: AppData, s: GeneratedSession, o: SessionOutcome, id: string, date: ISODate): AppData {
  const levels = data.levels ?? (PARAMS.defaultLevels as Levels);
  const reg = regressionsAfterSession(levels, o.tooHard, o.painStops, byId);
  const shoulderPainAfter = s.upper && (o.painZone === 'epaule_droite' || o.painZone === 'epaule_gauche') && o.pain >= PARAMS.pain.upperStopAt;
  const tierDown = o.tierDown || shoulderPainAfter;
  const profile = { ...data.profile! };
  if (tierDown && profile.shoulderTier > 1) {
    profile.shoulderTier -= 1;
    profile.shoulderTierChangedOn = date;
  } else if (tierDown) profile.shoulderTierChangedOn = date;
  const log: SessionLog = {
    id, date, dayType: s.dayType, intensity: s.intensity, plannedMinutes: s.estimatedMinutes, actualMinutes: o.actualMinutes,
    rpe: o.rpe, pain: o.pain, painZone: o.painZone, note: o.note, upper: s.upper, stoppedBySignal: o.stoppedBySignal,
    tooHard: Object.keys(o.tooHard), completed: o.completed,
  };
  const pains = [...data.pains, ...o.painEvents];
  if (o.pain > 0 && o.painZone) pains.push({ id: id + 'p', date, zone: o.painZone, intensity: o.pain });
  return { ...data, profile, levels: reg.levels, sessions: [...data.sessions, log], pains };
}
