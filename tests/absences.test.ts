import { describe, expect, it } from 'vitest';
import { clubReturnAfter, kineCancelledInARow, shoulderProgressPaused, weeksWithoutClubBefore } from '../src/engine/absences';
import { addClubLog, setClubSkip } from '../src/engine/club';
import { addDays, weekday } from '../src/engine/dates';
import { maybeTriggerDeload } from '../src/engine/deload';
import { decideAndGenerate } from '../src/engine/generate';
import { moveKine } from '../src/engine/kine';
import { chronicWeeklyAverage, rollingWeekLoad } from '../src/engine/load';
import { applySession } from '../src/engine/outcome';
import { progressAfterSession } from '../src/engine/progress';
import { data, MONDAY, ready } from './fixtures';
import type { AppData, ClubLog, Levels, SessionLog } from '../src/engine/types';

const day = (week: number, wd: number) => addDays(MONDAY, (week - 1) * 7 + wd);
const club = (date: string): ClubLog => ({ id: 'c' + date, date, minutes: 90, rpe: 6, sparring: false, headKnock: false });
const home = (date: string): SessionLog => ({
  id: 's' + date, date, dayType: 'lower', intensity: 'normal', plannedMinutes: 35, actualMinutes: 35, rpe: 7, pain: 0, upper: false, tooHard: [], completed: true,
});

/** Semaines au vert, club le mercredi sauf les semaines `off` (annulées). */
function simulate(weeks: number, off: number[], planMode: '3+1' | '4+1' = '3+1') {
  let d: AppData = data({}, { planMode });
  const out: { week: number; dayType: string; intensity: string; reasons: string[] }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(MONDAY, i);
    const week = Math.floor(i / 7) + 1;
    if (weekday(date) === 2) d = off.includes(week) ? setClubSkip(d, date, true) : addClubLog(d, club(date));
    const r = ready(date);
    d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, r] }, date);
    const { session: s } = decideAndGenerate(d, date, r);
    if (!s) continue;
    d = applySession(d, s, { actualMinutes: s.estimatedMinutes, tooHard: {}, painEvents: [], painStops: [], tierDown: false, completed: true, rpe: s.plannedRPE, pain: 0 }, 'x' + i, date);
    out.push({ week, dayType: s.dayType, intensity: s.intensity, reasons: s.reasons });
  }
  const lightAfter = (from: number) => out.filter((x) => x.week >= from && x.week < from + 6 && x.intensity === 'light' && x.dayType !== 'mobility');
  const loads = Array.from({ length: weeks }, (_, w) => rollingWeekLoad(d, day(w + 1, 6)));
  return { d, lightAfter, loads };
}

describe('club annulé : moyenne de charge', () => {
  it('1 ou 2 semaines annulées : presque aucune séance allégée au retour', () => {
    expect(simulate(12, [6]).lightAfter(7).length).toBeLessThanOrEqual(1);
    expect(simulate(13, [6, 7]).lightAfter(8).length).toBeLessThanOrEqual(1);
  });

  it('plan 4 + 1 : pas plus de séances allégées que sans annulation', () => {
    const ref = simulate(13, [], '4+1');
    expect(simulate(13, [6], '4+1').lightAfter(7).length).toBeLessThanOrEqual(ref.lightAfter(6).length);
    expect(simulate(13, [6, 7], '4+1').lightAfter(8).length).toBeLessThanOrEqual(ref.lightAfter(6).length);
  });

  it('au retour, la charge ne dépasse jamais le niveau habituel sans annulation (+2 % de tolérance)', () => {
    for (const mode of ['3+1', '4+1'] as const) {
      const max = Math.max(...simulate(18, [], mode).loads);
      for (const off of [[6], [6, 7], [6, 7, 8], [6, 7, 8, 9], [6, 8, 10, 12]])
        expect(Math.max(...simulate(18, off, mode).loads)).toBeLessThanOrEqual(max * 1.02);
    }
  });

  it('3 semaines annulées ou plus : reprise progressive, expliquée', () => {
    for (const off of [[6, 7, 8], [6, 7, 8, 9]]) {
      const light = simulate(15, off).lightAfter(off[off.length - 1] + 1);
      expect(light.length).toBeGreaterThanOrEqual(6);
      expect(light[0].reasons.join(' ')).toMatch(/reprise progressive/);
    }
  });

  it('une semaine sans club non marquée compte dans la moyenne', () => {
    const base = Array.from({ length: 5 }, (_, w) => w + 1);
    const d = data({ sessions: base.map((w) => home(day(w, 0))), club: [1, 2, 4].map((w) => club(day(w, 2))) });
    const end = day(5, 6);
    expect(chronicWeeklyAverage(d, end)).toBe((2 * 785 + 245) / 3); // semaine 4 : décharge, exclue
    expect(chronicWeeklyAverage(setClubSkip(d, day(3, 2), true), end)).toBe(785);
  });

  it('tout début : sans autre semaine de référence, le plafond reste calculé', () => {
    let d = data({ sessions: [1, 2, 3].map((w) => home(day(w, 0))) });
    d = setClubSkip(setClubSkip(d, day(1, 2), true), day(2, 2), true);
    expect(chronicWeeklyAverage(d, day(3, 6))).toBe(245);
  });
});

