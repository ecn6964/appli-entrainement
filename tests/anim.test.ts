import { describe, expect, it } from 'vitest';
import { ALL_EXERCISES } from '../src/engine/exercises';
import { ANIMS, animFor } from '../src/ui/anim/poses';

describe('animations', () => {
  it('chaque exercice de la bibliothèque a une animation', () => {
    const missing = ALL_EXERCISES.filter((e) => !animFor(e.id)).map((e) => e.id);
    expect(missing).toEqual([]);
  });
  it('les poses restent dans le cadre', () => {
    for (const [k, a] of Object.entries(ANIMS))
      for (const pose of [a.a, a.b])
        for (const [x, y] of Object.values(pose)) {
          expect(x, k).toBeGreaterThanOrEqual(0); expect(x, k).toBeLessThanOrEqual(200);
          expect(y, k).toBeGreaterThanOrEqual(0); expect(y, k).toBeLessThanOrEqual(182);
        }
  });
});
