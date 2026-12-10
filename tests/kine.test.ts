import { describe, expect, it } from 'vitest';
import { addDays } from '../src/engine/dates';
import { decideDay, upperAllowedOn } from '../src/engine/decision';
import { generateSession, plannedDay } from '../src/engine/generate';
import { clearKineMove, kineOn, moveKine } from '../src/engine/kine';
import { previewDay } from '../src/engine/preview';
import { migrate } from '../src/store/db';
import { data, MONDAY, ready } from './fixtures';
import type { AppData } from '../src/engine/types';

// Profil fictif : kiné lundi, mercredi, vendredi ; club le mercredi ; plan 3 + 1
// (lun bas, mar haut, mer rien, jeu récup, ven rien, sam complet, dim repos).
const TUE = addDays(MONDAY, 1);
const WED = addDays(MONDAY, 2);
const THU = addDays(MONDAY, 3);
const FRI = addDays(MONDAY, 4);
const SAT = addDays(MONDAY, 5);
const SUN = addDays(MONDAY, 6);
const BEFORE = addDays(MONDAY, -1); // « aujourd'hui » = dimanche précédent : toute la semaine est à venir

function session(d: AppData, date: string) {
  return generateSession(d, date, decideDay(d, date, ready(date)));
}
function weekTypes(d: AppData) {
  return Array.from({ length: 7 }, (_, i) => plannedDay(d, addDays(MONDAY, i)).type);
}

describe('séance de kiné déplacée', () => {
  it('la kiné suit le jour choisi, le jour libéré redevient libre', () => {
    const d = moveKine(data(), MONDAY, THU, BEFORE);
    expect(kineOn(d, MONDAY)).toBe(false);
    expect(kineOn(d, THU)).toBe(true);
    expect(upperAllowedOn(d, THU).ok).toBe(false);
    expect(clearKineMove(d, MONDAY).kineMoves).toEqual([]);
    expect(kineOn(clearKineMove(d, MONDAY), MONDAY)).toBe(true);
  });

  it('refuse un jour hors kiné habituelle, hors semaine, ou déjà un jour de kiné', () => {
    expect(moveKine(data(), TUE, THU, BEFORE).kineMoves).toEqual([]);
    expect(moveKine(data(), MONDAY, addDays(MONDAY, 7), BEFORE).kineMoves).toEqual([]);
    expect(moveKine(data(), MONDAY, WED, BEFORE).kineMoves).toEqual([]);
  });

  it('un nouveau déplacement remplace le précédent (pas de doublon)', () => {
    const d = moveKine(moveKine(data(), MONDAY, THU, BEFORE), MONDAY, SUN, BEFORE);
    expect(d.kineMoves).toHaveLength(1);
    expect(kineOn(d, SUN)).toBe(true);
    expect(kineOn(d, THU)).toBe(false);
  });

  it('lundi → mardi : la séance haut du corps passe au lundi, le bas du corps au mardi', () => {
    const d = moveKine(data(), MONDAY, TUE, BEFORE);
    expect(d.kineMoves![0].swap).toBe(true);
    expect(weekTypes(d)).toEqual(['upper', 'lower', 'none', 'recovery', 'none', 'full', 'rest']);
    const mon = session(d, MONDAY)!;
    expect(mon.upper).toBe(true);
    const tue = session(d, TUE)!;
    expect(tue.upper).toBe(false);
    expect(tue.dayType).toBe('lower');
    expect(tue.reasons.join(' ')).toMatch(/déplacée du lundi/);
  });

  it('vendredi → samedi : la séance complète passe au vendredi (plan 3 + 1)', () => {
    const d = moveKine(data(), FRI, SAT, BEFORE);
    expect(weekTypes(d)).toEqual(['lower', 'upper', 'none', 'recovery', 'full', 'none', 'rest']);
    expect(session(d, FRI)!.upper).toBe(true);
    expect(session(d, SAT)).toBeNull();
  });

  it('lundi → samedi : pas d’échange (haut du corps lundi et mardi d’affilée), le samedi perd son bloc haut du corps, rien n’est rattrapé', () => {
    const base = data();
    const d = moveKine(base, MONDAY, SAT, BEFORE);
    expect(d.kineMoves![0].swap).toBeUndefined();
    expect(weekTypes(d)).toEqual(weekTypes(base));
    const sat = session(d, SAT)!;
    expect(sat.upper).toBe(false);
    expect(sat.estimatedMinutes).toBeLessThanOrEqual(session(base, SAT)!.estimatedMinutes);
  });

  it('mercredi → mardi : jamais de séance maison un jour de club, donc pas d’échange ; le mardi passe en jambes légères', () => {
    const d = moveKine(data(), WED, TUE, BEFORE);
    expect(d.kineMoves![0].swap).toBeUndefined();
    const tue = session(d, TUE)!;
    expect(tue.upper).toBe(false);
    expect(tue.dayType).toBe('lowerLight');
  });

  it('vendredi → mardi : pas d’échange (le samedi porte déjà le haut du corps)', () => {
    const d = moveKine(data(), FRI, TUE, BEFORE);
    expect(d.kineMoves![0].swap).toBeUndefined();
    expect(session(d, TUE)!.upper).toBe(false);
  });

  it('pas d’échange si le jour libéré est passé ou si une séance est déjà faite', () => {
    expect(moveKine(data(), MONDAY, TUE, TUE).kineMoves![0].swap).toBeUndefined();
    const done = data({ sessions: [{ id: 's', date: MONDAY, dayType: 'lower', intensity: 'normal', plannedMinutes: 35, actualMinutes: 35, rpe: 6, pain: 0, upper: false, tooHard: [], completed: true }] });
    expect(moveKine(done, MONDAY, TUE, BEFORE).kineMoves![0].swap).toBeUndefined();
  });

  it('kiné annulée : aucune séance ajoutée ni alourdie', () => {
    const base = data();
    const d = moveKine(base, FRI, null, BEFORE);
    expect(kineOn(d, FRI)).toBe(false);
    expect(weekTypes(d)).toEqual(weekTypes(base));
    expect(session(d, FRI)).toBeNull();
  });

  it('jamais plus de 2 séances haut du corps dans la semaine après déplacement', () => {
    for (const [from, to] of [[MONDAY, TUE], [FRI, SAT], [MONDAY, SAT], [FRI, THU], [MONDAY, SUN]] as const) {
      const d = moveKine(data(), from, to, BEFORE);
      const ups = Array.from({ length: 7 }, (_, i) => addDays(MONDAY, i)).map((x) => session(d, x)).filter((s) => s?.upper).length;
      expect(ups).toBeLessThanOrEqual(2);
      // jamais de haut du corps un jour de kiné
      for (let i = 0; i < 7; i++) {
        const x = addDays(MONDAY, i);
        if (kineOn(d, x)) expect(session(d, x)?.upper ?? false).toBe(false);
      }
    }
  });

  it('l’aperçu du calendrier suit le déplacement', () => {
    const d = moveKine(data(), MONDAY, TUE, BEFORE);
    expect(previewDay(d, MONDAY, BEFORE).planned).toBe('upper');
    expect(previewDay(d, TUE, BEFORE).planned).toBe('lower');
  });

  it('les anciens fichiers sans kineMoves restent lisibles ; les déplacements passent dans l’export', () => {
    const old = { ...data() } as Partial<AppData>;
    delete old.kineMoves;
    expect(migrate(old).kineMoves).toEqual([]);
    const d = moveKine(data(), MONDAY, TUE, BEFORE);
    expect(migrate(JSON.parse(JSON.stringify(d))).kineMoves).toEqual(d.kineMoves);
  });
});
