// Aperçu des séances à venir. Une séance future est PROVISOIRE : la séance réelle est recalculée
// le jour même avec le questionnaire de forme, le sport en club de la veille et la charge réelle.

import { decideDay } from './decision';
import { cycleWeek, isIntroWeek } from './dates';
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
