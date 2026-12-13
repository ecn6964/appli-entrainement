import { describe, expect, it } from 'vitest';
import { addDays, diffDays, weekday } from '../src/engine/dates';
import { decideDay } from '../src/engine/decision';
import { generateSession, plannedDay } from '../src/engine/generate';
import { maybeTriggerDeload, nextScheduledAfter, scheduledDeload } from '../src/engine/deload';
import { applyMorningChecks, zonesToCheck } from '../src/engine/nextday';
import { setClubSkip } from '../src/engine/club';
import { PARAMS } from '../src/engine/params';
import { data, MONDAY, ready } from './fixtures';
import type { AppData, Deload } from '../src/engine/types';

const week = (n: number) => addDays(MONDAY, 7 * (n - 1)); // lundi de la semaine n
const deload = (start: string, over: Partial<Deload> = {}): Deload => ({ start, end: addDays(start, 6), reasons: ['test'], ...over });

describe('plan 4 + 1 : vendredi mobilité + cardio doux (decisions.md 2026-12-13)', () => {
  const d = data({}, { planMode: '4+1' });
  const fri = addDays(week(6), 4);
  const s = generateSession(d, fri, decideDay(d, fri, ready(fri)))!;

  it('le vendredi est un jour mobilité, le samedi reste la séance complète', () => {
    expect(plannedDay(d, fri).type).toBe('mobility');
    expect(plannedDay(d, addDays(fri, 1)).type).toBe('full');
    expect(s.dayType).toBe('mobility');
  });
  it('aucune force, aucun haut du corps, effort sous le seuil d’intensité haute, 30 à 40 min', () => {
    const families = s.blocks.flatMap((b) => b.items.map((i) => i.exercise.family));
    expect(families.some((f) => ['knee', 'hip', 'push', 'pull', 'scap', 'coreFront', 'coreLat', 'agility'].includes(f))).toBe(false);
    expect(families).toContain('cardio');
    expect(s.upper).toBe(false);
    expect(s.plannedRPE).toBeLessThan(PARAMS.load.highIntensityRPE);
    expect(s.estimatedMinutes).toBeGreaterThanOrEqual(30);
    expect(s.estimatedMinutes).toBeLessThanOrEqual(40);
  });
  it('cardio doux : niveau 2 au plus, jamais d’intervalles courts', () => {
    const car = s.blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'cardio')!;
    expect(car.exercise.level).toBeLessThanOrEqual(PARAMS.session.mobilityCardio.maxLevel);
    expect(car.interval!.work).toBe(PARAMS.session.mobilityCardio.work);
  });
  it('ne fait jamais progresser (intensité allégée)', () => {
    expect(s.intensity).toBe('light');
  });
  it('avant la semaine 5 : toujours le plan 3 + 1 (rien le vendredi)', () => {
    const f2 = addDays(week(2), 4);
    expect(plannedDay(d, f2).type).toBe('none');
  });
});

describe('décharge programmée recalée après une décharge anticipée (decisions.md 2026-12-13)', () => {
  it('sans décharge anticipée : semaines 4, 8, 12 puis 16', () => {
    const d = data();
    const on = Array.from({ length: 16 }, (_, i) => i + 1).filter((n) => scheduledDeload(d, addDays(week(n), 2)).on);
    expect(on).toEqual([4, 8, 12, 16]);
  });

  it('anticipée en semaine 6 : la semaine 8 saute, prochaine en semaine 11, puis toutes les 4 semaines', () => {
    const d = data({ deloads: [deload(addDays(week(6), 2))] });
    const on = Array.from({ length: 20 }, (_, i) => i + 1).filter((n) => scheduledDeload(d, addDays(week(n), 3)).on);
    expect(on).toEqual([4, 11, 15, 19]);
  });

  it('quel que soit le jour de départ : 4 à 5 semaines entre le début de l’anticipée et la suivante (règle 8 : 4 à 6)', () => {
    for (let k = 0; k < 7 * 12; k++) {
      const start = addDays(MONDAY, k);
      const next = nextScheduledAfter(deload(start));
      expect(weekday(next)).toBe(0);
      const gap = diffDays(next, start);
      expect(gap).toBeGreaterThanOrEqual(28);
      expect(gap).toBeLessThanOrEqual(35);
      // au moins 3 semaines normales complètes après la fin
      expect(diffDays(next, addDays(start, 6))).toBeGreaterThan(21);
    }
  });

  it('une décharge anticipée annulée ne recale rien', () => {
    const d = data({ deloads: [deload(addDays(week(6), 2), { cancelledOn: addDays(week(6), 2) })] });
    expect(scheduledDeload(d, addDays(week(8), 1)).on).toBe(true);
  });

  it('la séance de la semaine recalée est en décharge et l’explique', () => {
    const d = data({ deloads: [deload(addDays(week(6), 2))] });
    const tue = addDays(week(11), 1);
    const s = generateSession(d, tue, decideDay(d, tue, ready(tue)))!;
    expect(s.intensity).toBe('deload');
    expect(s.reasons.join(' ')).toMatch(/recalée après la décharge anticipée/);
    const tue8 = addDays(week(8), 1);
    expect(generateSession(d, tue8, decideDay(d, tue8, ready(tue8)))!.intensity).toBe('normal');
  });

  it('pas de nouvelle décharge anticipée pendant une semaine programmée recalée', () => {
    let d: AppData = data({ deloads: [deload(addDays(week(6), 2))] });
    const tue = addDays(week(11), 1);
    for (let i = 0; i < 3; i++) d = { ...d, readiness: [...d.readiness, ready(addDays(tue, i - 2), { sleep: 4, fatigue: 4 })] };
    expect(maybeTriggerDeload(d, tue).deloads!.length).toBe(1);
  });
});

