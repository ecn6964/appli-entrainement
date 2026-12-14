import { describe, expect, it } from 'vitest';
import { addDays, weekday } from '../src/engine/dates';
import { decideDay, readinessScore, upperAllowedOn } from '../src/engine/decision';
import { generateSession, hasConsecutiveSameMuscle, heavyMuscles } from '../src/engine/generate';
import { painAction, regressionsAfterSession } from '../src/engine/pain';
import { levelsFromTests } from '../src/engine/levels';
import { byId } from '../src/engine/exercises';
import { data, MONDAY, profile, ready } from './fixtures';
import type { AppData } from '../src/engine/types';

function sessionOn(d: AppData, date: string, r = ready(date)) {
  const dec = decideDay(d, date, r);
  return { dec, s: generateSession(d, date, dec) };
}

describe('questionnaire (programme §8)', () => {
  it('vert, orange, rouge', () => {
    expect(readinessScore(ready(MONDAY)).color).toBe('green');
    expect(readinessScore(ready(MONDAY, { fatigue: 4 })).color).toBe('orange');
    expect(readinessScore(ready(MONDAY, { sleep: 4, fatigue: 3, soreness: 3, stress: 3, pain: 3 })).color).toBe('orange');
    expect(readinessScore(ready(MONDAY, { sleep: 4, fatigue: 4, soreness: 3, stress: 3, pain: 3 })).color).toBe('red');
    expect(readinessScore(ready(MONDAY, { stress: 5 })).color).toBe('red');
    expect(readinessScore(ready(MONDAY, { restingHR: 70 }), 60).color).toBe('red');
  });
});

describe('scénarios « fatigue haute » et « sport en club intense la veille » : 100 % repos ou séance légère (spec §6)', () => {
  const tuesdays = Array.from({ length: 12 }, (_, i) => addDays(MONDAY, 1 + 7 * i));
  it('fatigue haute → récupération ou repos, quel que soit le jour et la semaine', () => {
    for (let i = 0; i < 84; i++) {
      const date = addDays(MONDAY, i);
      const r = ready(date, { fatigue: 5, sleep: 4 });
      const { dec, s } = sessionOn(data(), date, r);
      expect(['recovery', 'rest']).toContain(dec.verdict);
      expect(s === null || s.intensity === 'recovery').toBe(true);
    }
  });
  it('fatigue modérée (orange) → séance allégée', () => {
    for (const date of tuesdays) {
      const { s } = sessionOn(data(), addDays(date, -1), ready(addDays(date, -1), { fatigue: 4 }));
      expect(s && ['light', 'deload'].includes(s.intensity)).toBe(true);
    }
  });
  it('sport en club avec sparring ou RPE ≥ 8 la veille → récupération seulement', () => {
    for (const k of [{ sparring: true, rpe: 6 }, { sparring: false, rpe: 8 }, { sparring: false, rpe: 9 }]) {
      for (let i = 0; i < 14; i++) {
        const date = addDays(MONDAY, i);
        const d = data({ club: [{ id: 'k', date: addDays(date, -1), minutes: 90, headKnock: false, ...k }] });
        const { dec, s } = sessionOn(d, date);
        expect(['recovery', 'rest']).toContain(dec.verdict);
        expect(s === null || s.intensity === 'recovery').toBe(true);
      }
    }
  });
});

describe('sécurité', () => {
  it('fièvre ou symptômes sous le cou → repos complet (règle 5)', () => {
    const { dec, s } = sessionOn(data(), MONDAY, ready(MONDAY, { illness: 'belowNeck' }));
    expect(dec.verdict).toBe('rest');
    expect(s).toBeNull();
  });
  it('coup à la tête → pas d’intensité haute ni d’exercice à réaction (règle 4)', () => {
    const d = data({ concussion: { since: MONDAY, symptomsGone: false, medicalOk: false }, levels: { knee: 3, hip: 3, push: 6, pull: 3, scap: 2, coreFront: 3, coreLat: 2, coreBack: 2, hams: 2, agility: 6, cardio: 6 } }, { cardiacCheckDone: true });
    const { dec, s } = sessionOn(d, MONDAY);
    expect(dec.noHighIntensity).toBe(true);
    const ids = s!.blocks.flatMap((b) => b.items.map((i) => i.exercise));
    expect(ids.some((e) => e.headRisk)).toBe(false);
    expect(ids.find((e) => e.family === 'cardio')!.level).toBeLessThanOrEqual(3);
  });
  it('jamais de saut ni de travail au-dessus de la tête', () => {
    for (let i = 0; i < 28; i++) {
      const { s } = sessionOn(data(), addDays(MONDAY, i));
      s?.blocks.forEach((b) => b.items.forEach((it) => { expect(it.exercise.jump).toBeFalsy(); expect(it.exercise.overhead).toBeFalsy(); }));
    }
  });
  it('douleur ≥ 4/5 dans une zone → exercices de la zone remplacés', () => {
    const { s } = sessionOn(data(), MONDAY, ready(MONDAY, { pain: 4, painZone: 'genou' }));
    s!.blocks.forEach((b) => b.items.forEach((it) => expect(it.exercise.zones).not.toContain('genou')));
  });
  it('règle de douleur générale 0-3 / 4-5 / > 5', () => {
    const squat = byId('kb2');
    expect(painAction(squat, 3, 'genou').action).toBe('continue');
    expect(painAction(squat, 4, 'genou').action).toBe('regress');
    expect(painAction(squat, 6, 'genou').action).toBe('stop');
  });
  it('haut du corps : avis du kiné, douleur 3/10 → arrêt et palier −1', () => {
    const pu = byId('p6');
    expect(painAction(pu, 2, 'epaule_droite').action).toBe('continue');
    const r = painAction(pu, 3, 'epaule_droite');
    expect(r.action).toBe('stop');
    expect(r.tierDown).toBe(true);
  });
});

