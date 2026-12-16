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
    concussion: k.headKnock ? { since: k.date, symptomsGone: false, medicalOk: false, fromClubId: k.id } : data.concussion,
  };
}

// Correction d'une séance de club déjà saisie (decisions.md, 2026-12-17).
// La charge, le plafond de +10 % et la règle du lendemain intense sont recalculés à la volée :
// seuls le marquage « pas de club » et la restriction commotion sont stockés et doivent suivre.

/** Séances de club saisies ce jour-là. */
export function clubLogsOn(data: AppData, date: ISODate): ClubLog[] {
  return data.club.filter((k) => k.date === date);
}

/** La restriction commotion en cours a été déclenchée par cette séance. */
export function concussionFrom(data: AppData, k: ClubLog): boolean {
  const c = data.concussion;
  if (!c || !k.headKnock || (c.symptomsGone && c.medicalOk)) return false;
  return c.fromClubId ? c.fromClubId === k.id : c.since === k.date;
}

/**
 * Retirer le coup à la tête de cette séance (case décochée ou séance supprimée) touche une restriction active :
 * l'appli doit demander si c'était une erreur de saisie avant de la lever (règle de sécurité 4).
 */
export function knockQuestionNeeded(data: AppData, k: ClubLog): boolean {
  return concussionFrom(data, k);
}

/** Lève la restriction déclenchée par `k`, sauf si une autre séance avec coup à la tête la justifie encore. */
function clearKnockFrom(data: AppData, k: ClubLog, others: ClubLog[]): AppData {
  if (!concussionFrom(data, k)) return data;
  const other = others.filter((x) => x.headKnock).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (other) return { ...data, concussion: { ...data.concussion!, since: other.date, fromClubId: other.id } };
  return { ...data, concussion: undefined };
}

export interface KnockAnswer {
  /** Réponse à « As-tu reçu un coup à la tête ce jour-là ? » : non, c'était une erreur de saisie. */
  knockWasError?: boolean;
}

/**
 * Corrige une séance de club. Sans `knockWasError`, un coup à la tête qui porte une restriction active ne peut pas être retiré :
 * il reste coché et la restriction ne se lève que par le Profil (plus de symptômes + accord du médecin).
 */
export function updateClubLog(data: AppData, id: string, changes: Partial<Omit<ClubLog, 'id'>>, onDate: ISODate, answer: KnockAnswer = {}): AppData {
  const old = data.club.find((k) => k.id === id);
  if (!old) return data;
  const next: ClubLog = { ...old, ...changes, id, editedOn: onDate };
  if (old.headKnock && !next.headKnock && !answer.knockWasError && concussionFrom(data, old)) next.headKnock = true;
  const others = data.club.filter((k) => k.id !== id);
  let out: AppData = {
    ...data,
    club: data.club.map((k) => (k.id === id ? next : k)),
    clubSkips: (data.clubSkips ?? []).filter((x) => x.date !== next.date),
  };
  if (!old.headKnock && next.headKnock) {
    out.concussion = { since: next.date, symptomsGone: false, medicalOk: false, fromClubId: id };
  } else if (old.headKnock && !next.headKnock) {
    out = clearKnockFrom(out, old, others);
  } else if (next.headKnock && next.date !== old.date && concussionFrom(data, old)) {
    out.concussion = { ...out.concussion!, since: next.date, fromClubId: id };
  }
  return out;
}

/**
 * Supprime une séance de club saisie. `markSkipped` note en plus « pas de club ce jour-là » (jour habituel seulement).
 * Supprimer une séance avec coup à la tête ne lève la restriction que si c'était une erreur de saisie.
 */
export function deleteClubLog(data: AppData, id: string, opts: { markSkipped?: boolean } & KnockAnswer = {}): AppData {
  const old = data.club.find((k) => k.id === id);
  if (!old) return data;
  const others = data.club.filter((k) => k.id !== id);
  let out: AppData = { ...data, club: others };
  if (old.headKnock && opts.knockWasError) out = clearKnockFrom(out, old, others);
  if (opts.markSkipped) out = setClubSkip(out, old.date, true);
  return out;
}
