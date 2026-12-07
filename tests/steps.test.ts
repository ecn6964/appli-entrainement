import { describe, expect, it } from 'vitest';
import { addDays } from '../src/engine/dates';
import { decideDay } from '../src/engine/decision';
import { generateSession } from '../src/engine/generate';
import { replaceExercise, toSteps } from '../src/engine/steps';
import { data, MONDAY, ready } from './fixtures';

describe('lecteur : étapes', () => {
  const date = addDays(MONDAY, 1);
  const d = data();
  const s = generateSession(d, date, decideDay(d, date, ready(date)))!;
  const steps = toSteps(s);
  it('chaque exercice planifié apparaît, la poussée 2 fois (2 séries)', () => {
    const push = s.blocks.flatMap((b) => b.items).find((i) => i.exercise.family === 'push')!;
    expect(steps.filter((x) => x.kind === 'work' && x.exercise?.id === push.exercise.id).length).toBe(2);
    expect(steps[0].block).toBe('warmup');
    expect(steps[steps.length - 1].block).toBe('cooldown');
  });
  it('remplacer un exercice ne touche que les étapes restantes', () => {
    const idx = steps.findIndex((x) => x.kind === 'work' && x.exercise?.family === 'push');
    const id = steps[idx].exercise!.id;
    const out = replaceExercise(steps, idx + 1, id, null);
    expect(out.filter((x) => x.kind === 'work' && x.exercise?.id === id).length).toBe(1);
    expect(out.some((x, i) => x.kind === 'rest' && out[i + 1]?.kind === 'rest')).toBe(false);
  });
});

import { previousIndex } from '../src/engine/steps';
describe('lecteur : annonces, côtés, retour', () => {
  const date = addDays(MONDAY, 0);
  const d = data();
  const s = generateSession(d, date, decideDay(d, date, ready(date)))!;
  const steps = toSteps(s);
  it('chaque exercice est annoncé (annonce ou récupération juste avant)', () => {
    steps.forEach((st, i) => {
      if (st.kind !== 'work') return;
      const prev = steps[i - 1];
      const sameAsPrevWork = steps.slice(0, i).reverse().find((x) => x.kind === 'work')?.exercise?.id === st.exercise?.id;
      if (!sameAsPrevWork) expect(prev && ['prep', 'rest', 'switch'].includes(prev.kind), `${i} ${st.label}`).toBe(true);
    });
    expect(steps[0].kind).toBe('prep');
  });
  it('5 s de changement de côté entre gauche et droite', () => {
    steps.forEach((st, i) => {
      if (st.kind === 'work' && st.side === 'gauche') {
        expect(steps[i + 1].kind).toBe('switch');
        expect(steps[i + 1].seconds).toBe(5);
        expect(steps[i + 2].side).toBe('droite');
      }
    });
    expect(steps.some((x) => x.kind === 'switch')).toBe(true);
  });
  it('retour : revient à l’étape précédente en sautant annonces et changements de côté', () => {
    const iSwitch = steps.findIndex((x) => x.kind === 'switch');
    expect(steps[previousIndex(steps, iSwitch + 1)].side).toBe('gauche');
    expect(previousIndex(steps, 0)).toBe(0);
  });
});