describe('club annulé : message de reprise', () => {
  const off = (weeks: number[]) => weeks.reduce((d, w) => setClubSkip(d, day(w, 2), true), data({ club: [club(day(1, 2))] }));
  it('seulement après plus de 2 semaines de suite, et jusqu’à la première séance', () => {
    expect(weeksWithoutClubBefore(off([2, 3]), day(4, 2))).toBe(2);
    expect(clubReturnAfter(off([2, 3]), day(4, 2))).toBeNull();
    expect(clubReturnAfter(off([2, 3, 4]), day(5, 2))).toBe(3);
    expect(clubReturnAfter(addClubLog(off([2, 3, 4]), club(day(5, 0))), day(5, 2))).toBeNull();
    expect(clubReturnAfter(addClubLog(off([2, 3, 4]), club(day(5, 2))), day(6, 2))).toBeNull();
  });
});

describe('kiné annulée plusieurs fois de suite', () => {
  const rehab = { rehabShoulder: 'epaule_droite' as const };
  const cancel = (dates: string[], p = {}) => dates.reduce((d, x) => moveKine(d, x, null, MONDAY), data({}, { ...rehab, ...p }));

  it('compte les annulations de suite ; une séance faite ou déplacée remet à zéro', () => {
    const three = [day(1, 0), day(1, 2), day(1, 4)];
    expect(kineCancelledInARow(cancel(three), day(1, 5))).toBe(3);
    expect(kineCancelledInARow(cancel(three), day(1, 3))).toBe(2); // vendredi pas encore passé
    expect(kineCancelledInARow(cancel(three), day(2, 0))).toBe(3); // kiné ce lundi, pas encore faite
    expect(kineCancelledInARow(cancel(three), day(2, 1))).toBe(0); // faite hier
    const moved = moveKine(cancel([day(1, 0), day(1, 4)]), day(1, 2), day(1, 3), MONDAY);
    expect(kineCancelledInARow(moved, day(1, 5))).toBe(1);
    expect(kineCancelledInARow(data(), day(1, 5))).toBe(0);
  });

  it('pause à partir de 3, seulement pour une épaule en reprise ; levée si les jours de kiné sont retirés', () => {
    const three = [day(1, 0), day(1, 2), day(1, 4)];
    expect(shoulderProgressPaused(cancel(three.slice(0, 2)), day(1, 3))).toBe(false);
    expect(shoulderProgressPaused(cancel(three), day(1, 5))).toBe(true);
    expect(shoulderProgressPaused(cancel(three, { rehabShoulder: undefined }), day(1, 5))).toBe(false);
    const ended = cancel(three);
    expect(shoulderProgressPaused({ ...ended, profile: { ...ended.profile!, kineDays: [] } }, day(1, 5))).toBe(false);
  });

  it('pendant la pause : pas de nouvelle variante pour l’épaule, les jambes progressent', () => {
    const sat = day(7, 5);
    const upper = (date: string): SessionLog => ({ ...home(date), upper: true });
    const setup = (cancelled: boolean): AppData => {
      const d = data({ sessions: [upper(day(6, 1)), upper(day(6, 5))] }, rehab);
      return cancelled ? [day(7, 0), day(7, 2), day(7, 4)].reduce((x, k) => moveKine(x, k, null, k), d) : d;
    };
    const ok = { rpe: 6, pain: 0, completed: true, tooHard: {}, painEvents: [], painStops: [], tierDown: false };
    const run = (d: AppData, family: 'pull' | 'knee') => {
      const s = decideAndGenerate(d, sat, ready(sat)).session!;
      expect(s.intensity).toBe('normal');
      const withTop = { ...d, progress: { [family]: { step: 99 } } };
      return progressAfterSession(withTop, s, ok, d.levels as Levels, sat, () => 6).levels[family];
    };
    expect(run(setup(false), 'pull')).toBe(4);
    expect(run(setup(true), 'pull')).toBe(3);
    expect(run(setup(true), 'knee')).toBe(4);
  });

  it('la kiné annulée n’ajoute rien : mêmes séances, 2 blocs haut du corps au plus', () => {
    const week = (d: AppData) => [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const s = decideAndGenerate(d, day(1, i), ready(day(1, i))).session;
      return s && { t: s.dayType, m: s.estimatedMinutes, u: s.upper };
    });
    const after = week(cancel([day(1, 0), day(1, 2), day(1, 4)]));
    expect(after).toEqual(week(data({}, rehab)));
    expect(after.filter((s) => s?.u).length).toBeLessThanOrEqual(2);
  });
});
