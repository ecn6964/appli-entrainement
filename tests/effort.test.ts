import { describe, expect, it } from 'vitest';
import { EFFORT_BANDS, effortBand } from '../src/engine/effort';
import { PARAMS } from '../src/engine/params';

describe("échelle d'effort", () => {
  it('chaque note de 0 à 10 a un seul repère', () => {
    for (let n = 0; n <= 10; n++) expect(EFFORT_BANDS.filter((b) => n >= b.from && n <= b.to)).toHaveLength(1);
  });
  it("reste cohérente avec les efforts visés et le seuil d'intensité haute", () => {
    expect(effortBand(PARAMS.session.plannedRPE.normal)?.label).toBe('Difficile');
    expect(effortBand(PARAMS.session.plannedRPE.light)?.label).toBe('Moyen');
    expect(effortBand(PARAMS.session.mobilityRPE)?.label).toBe('Facile');
    expect(effortBand(PARAMS.load.highIntensityRPE)?.from).toBe(PARAMS.load.highIntensityRPE);
  });
});
