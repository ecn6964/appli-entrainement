import { describe, expect, it } from 'vitest';
import { addDays } from '../src/engine/dates';
import { addClubLog, clubSkipped, deleteClubLog, knockQuestionNeeded, setClubSkip, updateClubLog } from '../src/engine/club';
import { concussionActive, decideDay } from '../src/engine/decision';
import { rollingWeekLoad } from '../src/engine/load';
import { migrate } from '../src/store/db';
import { data, MONDAY, ready } from './fixtures';
import type { ClubLog } from '../src/engine/types';

const WED = addDays(MONDAY, 2); // jour de club dans le profil fictif
const THU = addDays(MONDAY, 3);
const SUN = addDays(MONDAY, 6);
const log = (over: Partial<ClubLog> = {}): ClubLog => ({ id: 'k1', date: WED, minutes: 90, rpe: 6, sparring: false, headKnock: false, ...over });

describe('corriger une séance de club saisie', () => {
  it('modifier l\'effort recalcule la charge de la semaine et note la date de correction', () => {
    const d = addClubLog(data(), log());
    const before = rollingWeekLoad(d, SUN);
    const e = updateClubLog(d, 'k1', { rpe: 7, minutes: 60 }, THU);
    expect(rollingWeekLoad(e, SUN) - before).toBe(7 * 60 - 6 * 90);
    expect(e.club[0].editedOn).toBe(THU);
    expect(e.club).toHaveLength(1);
  });

  it('effort corrigé à 8 : le lendemain devient récupération ; corrigé à 6 : la restriction disparaît', () => {
    const base = addClubLog(data(), log());
    expect(decideDay(base, THU, ready(THU)).verdict).not.toBe('recovery');
    const hard = updateClubLog(base, 'k1', { rpe: 8 }, THU);
    expect(decideDay(hard, THU, ready(THU)).verdict).toBe('recovery');
    const back = updateClubLog(hard, 'k1', { rpe: 6 }, THU);
    expect(decideDay(back, THU, ready(THU)).verdict).toBe(decideDay(base, THU, ready(THU)).verdict);
  });

  it('changer la date déplace la séance et efface le marquage « pas de club » du nouveau jour', () => {
    const d = addClubLog(setClubSkip(data(), WED, true), log({ date: THU }));
    expect(clubSkipped(d, WED)).toBe(true);
    const e = updateClubLog(d, 'k1', { date: WED }, THU);
    expect(e.club[0].date).toBe(WED);
    expect(clubSkipped(e, WED)).toBe(false);
  });

  it('supprimer retire la charge ; « et noter pas de club » marque le jour habituel', () => {
    const d = addClubLog(data(), log());
    const plain = deleteClubLog(d, 'k1');
    expect(plain.club).toHaveLength(0);
    expect(clubSkipped(plain, WED)).toBe(false);
    expect(rollingWeekLoad(plain, SUN)).toBe(rollingWeekLoad(data(), SUN));
    expect(clubSkipped(deleteClubLog(d, 'k1', { markSkipped: true }), WED)).toBe(true);
    // jour non habituel : rien à marquer
    expect(clubSkipped(deleteClubLog(addClubLog(data(), log({ date: THU })), 'k1', { markSkipped: true }), THU)).toBe(false);
  });

  it('identifiant inconnu : aucune modification', () => {
    const d = addClubLog(data(), log());
    expect(updateClubLog(d, 'x', { rpe: 9 }, THU)).toBe(d);
    expect(deleteClubLog(d, 'x')).toBe(d);
  });
});

describe('coup à la tête et correction (règle de sécurité 4)', () => {
  it('cocher le coup à la tête en correction active la restriction', () => {
    const e = updateClubLog(addClubLog(data(), log()), 'k1', { headKnock: true }, THU);
    expect(concussionActive(e)).toBe(true);
    expect(e.concussion?.fromClubId).toBe('k1');
    expect(e.concussion?.since).toBe(WED);
  });

  it('décocher sans dire « erreur de saisie » ne lève pas la restriction', () => {
    const d = addClubLog(data(), log({ headKnock: true }));
    expect(knockQuestionNeeded(d, d.club[0])).toBe(true);
    const e = updateClubLog(d, 'k1', { headKnock: false }, THU);
    expect(e.club[0].headKnock).toBe(true);
    expect(concussionActive(e)).toBe(true);
  });

  it('« erreur de saisie » lève la restriction déclenchée par cette séance', () => {
    const d = addClubLog(data(), log({ headKnock: true }));
    const e = updateClubLog(d, 'k1', { headKnock: false }, THU, { knockWasError: true });
    expect(e.club[0].headKnock).toBe(false);
    expect(concussionActive(e)).toBe(false);
  });

  it('une autre séance avec coup à la tête maintient la restriction', () => {
    let d = addClubLog(data(), log({ id: 'k0', date: addDays(MONDAY, -5), headKnock: true }));
    d = addClubLog(d, log({ headKnock: true }));
    const e = updateClubLog(d, 'k1', { headKnock: false }, THU, { knockWasError: true });
    expect(concussionActive(e)).toBe(true);
    expect(e.concussion?.fromClubId).toBe('k0');
  });

  it('supprimer une séance avec coup à la tête : restriction maintenue sauf erreur de saisie', () => {
    const d = addClubLog(data(), log({ headKnock: true }));
    expect(concussionActive(deleteClubLog(d, 'k1'))).toBe(true);
    expect(concussionActive(deleteClubLog(d, 'k1', { knockWasError: true }))).toBe(false);
  });

  it('restriction déjà levée par le Profil : décocher ne pose pas la question', () => {
    const d = addClubLog(data(), log({ headKnock: true }));
    const lifted = { ...d, concussion: { ...d.concussion!, symptomsGone: true, medicalOk: true } };
    expect(knockQuestionNeeded(lifted, lifted.club[0])).toBe(false);
    expect(updateClubLog(lifted, 'k1', { headKnock: false }, THU).club[0].headKnock).toBe(false);
  });

  it('données antérieures (restriction sans lien vers la séance) : reconnue par la date', () => {
    const d = { ...addClubLog(data(), log({ headKnock: true })), concussion: { since: WED, symptomsGone: false, medicalOk: false } };
    expect(knockQuestionNeeded(d, d.club[0])).toBe(true);
    expect(concussionActive(updateClubLog(d, 'k1', { headKnock: false }, THU, { knockWasError: true }))).toBe(false);
  });

  it('les nouveaux champs facultatifs passent l\'export et l\'import', () => {
    const e = updateClubLog(addClubLog(data(), log({ headKnock: true })), 'k1', { rpe: 7 }, THU);
    const m = migrate(JSON.parse(JSON.stringify(e)));
    expect(m.club[0].editedOn).toBe(THU);
    expect(m.concussion?.fromClubId).toBe('k1');
  });
});
