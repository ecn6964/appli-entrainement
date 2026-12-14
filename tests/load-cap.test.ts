import { describe, expect, it } from 'vitest';
import { addDays, weekday } from '../src/engine/dates';
import { decideAndGenerate } from '../src/engine/generate';
import { applySession } from '../src/engine/outcome';
import { maybeTriggerDeload } from '../src/engine/deload';
import { chronicWeeklyAverage } from '../src/engine/load';
import { data, MONDAY, ready } from './fixtures';
import type { AppData, ClubLog, SessionLog } from '../src/engine/types';

const log = (date: string, rpe: number, minutes: number): SessionLog => ({
  id: 's' + date, date, dayType: 'lower', intensity: 'normal', plannedMinutes: minutes, actualMinutes: minutes, rpe, pain: 0, upper: false, tooHard: [], completed: true,
});
const club = (date: string, minutes = 90, rpe = 6): ClubLog => ({ id: 'c' + date + minutes, date, minutes, rpe, sparring: false, headKnock: false });

/** n semaines au vert, club le mercredi, chaque séance faite telle que générée. */
function simulate(weeks: number, planMode: '3+1' | '4+1') {
  let d: AppData = data({}, { planMode });
  const out: { date: string; dayType: string; intensity: string; reasons: string[] }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(MONDAY, i);
    if (weekday(date) === 2) d = { ...d, club: [...d.club, club(date)] };
    const r = ready(date);
    d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, r] }, date);
    const { session: s } = decideAndGenerate(d, date, r);
    if (!s) continue;
    d = applySession(d, s, { actualMinutes: s.estimatedMinutes, tooHard: {}, painEvents: [], painStops: [], tierDown: false, completed: true, rpe: s.plannedRPE, pain: 0 }, 'x' + i, date);
    out.push({ date, dayType: s.dayType, intensity: s.intensity, reasons: s.reasons });
  }
  return { d, out };
}

describe('plafond +10 % (règle 7) : moyenne des 4 semaines sans les décharges (decisions.md 2026-12-14)', () => {
  it('une semaine de décharge n’entre pas dans la moyenne', () => {
    const sessions: SessionLog[] = [];
    for (let i = 0; i < 35; i++) {
      const date = addDays(MONDAY, i);
      sessions.push(log(date, 5, i >= 21 && i < 28 ? 10 : 20)); // semaine 4 (décharge) : moitié moins
    }
    const d = data({ sessions });
    const sun5 = addDays(MONDAY, 34);
    expect(chronicWeeklyAverage(d, sun5)).toBe(700); // et non (350 + 3 × 700) / 4
  });

  it('une semaine incomplète au tout début n’entre pas dans la moyenne', () => {
    const wed = addDays(MONDAY, 2);
    const sessions = Array.from({ length: 20 }, (_, i) => log(addDays(wed, i), 5, 20));
    const d = data({ sessions });
    // fenêtres possibles : seulement celles qui commencent au premier enregistrement ou après
    expect(chronicWeeklyAverage(d, addDays(wed, 20))).toBe(700);
  });

  it('plan 3 + 1, 16 semaines au vert : le mardi n’est plus jamais allégé hors décharge', () => {
    const { out } = simulate(16, '3+1');
    const tuesdays = out.filter((x) => weekday(x.date) === 1 && x.intensity !== 'intro' && x.intensity !== 'deload');
    expect(tuesdays.length).toBe(10);
    expect(tuesdays.every((x) => x.intensity === 'normal')).toBe(true);
  });

  // Critère relâché de 1 à 2 le 2026-12-14 (choix d'Eric, decisions.md) : avec le gainage arrière et les ischios du lundi,
  // les variations de durée (retrait d'un tour entier au-delà de 40 min) font alléger un mardi de plus. Plus prudent, pas plus chargé.
  it('plan 4 + 1 : au plus deux mardis allégés en 16 semaines', () => {
    const { out } = simulate(16, '4+1');
    const light = out.filter((x) => weekday(x.date) === 1 && x.intensity === 'light');
    expect(light.length).toBeLessThanOrEqual(2);
  });

  it('jour de récupération : jamais de message « charge au-dessus de +10 % »', () => {
    const { out } = simulate(8, '3+1');
    const rec = out.filter((x) => x.dayType === 'recovery');
    expect(rec.length).toBeGreaterThan(0);
    expect(rec.every((x) => !x.reasons.some((m) => /Charge des 7 derniers jours/.test(m)))).toBe(true);
  });

  it('le plafond protège toujours : 2 séances de club longues en plus → séance allégée', () => {
    const { d } = simulate(6, '3+1');
    const mon = addDays(MONDAY, 42); // lundi semaine 7
    const extra = { ...d, club: [...d.club, club(addDays(mon, -3), 120, 7), club(addDays(mon, -2), 120, 7)] };
    const { decision } = decideAndGenerate(extra, addDays(mon, 1), ready(addDays(mon, 1)));
    expect(decision.verdict).toBe('light');
    expect(decision.reasons.join(' ')).toMatch(/Charge des 7 derniers jours/);
  });
});
