// Antagonistes, gainage arrière et ischios (programme.md §1.7 et §5.1, decisions.md 2026-12-14).
import { describe, expect, it } from 'vitest';
import { addDays } from '../src/engine/dates';
import { decideDay } from '../src/engine/decision';
import { generateSession, hamsUnlocked, hasConsecutiveSameMuscle, heavyMuscles } from '../src/engine/generate';
import { applySession } from '../src/engine/outcome';
import { levelsOf } from '../src/engine/levels';
import { data, MONDAY, ready } from './fixtures';
import type { AppData, Family, GeneratedSession, SessionLog } from '../src/engine/types';

function sessionOn(d: AppData, date: string, r = ready(date)) {
  return generateSession(d, date, decideDay(d, date, r));
}
function families(s: GeneratedSession, block?: 'A' | 'B'): Family[] {
  return s.blocks.filter((b) => (block ? b.key === block : b.key === 'A' || b.key === 'B'))
    .flatMap((b) => b.items.map((i) => i.exercise.family as Family));
}
/** Une séance avec gainage arrière déjà faite 3 semaines avant le début : ischios débloqués. */
function withCoreBackLog(d: AppData, date = addDays(MONDAY, -21)): AppData {
  const log: SessionLog = {
    id: 'x', date, dayType: 'lower', intensity: 'normal', plannedMinutes: 35, actualMinutes: 35, rpe: 6, pain: 0,
    upper: false, tooHard: [], completed: true, families: ['knee', 'coreBack', 'hip'],
  };
  return { ...d, sessions: [log] };
}

describe('paires d’antagonistes dans chaque séance (programme §1.7)', () => {
  const cases: [string, AppData][] = [
    ['standard', data()],
    ['ischios débloqués', withCoreBackLog(data())],
    ['sans bandes', withCoreBackLog(data({}, { equipment: { bands: false, anchor: false, step: false, mat: true } }))],
    ['débutant palier 1', withCoreBackLog(data({ levels: { knee: 1, hip: 1, push: 1, pull: 1, scap: 1, coreFront: 1, coreLat: 1, coreBack: 1, hams: 1, agility: 1, cardio: 1 } }, { shoulderTier: 1 }))],
    ['plan 4 + 1', withCoreBackLog(data({}, { planMode: '4+1' }))],
  ];
  for (const [name, d] of cases) {
    it(`${name} : poussée ⇒ tirage, quadriceps ⇒ extension de hanche ou ischios`, () => {
      for (let i = 0; i < 84; i++) {
        const date = addDays(MONDAY, i);
        for (const r of [ready(date), ready(date, { fatigue: 4 })]) {
          const s = sessionOn(d, date, r);
          if (!s || s.intensity === 'recovery' || s.dayType === 'mobility') continue;
          const f = families(s);
          if (f.includes('push')) expect(f, `${date} ${s.dayType}`).toContain('pull');
          if (f.includes('knee')) expect(f.includes('hip') || f.includes('hams'), `${date} ${s.dayType}`).toBe(true);
        }
      }
    });
  }
});

