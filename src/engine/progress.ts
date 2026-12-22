// Double progression (programme.md §5) : d'abord les répétitions dans la fourchette, puis la variante suivante.
// Fonctions pures. Une seule variable augmente à la fois (règle de sécurité 7) :
// une séance réussie fait monter soit les répétitions, soit le niveau d'UNE famille, jamais les deux.

import { shoulderProgressPaused } from './absences';
import { diffDays, weeksSince } from './dates';
import { LIBRARY } from './exercises';
import { PARAMS } from './params';
import type { AppData, Exercise, Family, FamilyProgress, GeneratedSession, ISODate, Levels, PlannedItem } from './types';

/** Familles qui progressent automatiquement. Agilité et cardio : plus tard (progression par durée puis ratio). */
export const PROGRESSING: Family[] = ['knee', 'hip', 'push', 'pull', 'scap', 'coreFront', 'coreLat', 'coreBack', 'hams'];
/** Familles qui chargent l'épaule : montée de niveau seulement si l'épaule est restée sous 3/10 pendant 2 semaines. */
const SHOULDER_LOADED: Family[] = ['push', 'pull', 'scap', 'coreLat', 'coreBack'];

export function stepOf(data: AppData, f: Family): number {
  return data.progress?.[f]?.step ?? 0;
}

/** Nombre de crans dans la fourchette d'un exercice. */
export function maxStep(e: Exercise): number {
  if (e.mode === 'time') return PARAMS.progression.timeSteps;
  const [lo, hi] = e.reps ?? [8, 12];
  return Math.max(0, hi - lo);
}

/** Cible du jour (répétitions ou secondes) selon l'intensité et la position dans la fourchette. */
export function targetFor(e: Exercise, intensity: string, step: number): number {
  const s = Math.max(0, Math.min(step, maxStep(e)));
  if (e.mode === 'time') {
    const base = e.seconds ?? 30;
    if (intensity === 'deload') return Math.round(base * 0.75);
    return intensity === 'normal' ? base + s * PARAMS.progression.timeStepSeconds : base;
  }
  const [lo] = e.reps ?? [8, 12];
  return intensity === 'normal' ? lo + s : lo;
}

/** Items des blocs de force qui comptent pour la progression d'une famille (les variantes « légères » ne comptent pas). */
function countingItems(s: GeneratedSession): PlannedItem[] {
  const out: PlannedItem[] = [];
  for (const b of s.blocks) {
    if (b.key !== 'A' && b.key !== 'B') continue;
    for (const it of b.items) {
      const f = it.exercise.family as Family;
      if (!PROGRESSING.includes(f)) continue;
      if (it.heavy || f === 'coreFront' || f === 'coreLat' || f === 'coreBack' || f === 'scap') out.push(it);
    }
  }
  return out;
}

export interface ProgressInput {
  rpe: number;
  pain: number;
  completed: boolean;
  stoppedBySignal?: string;
  tooHard: Record<string, number>;
  painEvents: { intensity: number }[];
  painStops: unknown[];
  tierDown: boolean;
}

/** Pourquoi la séance ne fait pas progresser (vide = elle compte). */
export function progressBlockers(s: GeneratedSession, o: ProgressInput): string[] {
  const out: string[] = [];
  if (s.intensity !== 'normal') out.push('séance d’introduction, allégée ou de décharge');
  if (!o.completed || o.stoppedBySignal) out.push('séance non terminée');
  if (o.rpe > s.plannedRPE) out.push(`effort ${o.rpe}/10 au-dessus de l’effort visé (${s.plannedRPE}/10)`);
  if (o.pain > PARAMS.progression.maxPain || o.painEvents.some((p) => p.intensity > PARAMS.progression.maxPain) || o.painStops.length > 0)
    out.push('douleur pendant ou après la séance');
  if (o.tierDown) out.push('épaule redescendue d’un palier');
  return out;
}

/** L'épaule en reprise est-elle restée sous 3/10 sur les séances haut du corps des 2 dernières semaines ? */
function shoulderQuiet(data: AppData, date: ISODate): boolean {
  const days = PARAMS.shoulder.weeksBeforeTierUp * 7;
  const recent = data.sessions.filter((x) => x.upper && diffDays(date, x.date) <= days && diffDays(date, x.date) >= 0);
  const morning = data.readiness.filter((r) => diffDays(date, r.date) <= days && diffDays(date, r.date) >= 0);
  const shoulderPain = (z?: string) => z === 'epaule_droite' || z === 'epaule_gauche';
  return recent.length >= 2
    && recent.every((x) => !(shoulderPain(x.painZone) || x.painZone == null) || x.pain < PARAMS.pain.upperStopAt)
    && morning.every((r) => (r.shoulderPain ?? 0) < PARAMS.pain.upperStopAt && r.shoulderBackToBaseline !== false)
    && !data.pains.some((p) => shoulderPain(p.zone) && p.intensity >= PARAMS.pain.upperStopAt && diffDays(date, p.date) <= days);
}

