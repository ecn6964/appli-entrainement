// Charge d'entraînement (programme.md §7) : sRPE = RPE × minutes (Foster, 2001).

import { clubMissedIn, clubMissedWindows } from './absences';
import { addDays, diffDays } from './dates';
import { PARAMS } from './params';
import { isDeloadDay } from './schedule';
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

/**
 * Moyenne hebdo des 4 semaines précédant la fenêtre de 7 jours. null si historique insuffisant.
 * Règle de sécurité 7 : « la remontée après une décharge n'est pas une hausse ». Une fenêtre passée
 * surtout en décharge (4 jours sur 7 ou plus) n'entre donc pas dans la moyenne : on remonte d'une semaine
 * de plus (au plus `load.chronicLookbackWeeks`). Sinon, chaque décharge abaissait la moyenne et le plafond
 * allégeait les séances normales des semaines suivantes (decisions.md, 2026-12-14).
 * Même logique pour 1 ou 2 semaines sans club (decisions.md, 2026-12-22). À partir de 3 sur la période,
 * toutes comptent : la moyenne baisse vraiment et la reprise est progressive.
 */
export function chronicWeeklyAverage(data: AppData, end: ISODate): number | null {
  const first = earliestLog(data);
  if (!first || diffDays(end, first) < 14) return null;
  const missed = clubMissedWindows(data, end);
  const skipMissed = missed > 0 && missed <= PARAMS.load.clubMissedWeeksExcludedMax;
  // Sans autre semaine de référence (tout début), on garde les semaines sans club : le plafond ne disparaît jamais.
  return (skipMissed ? averageBefore(data, end, first, true) : null) ?? averageBefore(data, end, first, false);
}

function averageBefore(data: AppData, end: ISODate, first: ISODate, skipMissed: boolean): number | null {
  let t = 0;
  let weeks = 0;
  for (let w = 1; w <= PARAMS.load.chronicLookbackWeeks && weeks < PARAMS.load.chronicWeeks; w++) {
    const wEnd = addDays(end, -7 * w);
    // Fenêtre commencée avant le premier enregistrement : incomplète, elle sous-estimerait la moyenne.
    if (diffDays(addDays(wEnd, -6), first) < 0) break;
    if (deloadDaysIn(data, wEnd) >= 4) continue;
    if (skipMissed && clubMissedIn(data, wEnd)) continue;
    t += rollingWeekLoad(data, wEnd);
    weeks++;
  }
  return weeks ? t / weeks : null;
}

function deloadDaysIn(data: AppData, end: ISODate): number {
  let n = 0;
  for (let i = 0; i < 7; i++) if (isDeloadDay(data, addDays(end, -i))) n++;
  return n;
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
