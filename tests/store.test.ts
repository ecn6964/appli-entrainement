import { describe, expect, it } from 'vitest';
import { backupReminderDue } from '../src/engine/backup';
import { exportFileName, exportJSON, importJSON, importWarnings, summarize, emptyData } from '../src/store/db';
import { data, ready } from './fixtures';

const club = (id: string, date: string) => ({ id, date, minutes: 90, rpe: 6, sparring: false, headKnock: false });
const session = (id: string, date: string) => ({ id, date, dayType: 'lower' as const, intensity: 'normal' as const, plannedMinutes: 35, actualMinutes: 35, rpe: 6, pain: 0, upper: false, tooHard: [], completed: true });

describe('export / import (spec §6)', () => {
  it('restitue toutes les données, avec la date d’export', () => {
    const d = data({ club: [club('k1', '2027-01-06')], readiness: [ready('2027-01-05')], lastExport: '2027-01-02' });
    const r = importJSON(exportJSON(d, '2027-01-07T10:00:00.000Z'));
    expect(r.data).toEqual(d);
    expect(r.exportedAt).toBe('2027-01-07T10:00:00.000Z');
  });
  it('accepte l’ancien format v0.1 (données brutes, sans enveloppe)', () => {
    const d = data({ club: [club('k1', '2027-01-06')] });
    expect(importJSON(JSON.stringify(d)).data).toEqual(d);
  });
  it('enregistre la version de l’appli dans le fichier', () => {
    expect(importJSON(exportJSON(data(), '2027-01-07T10:00:00.000Z', '2027-01-07.1000')).appVersion).toBe('2027-01-07.1000');
  });
  it('accepte une enveloppe sans identifiant et un JSON encodé deux fois', () => {
    expect(importJSON(JSON.stringify({ format: 1, data: data() })).data.profile).toBeDefined();
    expect(importJSON(JSON.stringify(exportJSON(data()))).data.profile).toBeDefined();
  });
  it('tolère des espaces autour du JSON', () => {
    expect(importJSON('\n  ' + exportJSON(data()) + '\n\n').data.profile).toBeDefined();
  });
  it('tolère un BOM en tête de fichier', () => {
    expect(importJSON('﻿' + exportJSON(data())).data.profile).toBeDefined();
  });
  it('refuse un fichier étranger ou abîmé', () => {
    expect(() => importJSON('{"foo":1}')).toThrow();
    expect(() => importJSON('pas du json')).toThrow();
    expect(() => importJSON('[]')).toThrow();
    expect(() => importJSON(JSON.stringify({ app: 'autre', format: 1, data: data() }))).toThrow(/ne contient pas/);
    expect(() => importJSON(JSON.stringify({ ...data(), sessions: 'x' }))).toThrow(/liste/);
    expect(() => importJSON(JSON.stringify({ ...data(), club: [{ id: 'k' }] }))).toThrow(/date/);
  });
  it('refuse un fichier d’une version plus récente', () => {
    expect(() => importJSON(JSON.stringify({ app: 'appli-entrainement', format: 99, data: data() }))).toThrow(/plus récente/);
    expect(() => importJSON(JSON.stringify({ ...data(), schemaVersion: 99 }))).toThrow(/plus récente/);
  });
  it('nomme le fichier avec la date et l’heure', () => {
    expect(exportFileName('2027-01-07', '09:05')).toBe('entrainement-2027-01-07-09h05.json');
  });
});

describe('résumé et avertissements avant import', () => {
  it('résume le contenu', () => {
    const s = summarize(data({ sessions: [session('s1', '2027-01-04')], club: [club('k1', '2027-01-06')] }));
    expect(s).toMatchObject({ hasProfile: true, sessions: 1, club: 1, first: '2027-01-04', last: '2027-01-06' });
  });
  it('aucun avertissement sur un appareil neuf', () => {
    expect(importWarnings(emptyData(), data({ sessions: [session('s1', '2027-01-04')] }))).toEqual([]);
  });
  it('avertit si le fichier est plus ancien ou plus petit que l’appareil', () => {
    const current = data({ sessions: [session('s1', '2027-01-04'), session('s2', '2027-01-09')] });
    const older = data({ sessions: [session('s1', '2027-01-04')] });
    const w = importWarnings(current, older);
    expect(w.some((x) => x.includes('2027-01-09'))).toBe(true);
    expect(w.some((x) => x.includes('séances : 1 au lieu de 2'))).toBe(true);
  });
  it('avertit si le fichier n’a pas de profil', () => {
    expect(importWarnings(emptyData(), { ...emptyData(), sessions: [] })[0]).toMatch(/profil/);
  });
});

describe('rappel de sauvegarde (discret, reportable)', () => {
  const withData = (over = {}) => data({ sessions: [session('s1', '2027-01-04')], ...over });
  it('ne s’affiche pas sans données', () => expect(backupReminderDue(data(), '2027-02-01')).toBe(false));
  it('s’affiche si jamais exporté', () => expect(backupReminderDue(withData(), '2027-01-05')).toBe(true));
  it('attend 14 jours après un export', () => {
    expect(backupReminderDue(withData({ lastExport: '2027-01-05' }), '2027-01-18')).toBe(false);
    expect(backupReminderDue(withData({ lastExport: '2027-01-05' }), '2027-01-19')).toBe(true);
  });
  it('« Plus tard » le reporte', () => {
    expect(backupReminderDue(withData({ backupReminderAfter: '2027-01-12' }), '2027-01-11')).toBe(false);
    expect(backupReminderDue(withData({ backupReminderAfter: '2027-01-12' }), '2027-01-12')).toBe(true);
  });
});
