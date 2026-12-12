// Aperçu des séances à venir. Une séance future est PROVISOIRE : la séance réelle est recalculée
// le jour même avec le questionnaire de forme, le sport en club de la veille et la charge réelle.

import { decideDay } from './decision';
import { addDays, cycleWeek, isIntroWeek } from './dates';
import { generateSession, plannedDay } from './generate';
import { PARAMS } from './params';
import { activeDeload } from './deload';
import type { AppData, DayType, GeneratedSession, ISODate, Readiness } from './types';

/** Questionnaire « au vert » supposé pour les jours à venir. */
export function neutralReadiness(date: ISODate): Readiness {
  return { date, time: '00:00', sleep: 2, fatigue: 2, soreness: 2, stress: 2, pain: 1, illness: 'none' };
}

export interface DayPreview {
  date: ISODate;
  planned: DayType;
  session: GeneratedSession | null;
  /** Vrai si la séance dépend encore du questionnaire du jour. */
  provisional: boolean;
  phase: 'intro' | 'deload' | 'normal';
}

export function previewDay(data: AppData, date: ISODate, todayISO: ISODate): DayPreview {
  const p = data.profile!;
  const planned = plannedDay(data, date).type;
  const week = cycleWeek(p.cycleStart, date, PARAMS.cycle.lengthWeeks);
  const phase = PARAMS.cycle.deloadWeeks.includes(week) || activeDeload(data, date) ? 'deload' : isIntroWeek(p.cycleStart, date, PARAMS.cycle.introWeeks) ? 'intro' : 'normal';
  const real = date === todayISO ? [...data.readiness].reverse().find((r) => r.date === date) : undefined;
  const r = real ?? neutralReadiness(date);
  const session = date < todayISO ? null : generateSession(data, date, decideDay(data, date, r));
  return { date, planned, session, provisional: !real, phase };
}

export interface WeekTime {
  /** Minutes réalisées à la maison (récupération active comprise). */
  home: number;
  /** Minutes de sport en club saisies. */
  club: number;
  /** Minutes maison encore prévues (aujourd'hui sans séance faite, et jours à venir). Estimation provisoire. */
  ahead: number;
}

/**
 * Temps d'exercice d'une semaine (lundi → dimanche). Pas d'objectif à atteindre : on montre ce qui
 * a été fait et ce qui reste prévu, jamais un taux de réalisation. Un jour passé sans séance ne
 * compte pas comme « manqué » : il n'est simplement plus prévu.
 */
export function weekTime(data: AppData, monday: ISODate, todayISO: ISODate): WeekTime {
  let home = 0, club = 0, ahead = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    const done = data.sessions.filter((s) => s.date === d);
    home += done.reduce((a, s) => a + s.actualMinutes, 0);
    club += data.club.filter((k) => k.date === d).reduce((a, k) => a + k.minutes, 0);
    if (d >= todayISO && done.length === 0 && !data.rests.some((r) => r.date === d)) ahead += previewDay(data, d, todayISO).session?.estimatedMinutes ?? 0;
  }
  return { home: Math.round(home), club: Math.round(club), ahead: Math.round(ahead) };
}

/** 85 → « 1 h 25 », 45 → « 45 min », 120 → « 2 h ». */
export function formatMinutes(m: number): string {
  const n = Math.round(m);
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60), r = n % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
