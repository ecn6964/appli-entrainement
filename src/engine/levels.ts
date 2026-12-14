// Tests d'entrée → niveau de départ par famille (programme.md §2).

import { PARAMS } from './params';
import type { Family, Levels, Profile, TestResults } from './types';

function lookup(table: [number, number][], value: number): number {
  for (const [threshold, level] of table) if (value >= threshold) return level;
  return 1;
}

function lookupMax(table: [number, number][], value: number): number {
  for (const [max, level] of table) if (value <= max) return level;
  return 1;
}

/** Niveaux enregistrés, complétés par les valeurs par défaut (familles ajoutées après coup). */
export function levelsOf(data: { levels?: Levels }): Levels {
  return { ...(PARAMS.defaultLevels as Levels), ...(data.levels ?? {}) };
}

export interface LevelResult {
  levels: Levels;
  notes: string[];
  /** Points à signaler au rôle KI (asymétries, douleur). */
  flags: string[];
}

export function levelsFromTests(t: TestResults, profile: Profile): LevelResult {
  const L: Levels = { ...(PARAMS.defaultLevels as Levels) };
  const notes: string[] = [];
  const flags: string[] = [];
  const tt = PARAMS.testToLevel;

  if (t.squat60s != null) L.knee = lookup(tt.squat60s, t.squat60s);
  if (t.bridgeLeft != null && t.bridgeRight != null) {
    const min = Math.min(t.bridgeLeft, t.bridgeRight);
    const max = Math.max(t.bridgeLeft, t.bridgeRight);
    L.hip = lookup(tt.bridgeMin, min);
    if (max > 0 && (max - min) / max > PARAMS.asymmetryFlag)
      flags.push(`Pont unilatéral : écart gauche-droite de ${Math.round(((max - min) / max) * 100)} % (seuil 15 %).`);
  }
  if (t.plankSec != null) {
    L.coreFront = lookup(tt.plankSec, t.plankSec);
    L.coreLat = Math.max(1, L.coreFront - 1);
  }
  if (t.pushupsRIR3 != null) L.push = lookup(tt.pushupsRIR3, t.pushupsRIR3);
  if (profile.equipment.bands && t.bandRowRIR2 != null) L.pull = lookup(tt.bandRowRIR2, t.bandRowRIR2);
  if (!profile.equipment.bands) notes.push('Sans bande, le tirage reste très peu dosable : un jeu de bandes avec ancrage de porte est recommandé.');
  if (t.squareTouches != null) L.agility = lookup(tt.squareTouches, t.squareTouches);
  if (t.stepHR1min != null) L.cardio = lookupMax(tt.stepHR1minMax, t.stepHR1min);

  const balance = minDefined(t.balanceOpenLeft, t.balanceOpenRight);
  if (balance != null && balance < PARAMS.agility.balanceMinForDirectionChanges) {
    L.agility = Math.min(L.agility, PARAMS.agility.levelCapIfPoorBalance);
    notes.push(`Équilibre yeux ouverts < ${PARAMS.agility.balanceMinForDirectionChanges} s : agilité limitée à l’équilibre et la coordination lente.`);
  }
  const bl = t.balanceOpenLeft, br = t.balanceOpenRight;
  if (bl != null && br != null && Math.max(bl, br) > 0 && Math.abs(bl - br) / Math.max(bl, br) > PARAMS.asymmetryFlag)
    flags.push('Équilibre unipodal : asymétrie gauche-droite supérieure à 15 %.');
  const kl = t.mobility?.kneeWallLeft, kr = t.mobility?.kneeWallRight;
  if (kl != null && kr != null && Math.max(kl, kr) > 0 && Math.abs(kl - kr) / Math.max(kl, kr) > PARAMS.asymmetryFlag)
    flags.push('Cheville genou-mur : asymétrie supérieure à 15 %.');
  if (t.painDuringTest) flags.push(`Douleur pendant un test : ${t.painDuringTest}`);

  return { levels: clampAll(L), notes, flags };
}

function minDefined(a?: number, b?: number): number | null {
  if (a == null && b == null) return null;
  if (a == null) return b!;
  if (b == null) return a;
  return Math.min(a, b);
}

function clampAll(L: Levels): Levels {
  const out = { ...L };
  (Object.keys(out) as Family[]).forEach((k) => (out[k] = Math.max(1, Math.min(6, Math.round(out[k])))));
  return out;
}

/** Niveau d'agilité effectif selon l'espace et le sol (programme.md §1.6). */
export function agilityCap(profile: Profile): number {
  let cap = 6;
  if (profile.slipperyFloor) cap = Math.min(cap, PARAMS.agility.levelCapIfSlippery);
  if (profile.spaceM2 < 4) cap = Math.min(cap, PARAMS.agility.levelCapSmallSpace);
  return cap;
}
