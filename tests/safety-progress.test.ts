import { describe, expect, it } from 'vitest';
import { addDays, weekday } from '../src/engine/dates';
import { decideDay } from '../src/engine/decision';
import { generateSession } from '../src/engine/generate';
import { applySession, previewChanges, type SessionOutcome } from '../src/engine/outcome';
import { cancelDeload, deloadCriteria, maybeTriggerDeload, activeDeload } from '../src/engine/deload';
import { stepOf } from '../src/engine/progress';
import { PARAMS } from '../src/engine/params';
import { data, MONDAY, ready } from './fixtures';
import type { AppData, GeneratedSession, Readiness } from '../src/engine/types';

const TUESDAY = addDays(MONDAY, 1);

function ok(s: GeneratedSession, over: Partial<SessionOutcome> = {}): SessionOutcome {
  return { actualMinutes: s.estimatedMinutes, tooHard: {}, painEvents: [], painStops: [], tierDown: false, completed: true, rpe: s.plannedRPE, pain: 0, ...over };
}

/** Simule n jours : questionnaire (au vert par défaut), séance faite telle que générée. */
function simulate(d0: AppData, days: number, opts: { readiness?: (date: string) => Readiness; outcome?: (s: GeneratedSession) => Partial<SessionOutcome> } = {}) {
  let d = d0;
  const log: { date: string; s: GeneratedSession; changes: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(MONDAY, i);
    if (weekday(date) === 2) d = { ...d, club: [...d.club, { id: 'c' + i, date, minutes: 90, rpe: 6, sparring: false, headKnock: false }] };
    const r = opts.readiness?.(date) ?? ready(date);
    d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, r] }, date);
    const s = generateSession(d, date, decideDay(d, date, r, PARAMS.session.plannedRPE.normal * 35));
    if (!s) continue;
    const o = ok(s, opts.outcome?.(s));
    const changes = previewChanges(d, s, o, date);
    d = applySession(d, s, o, 'x' + i, date);
    log.push({ date, s, changes });
  }
  return { d, log };
}

describe('signal d’alerte (règles 1 et 2)', () => {
  const s0 = generateSession(data(), MONDAY, decideDay(data(), MONDAY, ready(MONDAY)))!;
  const stopped = applySession(data(), s0, ok(s0, { completed: false, stoppedBySignal: 'Douleur ou oppression dans la poitrine', rpe: 0 }), 'a', MONDAY);

  it('un arrêt par signal pose un verrou', () => {
    expect(stopped.stopLock).toMatchObject({ since: MONDAY, symptomsGone: false, medicalOk: false });
  });
  it('tant que la reprise n’est pas validée : aucune séance, ni le lendemain ni dans 10 jours', () => {
    for (const date of [TUESDAY, addDays(MONDAY, 5), addDays(MONDAY, 10)]) {
      const dec = decideDay(stopped, date, ready(date));
      expect(dec.verdict).toBe('rest');
      expect(generateSession(stopped, date, dec)).toBeNull();
    }
  });
  it('symptômes disparus seuls : toujours bloqué ; + avis médical : séance possible', () => {
    const half = { ...stopped, stopLock: { ...stopped.stopLock!, symptomsGone: true } };
    expect(decideDay(half, TUESDAY, ready(TUESDAY)).verdict).toBe('rest');
    const cleared = { ...stopped, stopLock: { ...stopped.stopLock!, symptomsGone: true, medicalOk: true } };
    expect(decideDay(cleared, TUESDAY, ready(TUESDAY)).verdict).toBe('train');
  });
  it('une séance arrêtée ne fait jamais progresser', () => {
    expect(stepOf(stopped, 'knee')).toBe(0);
  });
});

