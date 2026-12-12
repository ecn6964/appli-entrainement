import { describe, expect, it } from 'vitest';
import { addDays } from '../src/engine/dates';
import { formatMinutes, previewDay, weekTime } from '../src/engine/preview';
import { weekTimeLines } from '../src/ui/Week';
import { data, MONDAY } from './fixtures';
import type { SessionLog } from '../src/engine/types';

const log = (date: string, minutes: number, dayType: SessionLog['dayType'] = 'lower'): SessionLog => ({
  id: date + minutes, date, dayType, intensity: 'normal', plannedMinutes: 35, actualMinutes: minutes, rpe: 6, pain: 0, upper: false, tooHard: [], completed: true,
});

describe('temps d’exercice de la semaine', () => {
  it('formate en heures et minutes', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(85)).toBe('1 h 25');
    expect(formatMinutes(125)).toBe('2 h 05');
  });

  it('additionne le fait (récup comprise), le club à part, et ce qui reste prévu à partir d’aujourd’hui', () => {
    const thu = addDays(MONDAY, 3);
    const d = data({
      sessions: [log(MONDAY, 34), log(addDays(MONDAY, 1), 20, 'recovery')],
      club: [{ id: 'k', date: addDays(MONDAY, 2), minutes: 90, rpe: 6, sparring: false, headKnock: false }],
    });
    const wt = weekTime(d, MONDAY, thu);
    expect(wt.home).toBe(54);
    expect(wt.club).toBe(90);
    const expected = [3, 4, 5, 6].map((i) => previewDay(d, addDays(MONDAY, i), thu).session?.estimatedMinutes ?? 0).reduce((a, b) => a + b, 0);
    expect(wt.ahead).toBe(expected);
    expect(wt.ahead).toBeGreaterThan(0);
  });

  it('un jour passé sans séance n’est ni compté ni signalé comme manqué ; un repos du jour retire la séance prévue', () => {
    const fri = addDays(MONDAY, 4);
    const d = data({ rests: [{ date: fri, reason: 'fatigue' }] });
    const wt = weekTime(d, MONDAY, fri);
    expect(wt.home).toBe(0);
    const expected = [5, 6].map((i) => previewDay(d, addDays(MONDAY, i), fri).session?.estimatedMinutes ?? 0).reduce((a, b) => a + b, 0);
    expect(wt.ahead).toBe(expected);
  });

  it('le texte ne compare jamais le fait au prévu (pas de « sur », pas de pourcentage)', () => {
    const lines = weekTimeLines({ home: 85, club: 90, ahead: 70 }, 'boxe');
    expect(lines).toEqual(['Fait : 1 h 25 à la maison + 1 h 30 de boxe', 'Encore prévu : ≈ 1 h 10']);
    expect(lines.join(' ')).not.toMatch(/ sur |%/);
    expect(weekTimeLines({ home: 0, club: 0, ahead: 140 }, 'boxe')).toEqual(['Encore prévu : ≈ 2 h 20']);
    expect(weekTimeLines({ home: 0, club: 0, ahead: 0 }, 'boxe')).toEqual(['Fait : 0 min à la maison']);
  });
});