describe('règle 6, 2e partie : douleur revenue au niveau habituel le lendemain, toutes zones', () => {
  const MON = week(2);
  const TUE = addDays(MON, 1);
  const kneePain = { id: 'p1', date: MON, zone: 'genou' as const, intensity: 2, exerciseId: 'kb3' };

  it('une douleur notée hier (genou) est revérifiée ce matin ; rien sans douleur', () => {
    expect(zonesToCheck(data({ pains: [kneePain] }), TUE)).toEqual(['genou']);
    expect(zonesToCheck(data(), TUE)).toEqual([]);
    expect(zonesToCheck(data({ pains: [kneePain] }), addDays(TUE, 1))).toEqual([]);
  });

  it('épaule : pas de doublon avec la question épaule après une séance haut du corps', () => {
    const sh = { id: 'p2', date: MON, zone: 'epaule_droite' as const, intensity: 2 };
    const up = { id: 's', date: MON, dayType: 'upper' as const, intensity: 'normal' as const, plannedMinutes: 35, actualMinutes: 35, rpe: 6, pain: 0, upper: true, tooHard: [], completed: true };
    expect(zonesToCheck(data({ pains: [sh] }), TUE)).toEqual(['epaule_droite']);
    expect(zonesToCheck(data({ pains: [sh], sessions: [up] }), TUE)).toEqual([]);
  });

  it('« plus de douleur » : zone ménagée aujourd’hui, aucun exercice du genou', () => {
    const d = data({ pains: [kneePain] });
    const r = ready(TUE, { zonesBackToBaseline: { genou: false } });
    const dec = decideDay(d, TUE, r);
    expect(dec.excludedZones).toContain('genou');
    const s = generateSession(d, TUE, dec)!;
    const zones = s.blocks.filter((b) => b.key === 'A' || b.key === 'B' || b.key === 'agicardio').flatMap((b) => b.items.flatMap((i) => i.exercise.zones));
    expect(zones).not.toContain('genou');
  });

  it('« plus de douleur » : l’exercice en cause redescend d’une variante, une seule fois par jour', () => {
    const d = data({ pains: [kneePain] });
    const r = ready(TUE, { zonesBackToBaseline: { genou: false } });
    const once = applyMorningChecks(d, r);
    expect(once.data.levels!.knee).toBe(2);
    expect(once.data.progress?.knee).toEqual({ step: 0, levelChangedOn: TUE });
    // questionnaire refait le même jour
    const again = applyMorningChecks({ ...once.data, readiness: [r] }, { ...r, time: '19:00' });
    expect(again.data.levels!.knee).toBe(2);
  });

  it('« comme avant la séance » : rien ne change', () => {
    const d = data({ pains: [kneePain] });
    const r = ready(TUE, { zonesBackToBaseline: { genou: true } });
    expect(applyMorningChecks(d, r).data.levels).toEqual(d.levels);
    expect(decideDay(d, TUE, r).excludedZones).not.toContain('genou');
  });

  it('épaule en reprise plus douloureuse : palier −1, une seule fois même si le questionnaire est refait', () => {
    const d = data({}, { rehabShoulder: 'epaule_droite', shoulderTier: 4 });
    const r = ready(TUE, { shoulderBackToBaseline: false });
    const once = applyMorningChecks(d, r).data;
    expect(once.profile!.shoulderTier).toBe(3);
    const again = applyMorningChecks({ ...once, readiness: [r] }, r).data;
    expect(again.profile!.shoulderTier).toBe(3);
    const viaZone = applyMorningChecks(d, ready(TUE, { zonesBackToBaseline: { epaule_droite: false } })).data;
    expect(viaZone.profile!.shoulderTier).toBe(3);
  });
});

describe('veille du club : réglage « combat ou sparring » (decisions.md 2026-12-13)', () => {
  const TUE = addDays(week(2), 1); // club le mercredi dans les données de test

  it('par défaut (pas de combat) : la veille du club reste une séance normale', () => {
    const dec = decideDay(data(), TUE, ready(TUE));
    expect(dec.verdict).toBe('train');
  });
  it('combat coché : séance allégée la veille', () => {
    const dec = decideDay(data({}, { clubCombat: true }), TUE, ready(TUE));
    expect(dec.verdict).toBe('light');
    expect(dec.reasons.join(' ')).toMatch(/combat demain/);
  });
  it('combat coché mais club annulé demain : pas de restriction', () => {
    const d = setClubSkip(data({}, { clubCombat: true }), addDays(TUE, 1), true);
    expect(decideDay(d, TUE, ready(TUE)).verdict).toBe('train');
  });
  it('le lendemain d’un club à effort 8 ou plus reste en récupération, combat ou non', () => {
    const d = data({ club: [{ id: 'k', date: addDays(TUE, 1), minutes: 90, rpe: 8, sparring: false, headKnock: false }] });
    expect(decideDay(d, addDays(TUE, 2), ready(addDays(TUE, 2))).verdict).toBe('recovery');
  });
});