describe('épaule en reprise au questionnaire du matin (seuil du kiné < 3/10)', () => {
  const d = data({}, { rehabShoulder: 'epaule_droite' });
  const upperIn = (r: Readiness) => {
    const s = generateSession(d, TUESDAY, decideDay(d, TUESDAY, r))!;
    return s.blocks.some((b) => b.items.some((i) => i.exercise.upper));
  };
  it('épaule à 2/10 : haut du corps proposé', () => expect(upperIn(ready(TUESDAY, { shoulderPain: 2 }))).toBe(true));
  it('épaule à 3/10 : aucun exercice d’épaule', () => expect(upperIn(ready(TUESDAY, { shoulderPain: 3 }))).toBe(false));
  it('douleur 3/5 notée à l’épaule dans le questionnaire : aucun exercice d’épaule', () =>
    expect(upperIn(ready(TUESDAY, { pain: 3, painZone: 'epaule_droite' }))).toBe(false));
  it('douleur 3/5 au genou : le haut du corps reste possible', () =>
    expect(upperIn(ready(TUESDAY, { pain: 3, painZone: 'genou' }))).toBe(true));
});

describe('double progression (programme §5)', () => {
  const base = data({}, { rehabShoulder: 'epaule_droite' });

  it('aucune progression en introduction (semaines 1-2)', () => {
    const { d } = simulate(base, 14);
    expect(d.progress ?? {}).toEqual({});
    expect(d.levels).toEqual(base.levels);
  });

  it('répétitions d’abord, nouvelle variante seulement à partir de la semaine 5, une variable à la fois', () => {
    const { d, log } = simulate(base, 7 * 12);
    for (const x of log) {
      const week = Math.floor((new Date(x.date).getTime() - new Date(MONDAY).getTime()) / 86400000 / 7) + 1;
      const levelUps = x.changes.filter((c) => c.includes('variante suivante'));
      const reps = x.changes.filter((c) => c.includes('→') && !c.includes('niveau'));
      if (week < PARAMS.progression.levelUpFromWeek) expect(levelUps).toHaveLength(0);
      expect(levelUps.length).toBeLessThanOrEqual(1);
      if (levelUps.length) expect(reps).toHaveLength(0);
      if (x.s.intensity !== 'normal') expect(x.changes).toHaveLength(0);
    }
    // Au bout de 12 semaines au vert, les jambes ont progressé
    expect(d.levels!.knee).toBeGreaterThan(base.levels!.knee);
    expect(d.levels!.hip).toBeGreaterThan(base.levels!.hip);
    // Plafond du palier de l'épaule respecté
    expect(d.levels!.pull).toBeLessThanOrEqual(PARAMS.shoulder.pullLevelForTier[5]);
  });

  it('au moins 2 semaines entre deux variantes d’une même famille', () => {
    const { log } = simulate(base, 7 * 24);
    const last: Record<string, string> = {};
    for (const x of log) for (const c of x.changes.filter((c) => c.includes('variante suivante'))) {
      const fam = c.split(' :')[0];
      if (last[fam]) expect((new Date(x.date).getTime() - new Date(last[fam]).getTime()) / 86400000).toBeGreaterThanOrEqual(14);
      last[fam] = x.date;
    }
  });

  it('effort au-dessus de l’effort visé, douleur 3/10 ou « trop dur » : pas de progression', () => {
    const run = (o: (s: GeneratedSession) => Partial<SessionOutcome>) => simulate(base, 7 * 3, { outcome: o }).d;
    expect(run((s) => ({ rpe: s.plannedRPE + 1 })).progress ?? {}).toEqual({});
    expect(run(() => ({ pain: 3, painZone: 'genou' })).progress ?? {}).toEqual({});
    const knee = run((s) => {
      const id = s.blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'knee' && i.heavy)?.exercise.id;
      return id ? { tooHard: { [id]: 1 } } : {};
    });
    expect(stepOf(knee, 'knee')).toBe(0);
  });

  it('les cibles montent dans la fourchette au fil des séances', () => {
    const { log } = simulate(base, 7 * 4);
    const squats = log.filter((x) => x.s.intensity === 'normal' && x.s.dayType === 'lower').map((x) => x.s.blocks.find((b) => b.key === 'A')!.items[0].target);
    expect(squats.length).toBeGreaterThan(0);
    expect(squats[squats.length - 1]).toBeGreaterThanOrEqual(squats[0]);
  });

  it('séances toujours entre 30 et 40 min, même après 24 semaines de progression', () => {
    const { log } = simulate(base, 7 * 24);
    for (const x of log.filter((l) => l.s.dayType !== 'recovery')) {
      expect(x.s.estimatedMinutes).toBeGreaterThanOrEqual(30);
      expect(x.s.estimatedMinutes).toBeLessThanOrEqual(40);
    }
  });
});

