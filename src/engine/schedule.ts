// Calendrier des décharges (programmée et anticipée). Sans dépendance au reste du moteur,
// pour être utilisable par le calcul de charge (load.ts) comme par la décharge anticipée (deload.ts).

import { addDays, cycleWeek, diffDays, mondayOf } from './dates';
import { PARAMS } from './params';
import type { AppData, Deload, ISODate } from './types';

export function activeDeload(data: AppData, date: ISODate): Deload | undefined {
  return (data.deloads ?? []).find((d) => !d.cancelledOn && d.start <= date && date <= d.end);
}

/**
 * Semaine de décharge programmée (programme.md §6, règle de sécurité 8).
 * Par défaut : semaines 4, 8 et 12 du cycle. Après une décharge anticipée (non annulée), le calendrier est recalé
 * (decisions.md, 2026-12-13) : 3 semaines normales complètes après sa fin, puis une décharge toutes les 4 semaines.
 * Ainsi deux décharges ne se suivent jamais à 1 ou 2 semaines d'écart, et l'écart reste de 4 à 5 semaines (règle 8 : 4 à 6).
 * `after` : la décharge anticipée qui a recalé le calendrier, s'il y en a une.
 */
export function scheduledDeload(data: AppData, date: ISODate): { on: boolean; after?: Deload } {
  const p = data.profile;
  if (!p?.cycleStart) return { on: false };
  const C = PARAMS.cycle;
  const last = (data.deloads ?? []).filter((d) => !d.cancelledOn && d.start <= date).sort((a, b) => b.start.localeCompare(a.start))[0];
  if (!last) return { on: C.deloadWeeks.includes(cycleWeek(p.cycleStart, date, C.lengthWeeks)) };
  const first = nextScheduledAfter(last);
  const d = diffDays(mondayOf(date), first);
  return { on: d >= 0 && d % (C.deloadEveryWeeks * 7) === 0, after: last };
}

/** Lundi de la première décharge programmée après une décharge anticipée. */
export function nextScheduledAfter(d: Deload): ISODate {
  return addDays(mondayOf(d.end), 7 * (1 + PARAMS.cycle.normalWeeksAfterEarlyDeload));
}


/** Jour de décharge, programmée ou anticipée. */
export function isDeloadDay(data: AppData, date: ISODate): boolean {
  return scheduledDeload(data, date).on || !!activeDeload(data, date);
}
