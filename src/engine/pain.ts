// Douleur pendant l'exercice (règle de sécurité 6) et régressions persistantes (programme.md §5, §10).

import { PARAMS } from './params';
import type { Exercise, Levels, Zone, Family } from './types';

export type PainAction = 'continue' | 'regress' | 'stop';

export function isUpperContext(e: Exercise | undefined, zone: Zone): boolean {
  return zone === 'epaule_droite' || zone === 'epaule_gauche' || !!e?.upper;
}

/** Que faire face à une douleur de 0 à 10 pendant un exercice ? */
export function painAction(e: Exercise | undefined, intensity: number, zone: Zone): { action: PainAction; message: string; tierDown: boolean } {
  const P = PARAMS.pain;
  if (isUpperContext(e, zone)) {
    // Seuil validé par le kiné : haut du corps OK seulement si douleur strictement < 3/10.
    if (intensity >= P.upperStopAt)
      return { action: 'stop', tierDown: true, message: `Douleur ${intensity}/10 à l’épaule : on arrête cet exercice et on redescend d’un palier (seuil du kiné : moins de 3/10).` };
    return { action: 'continue', tierDown: false, message: `Douleur ${intensity}/10 : tu peux continuer, en restant sous 3/10.` };
  }
  if (intensity <= P.continueMax) return { action: 'continue', tierDown: false, message: `Douleur ${intensity}/10 : tu peux continuer. Elle doit être revenue à la normale demain matin.` };
  if (intensity <= P.regressMax) return { action: 'regress', tierDown: false, message: `Douleur ${intensity}/10 : on passe à une variante plus facile.` };
  return { action: 'stop', tierDown: false, message: `Douleur ${intensity}/10 : on arrête cet exercice. Si elle est vive, articulaire, irradiante ou dure plus de 72 h, consulte un médecin ou ton kiné.` };
}

/** Régressions à appliquer après une séance : « trop dur » 2 fois sur un exercice, ou douleur ≥ 4. */
export function regressionsAfterSession(
  levels: Levels,
  tooHardCounts: Record<string, number>,
  painStops: { exercise: Exercise; intensity: number }[],
  byIdFn: (id: string) => Exercise | undefined,
): { levels: Levels; changes: string[] } {
  const out = { ...levels };
  const changes: string[] = [];
  const touched = new Set<Family>();
  const down = (f: Family, why: string) => {
    if (touched.has(f)) return;
    touched.add(f);
    const before = out[f];
    out[f] = Math.max(1, before - 1);
    if (out[f] !== before) changes.push(`${why} : niveau ${before} → ${out[f]}.`);
  };
  for (const [id, n] of Object.entries(tooHardCounts)) {
    const e = byIdFn(id);
    if (!e || n < 2 || !(e.family in out)) continue;
    down(e.family as Family, `« Trop dur » 2 fois sur « ${e.name} »`);
  }
  for (const p of painStops) {
    if (p.intensity >= 4 && p.exercise.family in out && !p.exercise.upper)
      down(p.exercise.family as Family, `Douleur ${p.intensity}/10 sur « ${p.exercise.name} »`);
  }
  return { levels: out, changes };
}

/** Palier épaule : peut-on monter ? (2 semaines sans douleur ≥ 3 sur les séances haut du corps) */
export function canTierUp(tier: number, upperSessionPains: { date: string; pain: number }[], lastTierChange: string | undefined, today: string, diffDays: (a: string, b: string) => number): boolean {
  if (tier >= 5) return false;
  if (lastTierChange && diffDays(today, lastTierChange) < PARAMS.shoulder.weeksBeforeTierUp * 7) return false;
  const recent = upperSessionPains.filter((p) => diffDays(today, p.date) <= PARAMS.shoulder.weeksBeforeTierUp * 7);
  return recent.length >= 2 && recent.every((p) => p.pain < PARAMS.pain.upperStopAt);
}