/** Existe-t-il une variante disponible au niveau supérieur ? */
function hasLevel(f: Family, level: number, track: Exercise['track']): boolean {
  return LIBRARY.some((e) => e.family === f && e.level === level && (track == null || e.track == null || e.track === track));
}

export interface ProgressResult {
  levels: Levels;
  progress: Partial<Record<Family, FamilyProgress>>;
  changes: string[];
}

/**
 * Progression après une séance réussie.
 * `ceiling(f)` donne le niveau maximal permis aujourd'hui (palier de l'épaule, sol, espace).
 */
export function progressAfterSession(
  data: AppData, s: GeneratedSession, o: ProgressInput, levels: Levels, date: ISODate,
  ceiling: (f: Family) => number,
): ProgressResult {
  const progress = { ...(data.progress ?? {}) };
  const out = { ...levels };
  const changes: string[] = [];
  if (progressBlockers(s, o).length > 0) return { levels: out, progress, changes };

  const tooHardFamilies = new Set(Object.keys(o.tooHard).map((id) => LIBRARY.find((e) => e.id === id)?.family).filter(Boolean));
  const items = countingItems(s).filter((it) => !tooHardFamilies.has(it.exercise.family));
  // Une entrée par famille : l'exercice principal (le premier rencontré).
  const byFamily = new Map<Family, PlannedItem>();
  for (const it of items) if (!byFamily.has(it.exercise.family as Family)) byFamily.set(it.exercise.family as Family, it);

  const weeks = weeksSince(data.profile?.cycleStart, date);
  const rehab = !!data.profile?.rehabShoulder;

  // 1. Une famille en haut de fourchette peut passer à la variante suivante (une seule par séance).
  for (const [f, it] of byFamily) {
    const e = it.exercise;
    if (stepOf(data, f) < maxStep(e)) continue;
    if (e.level !== levels[f]) continue; // variante de repli (zone ménagée, matériel) : ne prouve pas le niveau
    if (weeks < PARAMS.progression.levelUpFromWeek) continue; // bloc 1 : tolérance des tissus, pas de nouvelle variante
    const last = progress[f]?.levelChangedOn;
    if (last && diffDays(date, last) < PARAMS.progression.minDaysBetweenLevelUps) continue;
    if (rehab && SHOULDER_LOADED.includes(f) && (!shoulderQuiet(data, date) || shoulderProgressPaused(data, date))) continue;
    const next = levels[f] + 1;
    if (next > Math.min(6, ceiling(f)) || !hasLevel(f, next, e.track)) continue;
    out[f] = next;
    progress[f] = { step: 0, levelChangedOn: date };
    changes.push(`${familyLabel(f)} : variante suivante (niveau ${levels[f]} → ${next}), on repart en bas de fourchette.`);
    return { levels: out, progress, changes };
  }

  // 2. Sinon, les répétitions (ou secondes) montent d'un cran dans chaque famille réussie.
  for (const [f, it] of byFamily) {
    const e = it.exercise;
    const step = stepOf(data, f);
    if (step >= maxStep(e)) continue;
    progress[f] = { ...progress[f], step: step + 1 };
    const before = targetFor(e, 'normal', step);
    const after = targetFor(e, 'normal', step + 1);
    const unit = e.mode === 'time' ? ' s' : ' rép.';
    changes.push(`${e.name} : ${before} → ${after}${unit}${e.perSide ? ' par côté' : ''}.`);
  }
  return { levels: out, progress, changes };
}

/** Après une descente de niveau : on repart en bas de fourchette et on note la date. */
export function resetAfterRegression(progress: Partial<Record<Family, FamilyProgress>>, before: Levels, after: Levels, date: ISODate) {
  const out = { ...progress };
  (Object.keys(after) as Family[]).forEach((f) => {
    if (after[f] < before[f]) out[f] = { step: 0, levelChangedOn: date };
  });
  return out;
}

const LABELS: Record<Family, string> = {
  knee: 'Jambes (genou)', hip: 'Hanches', push: 'Poussée', pull: 'Tirage', scap: 'Omoplates',
  coreFront: 'Gainage', coreLat: 'Gainage latéral', coreBack: 'Gainage arrière', hams: 'Ischios', agility: 'Agilité', cardio: 'Cardio',
};
export function familyLabel(f: Family): string {
  return LABELS[f];
}
