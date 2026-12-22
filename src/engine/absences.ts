// Séances de club ou de kiné annulées plusieurs fois de suite (decisions.md, 2026-12-22).
// - 1 ou 2 semaines sans club : elles n'entrent pas dans la moyenne de charge (voir load.ts), les séances maison
//   restent donc normales au retour. Au-delà, elles comptent et la reprise est progressive.
// - 3 séances de kiné annulées de suite : pas de nouvelle variante pour ce qui charge l'épaule en reprise,
//   jusqu'à la prochaine séance de kiné.
// Rien n'est ajouté ni rattrapé. Dépend seulement des dates et des paramètres : utilisable par load.ts et progress.ts.

import { addDays, mondayOf, weekday } from './dates';
import { PARAMS } from './params';
import type { AppData, ISODate } from './types';

/** Fenêtre de 7 jours finissant à `end` avec une séance de club annulée et aucune séance de club faite. */
export function clubMissedIn(data: AppData, end: ISODate): boolean {
  const start = addDays(end, -6);
  const inside = (d: ISODate) => d >= start && d <= end;
  return (data.clubSkips ?? []).some((x) => inside(x.date)) && !data.club.some((k) => inside(k.date));
}

/** Fenêtres de 7 jours sans club parmi celles qui servent à la moyenne de charge (les `chronicLookbackWeeks` avant `end`). */
export function clubMissedWindows(data: AppData, end: ISODate): number {
  let n = 0;
  for (let w = 1; w <= PARAMS.load.chronicLookbackWeeks; w++) if (clubMissedIn(data, addDays(end, -7 * w))) n++;
  return n;
}

/** Nombre de semaines (lundi → dimanche) de suite sans club, juste avant la semaine de `date`. */
export function weeksWithoutClubBefore(data: AppData, date: ISODate): number {
  let n = 0;
  for (let end = addDays(mondayOf(date), -1); clubMissedIn(data, end); end = addDays(end, -7)) n++;
  return n;
}

/** Première séance de club après un arrêt assez long pour demander une reprise progressive ? Renvoie la durée de l'arrêt en semaines. */
export function clubReturnAfter(data: AppData, date: ISODate): number | null {
  const mon = mondayOf(date);
  if (data.club.some((k) => k.date >= mon && k.date < date)) return null;
  const n = weeksWithoutClubBefore(data, date);
  return n > PARAMS.load.clubMissedWeeksExcludedMax ? n : null;
}

/**
 * Séances de kiné habituelles annulées de suite jusqu'à `date` incluse. Une séance déplacée a lieu : elle remet à zéro.
 * La kiné prévue le jour même ne remet à zéro que le lendemain (elle peut avoir lieu après la séance maison).
 */
export function kineCancelledInARow(data: AppData, date: ISODate): number {
  const days = data.profile?.kineDays ?? [];
  const moves = (data.kineMoves ?? []).filter((m) => days.includes(weekday(m.date)));
  if (moves.length === 0) return 0;
  const first = moves.reduce((a, m) => (m.date < a ? m.date : a), date);
  let n = 0;
  for (let d = date; d >= first; d = addDays(d, -1)) {
    const own = days.includes(weekday(d)) ? moves.find((m) => m.date === d) : undefined;
    const held = (days.includes(weekday(d)) && !own) || moves.some((m) => m.to === d);
    if (held && d !== date) break;
    if (own && !own.to) n++;
  }
  return n;
}

/** Suivi de kiné interrompu : pas de nouvelle variante ni de palier supérieur pour l'épaule en reprise. */
export function shoulderProgressPaused(data: AppData, date: ISODate): boolean {
  return !!data.profile?.rehabShoulder && kineCancelledInARow(data, date) >= PARAMS.shoulder.kineCancelledPause;
}
