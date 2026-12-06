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
    expect(steps.filter((x) => x.exercise?.id === push.exercise.id).length).toBe(2);
    expect(steps[0].block).toBe('warmup');
    expect(steps[steps.length - 1].block).toBe('cooldown');
  });
  it('remplacer un exercice ne touche que les étapes restantes', () => {
    const idx = steps.findIndex((x) => x.exercise?.family === 'push');
    const id = steps[idx].exercise!.id;
    const out = replaceExercise(steps, idx + 1, id, null);
    expect(out.filter((x) => x.exercise?.id === id).length).toBe(1);
    expect(out.some((x, i) => x.kind === 'rest' && out[i + 1]?.kind === 'rest')).toBe(false);
  });
});