describe('décharge anticipée (programme §9)', () => {
  const W3 = addDays(MONDAY, 14); // semaine 3, hors décharge programmée
  const tired = (date: string) => ready(date, { sleep: 4, fatigue: 4 }); // fatigue à l'orange + mauvais sommeil

  it('un seul critère : pas de décharge', () => {
    let d = data();
    for (let i = 0; i < 3; i++) d = { ...d, readiness: [...d.readiness, ready(addDays(W3, i), { sleep: 4 })] };
    expect(deloadCriteria(d, addDays(W3, 2))).toHaveLength(1);
    expect(activeDeload(maybeTriggerDeload(d, addDays(W3, 2)), addDays(W3, 2))).toBeUndefined();
  });

  it('2 critères sur 7 jours : décharge de 7 jours, séances en décharge, aucune progression', () => {
    let d = data();
    for (let i = 0; i < 3; i++) d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, tired(addDays(W3, i))] }, addDays(W3, i));
    const dl = activeDeload(d, addDays(W3, 2))!;
    expect(dl).toBeDefined();
    expect(dl.reasons.length).toBeGreaterThanOrEqual(2);
    expect(dl.end).toBe(addDays(W3, 8));
    const sat = addDays(W3, 5);
    const s = generateSession(d, sat, decideDay(d, sat, ready(sat)))!;
    expect(s.intensity).toBe('deload');
    expect(s.reasons.join(' ')).toContain('Décharge anticipée');
    expect(previewChanges(d, s, ok(s), sat)).toHaveLength(0);
  });

  it('annulée avec confirmation : pas reproposée pendant 7 jours', () => {
    let d = data();
    for (let i = 0; i < 3; i++) d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, tired(addDays(W3, i))] }, addDays(W3, i));
    d = cancelDeload(d, activeDeload(d, addDays(W3, 2))!, addDays(W3, 2));
    d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, tired(addDays(W3, 3))] }, addDays(W3, 3));
    expect(activeDeload(d, addDays(W3, 3))).toBeUndefined();
  });

  it('pendant une semaine de décharge programmée : rien de plus', () => {
    const W4 = addDays(MONDAY, 21);
    let d = data();
    for (let i = 0; i < 3; i++) d = maybeTriggerDeload({ ...d, readiness: [...d.readiness, tired(addDays(W4, i))] }, addDays(W4, i));
    expect(d.deloads ?? []).toHaveLength(0);
  });
});

describe('introduction seulement au premier cycle (décision du 2026-12-12)', () => {
  const sat = (w: number) => addDays(MONDAY, 7 * (w - 1) + 5);
  const intensity = (w: number) => generateSession(data(), sat(w), decideDay(data(), sat(w), ready(sat(w))))!.intensity;
  it('semaines 1-2 : introduction ; semaines 13-14 : normales ; décharges 4, 12, 16 inchangées', () => {
    expect(intensity(1)).toBe('intro');
    expect(intensity(2)).toBe('intro');
    expect(intensity(13)).toBe('normal');
    expect(intensity(14)).toBe('normal');
    expect(intensity(4)).toBe('deload');
    expect(intensity(12)).toBe('deload');
    expect(intensity(16)).toBe('deload');
  });
});