describe('épaule en reprise (programme §10)', () => {
  it('pas de haut du corps les jours de kiné ni le lendemain du sport en club', () => {
    const d = data();
    expect(upperAllowedOn(d, MONDAY).ok).toBe(false); // kiné
    expect(upperAllowedOn(d, addDays(MONDAY, 3)).ok).toBe(false); // jeudi, lendemain du sport en club
    expect(upperAllowedOn(d, addDays(MONDAY, 1)).ok).toBe(true); // mardi
    expect(upperAllowedOn(d, addDays(MONDAY, 5)).ok).toBe(true); // samedi
  });
  it('au plus 2 séances haut du corps par semaine', () => {
    const tue = addDays(MONDAY, 1);
    const d = data({ sessions: [
      { id: '1', date: MONDAY, dayType: 'upper', intensity: 'normal', plannedMinutes: 35, actualMinutes: 35, rpe: 6, pain: 0, upper: true, tooHard: [], completed: true },
      { id: '2', date: tue, dayType: 'upper', intensity: 'normal', plannedMinutes: 35, actualMinutes: 35, rpe: 6, pain: 0, upper: true, tooHard: [], completed: true },
    ] });
    expect(upperAllowedOn(d, addDays(MONDAY, 5)).ok).toBe(false);
  });
  it('palier de l’épaule : la poussée suit le palier', () => {
    for (const [tier, max] of [[1, 1], [2, 2], [3, 3], [4, 4], [5, 6]]) {
      const { s } = sessionOn(data({}, { shoulderTier: tier }), addDays(MONDAY, 1));
      const push = s!.blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'push');
      expect(push!.exercise.level).toBeLessThanOrEqual(max);
    }
  });
  it('poussée : 2 séries en semaines 1-2, tirage au moins autant que la poussée', () => {
    const { s } = sessionOn(data(), addDays(MONDAY, 1));
    const items = s!.blocks.flatMap((b) => b.items);
    const push = items.find((i) => i.exercise.family === 'push')!;
    const pull = items.filter((i) => i.exercise.family === 'pull' || i.exercise.family === 'scap');
    expect(push.maxRounds).toBe(2);
    expect(pull.reduce((a, i) => a + i.maxRounds, 0)).toBeGreaterThanOrEqual(push.maxRounds);
  });
  it('épaule pas revenue à la normale le matin → aucun exercice d’épaule', () => {
    const tue = addDays(MONDAY, 1);
    const { dec, s } = sessionOn(data(), tue, ready(tue, { shoulderBackToBaseline: false }));
    expect(dec.tierDown).toBe(true);
    expect(s!.blocks.some((b) => b.items.some((i) => i.exercise.upper))).toBe(false);
  });
});

