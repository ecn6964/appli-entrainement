// Séances de kiné déplacées ou annulées une semaine donnée.
// Règles (decisions.md, 2026-12-10) :
// - un jour de kiné n'a jamais de bloc haut du corps (programme.md §10), qu'il soit habituel ou déplacé ;
// - si la kiné arrive sur le jour d'une séance avec haut du corps, cette séance est échangée avec celle
//   du jour libéré, seulement si l'échange respecte toutes les règles de placement (voir canSwap) ;
// - sinon, rien n'est déplacé ni rattrapé : la séance du jour d'arrivée perd son bloc haut du corps
//   (règle existante de generate.ts), la semaine compte une séance haut du corps de moins.
// Aucun volume ni aucune intensité n'est ajouté : les plafonds de charge restent ceux de programme.md.

import { addDays, mondayOf, weekday } from './dates';
import { clubExpected } from './club';
import { plannedDay } from './generate';
import type { AppData, DayType, ISODate, KineMove, Profile } from './types';

const UPPER: DayType[] = ['upper', 'full'];
const HEAVY_LEGS: DayType[] = ['lower', 'full'];

/** Jour de kiné habituel (profil). */
export function isUsualKineDay(p: Profile, date: ISODate): boolean {
  return p.kineDays.includes(weekday(date));
}

function moves(data: AppData): KineMove[] {
  return data.kineMoves ?? [];
}

/** Changement enregistré pour la séance de kiné habituelle de ce jour-là. */
export function kineMoveFrom(data: AppData, date: ISODate): KineMove | undefined {
  if (!data.profile || !isUsualKineDay(data.profile, date)) return undefined;
  return moves(data).find((m) => m.date === date);
}

/** Séances de kiné déplacées vers ce jour-là. */
export function kineMovesTo(data: AppData, date: ISODate): KineMove[] {
  return moves(data).filter((m) => m.to === date && isUsualKineDay(data.profile!, m.date));
}

/** Y a-t-il une séance de kiné ce jour-là, changements compris ? */
export function kineOn(data: AppData, date: ISODate): boolean {
  const p = data.profile!;
  return (isUsualKineDay(p, date) && !kineMoveFrom(data, date)) || kineMovesTo(data, date).length > 0;
}

/** Si les séances maison ont été échangées, le jour dont ce jour-là reprend la séance prévue. */
export function swappedWith(data: AppData, date: ISODate): ISODate | undefined {
  for (const m of moves(data)) {
    if (!m.swap || !m.to || !isUsualKineDay(data.profile!, m.date)) continue;
    if (m.date === date) return m.to;
    if (m.to === date) return m.date;
  }
  return undefined;
}

/**
 * L'échange des séances maison entre le jour libéré (from) et le jour d'arrivée de la kiné (to) est-il sûr ?
 * Conditions : le jour d'arrivée portait un bloc haut du corps ; les deux jours sont à venir, sans séance faite ;
 * le jour libéré n'est ni un jour de repos, ni un jour de club, ni le lendemain du club, ni un autre jour de kiné ;
 * après l'échange, pas de haut du corps deux jours de suite ni de jambes lourdes deux jours de suite.
 */
export function canSwap(data: AppData, from: ISODate, to: ISODate, todayISO: ISODate): boolean {
  if (mondayOf(from) !== mondayOf(to) || from === to) return false;
  if (from < todayISO || to < todayISO) return false;
  if (data.sessions.some((s) => s.date === from || s.date === to)) return false;
  if (swappedWith(data, from) || swappedWith(data, to)) return false;
  const typeFrom = plannedDay(data, from).type;
  const typeTo = plannedDay(data, to).type;
  if (!UPPER.includes(typeTo)) return false;
  if (typeFrom === 'rest' || UPPER.includes(typeFrom)) return false;
  if (clubExpected(data, from) || data.club.some((k) => k.date === from)) return false;
  const before = addDays(from, -1);
  if (clubExpected(data, before) || data.club.some((k) => k.date === before)) return false;
  // Une autre séance de kiné reste-t-elle sur le jour libéré ?
  if (kineMovesTo(data, from).length > 0) return false;

  const typeAfter = (d: ISODate): DayType => (d === from ? typeTo : d === to ? typeFrom : plannedDay(data, d).type);
  const around = new Set([addDays(from, -1), from, addDays(from, 1), addDays(to, -1), to, addDays(to, 1)]);
  for (const d of around) {
    const next = addDays(d, 1);
    if (!around.has(next)) continue;
    const a = typeAfter(d);
    const b = typeAfter(next);
    if (UPPER.includes(a) && UPPER.includes(b)) return false;
    if (HEAVY_LEGS.includes(a) && HEAVY_LEGS.includes(b)) return false;
  }
  return true;
}

/**
 * Déplace (to = date) ou annule (to = null) la séance de kiné habituelle du jour `from`, dans la même semaine.
 * Remplace un changement déjà enregistré pour ce jour. Sans effet si `from` n'est pas un jour de kiné habituel
 * ou si `to` est hors de la semaine ou déjà un jour de kiné.
 */
export function moveKine(data: AppData, from: ISODate, to: ISODate | null, todayISO: ISODate): AppData {
  const p = data.profile!;
  if (!isUsualKineDay(p, from)) return data;
  const cleared = clearKineMove(data, from);
  if (to === null) return { ...cleared, kineMoves: [...moves(cleared), { date: from }] };
  if (to === from || mondayOf(to) !== mondayOf(from) || kineOn(cleared, to)) return data;
  // L'échange est évalué comme si la kiné n'était plus le jour libéré.
  const swap = canSwap({ ...cleared, kineMoves: [...moves(cleared), { date: from }] }, from, to, todayISO);
  const m: KineMove = swap ? { date: from, to, swap: true } : { date: from, to };
  return { ...cleared, kineMoves: [...moves(cleared), m] };
}

/** Rétablit la séance de kiné habituelle du jour `from`. */
export function clearKineMove(data: AppData, from: ISODate): AppData {
  return { ...data, kineMoves: moves(data).filter((m) => m.date !== from) };
}
