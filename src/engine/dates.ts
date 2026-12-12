import type { ISODate, Weekday } from './types';

export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // midi : évite les décalages d'heure d'été
}

export function today(): ISODate {
  return toISO(new Date());
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 86400000);
}

/** 0 = lundi … 6 = dimanche. */
export function weekday(s: ISODate): Weekday {
  return ((fromISO(s).getDay() + 6) % 7) as Weekday;
}

export function mondayOf(s: ISODate): ISODate {
  return addDays(s, -weekday(s));
}

/** Semaine du cycle (1 à 12, puis recommence). */
export function cycleWeek(cycleStart: ISODate | undefined, s: ISODate, length = 12): number {
  if (!cycleStart) return 1;
  const d = diffDays(mondayOf(s), mondayOf(cycleStart));
  if (d < 0) return 1;
  return (Math.floor(d / 7) % length) + 1;
}

/** Semaines écoulées depuis le début (sans modulo). */
export function weeksSince(cycleStart: ISODate | undefined, s: ISODate): number {
  if (!cycleStart) return 1;
  return Math.floor(diffDays(mondayOf(s), mondayOf(cycleStart)) / 7) + 1;
}

export const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const DAY_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/** Date lisible en français : « mercredi 16 décembre ». */
export function frDate(s: ISODate): string {
  return fromISO(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Semaines d'introduction : seulement au tout premier cycle (décision du 2026-12-12), pas à chaque reprise de cycle. */
export function isIntroWeek(cycleStart: ISODate | undefined, s: ISODate, introWeeks: number[]): boolean {
  return introWeeks.includes(weeksSince(cycleStart, s));
}
