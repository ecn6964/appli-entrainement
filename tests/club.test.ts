import { describe, expect, it } from 'vitest';
import { addDays } from '../src/engine/dates';
import { addClubLog, clubSkipped, setClubSkip } from '../src/engine/club';
import { decideDay, upperAllowedOn } from '../src/engine/decision';
import { generateSession, plannedDay } from '../src/engine/generate';
import { rollingWeekLoad } from '../src/engine/load';
import { previewDay } from '../src/engine/preview';
import { migrate } from '../src/store/db';
import { data, MONDAY, ready } from './fixtures';
import type { AppData } from '../src/engine/types';

const WED = addDays(MONDAY, 2); // jour de club dans le profil fictif
const THU = addDays(MONDAY, 3);

function weekSessions(d: AppData) {
  return Array.from({ length: 7 }, (_, i) => addDays(MONDAY, i)).map((date) => generateSession(d, date, decideDay(d, date, ready(date))));
}

describe('séance de club non réalisée', () => {
  it('marquer et rétablir ; seulement un jour de club habituel', () => {
    const d = setClubSkip(data(), WED, true);
    expect(clubSkipped(d, WED)).toBe(true);
    expect(clubSkipped(setClubSkip(d, WED, false), WED)).toBe(false);
    expect(setClubSkip(data(), MONDAY, true).clubSkips ?? []).toEqual([]); // lundi n'est pas un jour de club
    expect(setClubSkip(setClubSkip(d, WED, true), WED, true).clubSkips).toHaveLength(1); // pas de doublon
  });

  it('une séance de club saisie ce jour-là annule le marquage', () => {
    const d = addClubLog(setClubSkip(data(), WED, true), { id: 'k', date: WED, minutes: 90, rpe: 6, sparring: false, headKnock: false });
    expect(clubSkipped(d, WED)).toBe(false);
    expect(setClubSkip(d, WED, true).clubSkips ?? []).toEqual([]);
  });

  it('le jour annulé devient une récupération active facultative (repos proposé), jamais une séance de force', () => {
    const d = setClubSkip(data(), WED, true);
    expect(plannedDay(d, WED).type).toBe('recovery');
    const dec = decideDay(d, WED, ready(WED));
    expect(dec.offerRest).toBe(true);
    const s = generateSession(d, WED, dec)!;
    expect(s.dayType).toBe('recovery');
    expect(s.intensity).toBe('recovery');
    expect(s.upper).toBe(false);
    expect(s.reasons.join(' ')).toMatch(/rattraper/);
  });

  it('rien n\'est rattrapé : les autres jours de la semaine ne s\'alourdissent pas', () => {
    const before = weekSessions(data());
    const after = weekSessions(setClubSkip(data(), WED, true));
    for (let i = 0; i < 7; i++) {
      if (i === 2) continue;
      expect(after[i]?.dayType).toBe(before[i]?.dayType);
      expect(after[i]?.intensity).toBe(before[i]?.intensity);
      expect(after[i]?.estimatedMinutes).toBe(before[i]?.estimatedMinutes);
    }
    // au plus 2 séances haut du corps par semaine, comme d'habitude
    expect(after.filter((s) => s?.upper).length).toBeLessThanOrEqual(2);
  });

  it('lève la contrainte « lendemain du club » pour le haut du corps', () => {
    expect(upperAllowedOn(data(), THU).ok).toBe(false);
    expect(upperAllowedOn(setClubSkip(data(), WED, true), THU).ok).toBe(true);
    // club le lundi : le mardi « haut du corps » est d'habitude converti ; il redevient possible si le club n'a pas lieu
    const mondayClub = data({}, { clubDays: [0], kineDays: [2, 4] });
    const tue = addDays(MONDAY, 1);
    expect(upperAllowedOn(mondayClub, tue).ok).toBe(false);
    expect(upperAllowedOn(setClubSkip(mondayClub, MONDAY, true), tue).ok).toBe(true);
  });

  it('la charge de la semaine baisse et rien ne la compense', () => {
    const k = { id: 'k', date: WED, minutes: 90, rpe: 6, sparring: false, headKnock: false };
    const withClub = rollingWeekLoad(addClubLog(data(), k), addDays(MONDAY, 6));
    const skipped = rollingWeekLoad(setClubSkip(data(), WED, true), addDays(MONDAY, 6));
    expect(skipped).toBeLessThan(withClub);
  });

  it('l\'aperçu du calendrier suit le marquage', () => {
    const d = setClubSkip(data(), WED, true);
    expect(previewDay(data(), WED, MONDAY).planned).toBe('none');
    expect(previewDay(d, WED, MONDAY).planned).toBe('recovery');
  });

  it('les anciens fichiers sans marquage restent lisibles ; les dates sont vérifiées', () => {
    const old = { ...data() } as Partial<AppData>;
    delete old.clubSkips;
    expect(migrate(old).clubSkips).toEqual([]);
    expect(() => migrate({ ...data(), clubSkips: [{ date: 'mercredi' }] })).toThrow();
  });
});
