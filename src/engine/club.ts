// Sport en club : séance prévue qui n'a pas lieu une semaine donnée.
// Règle (decisions.md, 2026-12-10) : on ne rattrape jamais une séance de club manquée.
// Le jour devient une récupération active facultative (le repos est proposé au même niveau),
// et la contrainte « lendemain du club » (pas de bloc haut du corps) est levée.
// Aucune séance maison n'est ajoutée ni alourdie : les plafonds de charge restent ceux de programme.md.

import { weekday } from './dates';
import type { AppData, ClubLog, ISODate, Profile } from './types';

/** Jour de sport en club habituel (profil). */
export function isClubDay(p: Profile, date: ISODate): boolean {
  return p.clubDays.includes(weekday(date));
}

/** La séance de club prévue ce jour-là a été marquée comme non réalisée. */
export function clubSkipped(data: AppData, date: ISODate): boolean {
  return (data.clubSkips ?? []).some((x) => x.date === date);
}

/** Séance de club attendue ce jour-là : jour habituel, non annulé. */
export function clubExpected(data: AppData, date: ISODate): boolean {
  return isClubDay(data.profile!, date) && !clubSkipped(data, date);
}

/** Marque (ou rétablit) la séance de club d'un jour habituel. Sans effet si une séance de club est déjà saisie ce jour-là. */
export function setClubSkip(data: AppData, date: ISODate, skipped: boolean): AppData {
  const rest = (data.clubSkips ?? []).filter((x) => x.date !== date);
  if (!skipped) return { ...data, clubSkips: rest };
  if (!isClubDay(data.profile!, date) || data.club.some((k) => k.date === date)) return data;
  return { ...data, clubSkips: [...rest, { date }] };
}

/** Enregistre une séance de club. Une séance saisie annule le marquage « pas de club » du même jour. */
export function addClubLog(data: AppData, k: ClubLog): AppData {
  return {
    ...data,
    club: [...data.club, k],
    clubSkips: (data.clubSkips ?? []).filter((x) => x.date !== k.date),
    concussion: k.headKnock ? { since: k.date, symptomsGone: false, medicalOk: false } : data.concussion,
  };
}
