// Charge d'entraînement (programme.md §7) : sRPE = RPE × minutes (Foster, 2001).

import { addDays, diffDays } from './dates';
import type { AppData, ISODate } from './types';

export interface DayLoad {
  date: ISODate;
  home: number;
  club: number;
  total: number;
  /** Intensité haute ce jour-là (séance maison ou sport en club). */
  high: boolean;
}

export function dayLoad(data: AppData, date: ISODate, highRPE = 7): DayLoad {
  const s = data.sessions.filter((x) => x.date === date);
  const k = data.club.filter((x) => x.date === date);
  const home = s.reduce((a, x) => a + x.rpe * x.actualMinutes, 0);
  const club = k.reduce((a, x) => a + x.rpe * x.minutes, 0);
  const high = s.some((x) => x.rpe >= highRPE) || k.some((x) => x.rpe >= highRPE);
  return { date, home, club, total: home + club, high };
}

/** Somme des charges sur les 7 jours se terminant à `end` (inclus). */
export function rollingWeekLoad(data: AppData, end: ISODate): number {
  let t = 0;
  for (let i = 0; i < 7; i++) t += dayLoad(data, addDays(end, -i)).total;
  return t;
}

/** Moyenne hebdo des 4 semaines précédant la fenêtre de 7 jours. null si historique insuffisant. */
export function chronicWeeklyAverage(data: AppData, end: ISODate): number | null {
  const first = earliestLog(data);
  if (!first || diffDays(end, first) < 14) return null;
  let t = 0;
  let weeks = 0;
  for (let w = 1; w <= 4; w++) {
    const wEnd = addDays(end, -7 * w);
    if (diffDays(wEnd, first) < 0) break;
    t += rollingWeekLoad(data, wEnd);
    weeks++;
  }
  return weeks ? t / weeks : null;
}

/** Ratio aigu/chronique : affiché comme indicateur seulement (confiance faible). */
export function acwr(data: AppData, end: ISODate): number | null {
  const c = chronicWeeklyAverage(data, end);
  if (!c) return null;
  return rollingWeekLoad(data, end) / c;
}

/** Monotonie = moyenne quotidienne / écart-type sur 7 jours. */
export function monotony(data: AppData, end: ISODate): number | null {
  const v: number[] = [];
  for (let i = 0; i < 7; i++) v.push(dayLoad(data, addDays(end, -i)).total);
  const mean = v.reduce((a, b) => a + b, 0) / 7;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / 7);
  if (mean === 0 || sd === 0) return null;
  return mean / sd;
}

function earliestLog(data: AppData): ISODate | null {
  const dates = [...data.sessions.map((s) => s.date), ...data.club.map((k) => k.date)].sort();
  return dates[0] ?? null;
}
