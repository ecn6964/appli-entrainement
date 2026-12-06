import { describe, expect, it } from 'vitest';
import { exportJSON, importJSON } from '../src/store/db';
import { data } from './fixtures';

describe('export / import (spec §6)', () => {
  it('restitue toutes les données', () => {
    const d = data({ club: [{ id: 'k1', date: '2027-01-06', minutes: 90, rpe: 6, sparring: false, headKnock: false }], lastExport: '2027-01-02' });
    expect(importJSON(exportJSON(d))).toEqual(d);
  });
  it('refuse un fichier étranger', () => {
    expect(() => importJSON('{"foo":1}')).toThrow();
    expect(() => importJSON('pas du json')).toThrow();
  });
});