describe('gainage arrière et ischios (programme §5.1)', () => {
  it('lundi : gainage arrière en bloc A à la place du gainage avant', () => {
    const s = sessionOn(data(), MONDAY)!;
    expect(families(s, 'A')).toEqual(['knee', 'coreBack', 'hip']);
    expect(families(s)).not.toContain('coreFront');
  });

  it('ischios absents avant 2 semaines de gainage arrière, présents ensuite', () => {
    const d0 = data();
    expect(hamsUnlocked(d0, MONDAY)).toBe(false);
    expect(families(sessionOn(d0, MONDAY)!, 'B')).toEqual(['knee', 'coreLat', 'hip']);

    const d13 = withCoreBackLog(data(), addDays(MONDAY, -13));
    expect(hamsUnlocked(d13, MONDAY)).toBe(false);
    const d14 = withCoreBackLog(data(), addDays(MONDAY, -14));
    expect(hamsUnlocked(d14, MONDAY)).toBe(true);
    expect(families(sessionOn(d14, MONDAY)!, 'B')).toEqual(['knee', 'coreLat', 'hams']);
  });

  it('les séances sans gainage arrière ne débloquent pas les ischios', () => {
    const d = withCoreBackLog(data());
    d.sessions = d.sessions.map((x) => ({ ...x, families: ['knee', 'coreFront', 'hip'] }));
    expect(hamsUnlocked(d, MONDAY)).toBe(false);
  });

  it('la séance enregistrée garde ses familles (point de départ des ischios)', () => {
    const d = data();
    const s = sessionOn(d, MONDAY)!;
    const after = applySession(d, s, { actualMinutes: 35, tooHard: {}, painEvents: [], painStops: [], tierDown: false, completed: true, rpe: 6, pain: 0 }, 'id1', MONDAY);
    expect(after.sessions[0].families).toContain('coreBack');
    expect(hamsUnlocked(after, addDays(MONDAY, 14))).toBe(true);
    expect(families(sessionOn(after, addDays(MONDAY, 14))!, 'B')).toContain('hams');
  });

  it('épaule ménagée : gainage arrière à plat ventre (sans appui sur les mains)', () => {
    const d = data({ levels: { ...levelsOf(data()), coreBack: 3 } });
    const r = ready(MONDAY, { pain: 3, painZone: 'epaule_droite' });
    const dec = decideDay(d, MONDAY, r);
    expect(dec.excludedZones).toContain('epaule_droite');
    const s = generateSession(d, MONDAY, dec)!;
    const cb = s.blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'coreBack');
    expect(cb?.exercise.id).toBe('cb1');
  });

  it('genoux décollés seulement à partir du palier d’épaule 3, jamais de bras levé', () => {
    const lv = { ...levelsOf(data()), coreBack: 6 };
    const id = (tier: number) => sessionOn(data({ levels: lv }, { shoulderTier: tier }), MONDAY)!
      .blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'coreBack')!.exercise.id;
    expect(id(2)).toBe('cb3');
    expect(id(5)).toBe('cb4');
  });

  it('anciennes données sans ces familles : niveau 1 par défaut', () => {
    const old = { ...data().levels! } as Record<string, number>;
    delete old.coreBack; delete old.hams;
    const lv = levelsOf({ levels: old as never });
    expect(lv.coreBack).toBe(1);
    expect(lv.hams).toBe(1);
    expect(lv.knee).toBe(3);
  });

  it('ischios débloqués : 30-40 min, pas de muscle deux fois d’affilée ni en lourd deux jours de suite', () => {
    for (const mode of ['3+1', '4+1'] as const) {
      const d = withCoreBackLog(data({}, { planMode: mode }));
      let prev = new Set<string>();
      for (let i = 0; i < 84; i++) {
        const date = addDays(MONDAY, i);
        const s = sessionOn(d, date);
        const cur = heavyMuscles(s);
        for (const m of cur) expect(prev.has(m), `${mode} ${date} ${m}`).toBe(false);
        prev = cur;
        if (!s || s.intensity === 'recovery') continue;
        expect(s.estimatedMinutes, `${date} ${s.dayType}`).toBeGreaterThanOrEqual(30);
        expect(s.estimatedMinutes, `${date} ${s.dayType}`).toBeLessThanOrEqual(40);
        expect(hasConsecutiveSameMuscle(s)).toBe(false);
      }
    }
  });
});

describe('transverse (decisions.md 2026-12-15)', () => {
  it('chaque séance de force commence par l’activation du transverse, sans charge sur l’épaule', () => {
    const d = withCoreBackLog(data());
    for (let i = 0; i < 28; i++) {
      const date = addDays(MONDAY, i);
      const s = sessionOn(d, date);
      if (!s || s.intensity === 'recovery') continue;
      const w = s.blocks.find((b) => b.key === 'warmup')!;
      const w8 = w.items.find((it) => it.exercise.id === 'w8');
      expect(w8, `${date} ${s.dayType}`).toBeDefined();
      expect(w8!.exercise.zones).toEqual([]);
    }
  });
  it('les gainages rappellent la consigne de respiration', async () => {
    const { LIBRARY } = await import('../src/engine/exercises');
    const core = LIBRARY.filter((e) => e.family === 'coreFront' || e.id === 'cl0' || (e.family === 'coreBack' && e.level >= 2));
    expect(core.length).toBe(10);
    for (const e of core) expect(e.cue, e.id).toContain('sans bloquer la respiration');
  });
});