describe('structure des séances (spec §6)', () => {
  const cases: [string, AppData][] = [
    ['standard', data()],
    ['sans bandes', data({}, { equipment: { bands: false, anchor: false, step: false, mat: true } })],
    ['débutant', data({ levels: { knee: 1, hip: 1, push: 1, pull: 1, scap: 1, coreFront: 1, coreLat: 1, coreBack: 1, hams: 1, agility: 1, cardio: 1 } }, { shoulderTier: 1 })],
    ['avancé', data({ levels: { knee: 6, hip: 6, push: 6, pull: 5, scap: 3, coreFront: 6, coreLat: 6, coreBack: 4, hams: 6, agility: 6, cardio: 6 } }, { cardiacCheckDone: true })],
    ['avec exercices du kiné', data({}, { kineExercises: [{ name: 'Rotations externes kiné', minutes: 3 }] })],
    ['plan 4 + 1 en semaine 6', data({}, { planMode: '4+1' })],
  ];
  for (const [name, d] of cases) {
    it(`${name} : 30-40 min, pas de muscle principal deux fois d’affilée`, () => {
      for (let i = 0; i < 84; i++) {
        const date = addDays(MONDAY, i);
        for (const r of [ready(date), ready(date, { fatigue: 4 })]) {
          const { s } = sessionOn(d, date, r);
          if (!s || s.intensity === 'recovery') continue;
          expect(s.estimatedMinutes, `${date} ${s.dayType} ${s.intensity}`).toBeGreaterThanOrEqual(30);
          expect(s.estimatedMinutes, `${date} ${s.dayType} ${s.intensity}`).toBeLessThanOrEqual(40);
          expect(hasConsecutiveSameMuscle(s)).toBe(false);
        }
      }
    });
  }
  it('aucun muscle principal en lourd deux jours de suite (3+1 et 4+1)', () => {
    for (const mode of ['3+1', '4+1'] as const) {
      const d = data({}, { planMode: mode });
      let prev = new Set<string>();
      for (let i = 0; i < 84; i++) {
        const date = addDays(MONDAY, i);
        const cur = heavyMuscles(sessionOn(d, date).s);
        for (const m of cur) expect(prev.has(m), `${mode} ${date} ${m}`).toBe(false);
        prev = cur;
      }
    }
  });
  it('plan hebdo 3+1 : lundi bas, mardi haut, jeudi récup, samedi complet, dimanche repos', () => {
    const types = Array.from({ length: 7 }, (_, i) => sessionOn(data(), addDays(MONDAY, i)).s?.dayType ?? 'none');
    expect(types).toEqual(['lower', 'upper', 'none', 'recovery', 'none', 'full', 'none']);
    expect(weekday(MONDAY)).toBe(0);
  });
  it('semaine 4 = décharge', () => {
    const { s } = sessionOn(data(), addDays(MONDAY, 21));
    expect(s!.intensity).toBe('deload');
  });
  it('agilité limitée sur sol glissant', () => {
    const d = data({ levels: { knee: 3, hip: 3, push: 6, pull: 3, scap: 2, coreFront: 3, coreLat: 2, coreBack: 2, hams: 2, agility: 6, cardio: 3 } }, { slipperyFloor: true });
    const { s } = sessionOn(d, MONDAY);
    const agi = s!.blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'agility')!;
    expect(agi.exercise.level).toBeLessThanOrEqual(4);
  });
});

describe('tests d’entrée et régressions', () => {
  it('correspondance tests → niveaux et asymétrie signalée', () => {
    const r = levelsFromTests({ date: MONDAY, squat60s: 30, bridgeLeft: 20, bridgeRight: 12, plankSec: 45, pushupsRIR3: 12, bandRowRIR2: 10, balanceOpenLeft: 30, balanceOpenRight: 30, squareTouches: 16, stepHR1min: 100 }, profile());
    expect(r.levels).toMatchObject({ knee: 3, hip: 2, coreFront: 3, push: 6, pull: 3, agility: 4, cardio: 3 });
    expect(r.flags.length).toBe(1);
  });
  it('équilibre < 10 s → agilité plafonnée à 2', () => {
    const r = levelsFromTests({ date: MONDAY, squareTouches: 25, balanceOpenLeft: 6, balanceOpenRight: 20 }, profile());
    expect(r.levels.agility).toBe(2);
  });
  it('« trop dur » 2 fois → niveau −1', () => {
    const lv = data().levels!;
    const r = regressionsAfterSession(lv, { kb3: 2, cf3: 1 }, [], byId);
    expect(r.levels.knee).toBe(2);
    expect(r.levels.coreFront).toBe(3);
  });
});

import { applySession } from '../src/engine/outcome';
describe('après la séance', () => {
  it('douleur épaule 3/10 au bilan après une séance haut du corps → palier −1', () => {
    const date = addDays(MONDAY, 1);
    const d = data();
    const s = generateSession(d, date, decideDay(d, date, ready(date)))!;
    const out = applySession(d, s, { actualMinutes: 35, tooHard: {}, painEvents: [], painStops: [], tierDown: false, completed: true, rpe: 6, pain: 3, painZone: 'epaule_droite' }, 'x', date);
    expect(out.profile!.shoulderTier).toBe(4);
    expect(out.sessions.length).toBe(1);
    expect(out.pains.length).toBe(1);
  });
});

import { previewDay } from '../src/engine/preview';
describe('calendrier : aperçu des séances à venir', () => {
  it('semaine à venir conforme au plan, marquée provisoire, sans haut du corps le lendemain du club', () => {
    const d = data();
    const types = Array.from({ length: 7 }, (_, i) => previewDay(d, addDays(MONDAY, 7 + i), MONDAY));
    expect(types.map((x) => x.session?.dayType ?? 'none')).toEqual(['lower', 'upper', 'none', 'recovery', 'none', 'full', 'none']);
    expect(types.every((x) => x.provisional)).toBe(true);
    expect(types[3].session?.upper ?? false).toBe(false);
  });
  it('semaine 4 annoncée en décharge', () => {
    const pv = previewDay(data(), addDays(MONDAY, 21), MONDAY);
    expect(pv.phase).toBe('deload');
    expect(pv.session!.intensity).toBe('deload');
  });
  it('jour passé : pas d’aperçu', () => {
    expect(previewDay(data(), MONDAY, addDays(MONDAY, 2)).session).toBeNull();
  });
});
