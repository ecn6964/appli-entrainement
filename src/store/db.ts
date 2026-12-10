// Stockage local (IndexedDB). Aucune donnée ne quitte l'appareil (règle de sécurité 10).

import type { AppData } from '../engine/types';

export const SCHEMA_VERSION = 1;
const DB_NAME = 'appli-entrainement';
const STORE = 'kv';
const KEY = 'data';

export function emptyData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, tests: [], readiness: [], sessions: [], club: [], clubSkips: [], pains: [], rests: [] };
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function get(key: string): Promise<unknown> {
  const db = await open();
  return new Promise<unknown>((resolve, reject) => {
    const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function put(key: string, value: unknown): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadData(): Promise<AppData> {
  const v = await get(KEY);
  return v ? migrate(v) : emptyData();
}

export async function saveData(data: AppData): Promise<void> {
  await put(KEY, data);
}

/** Demande au navigateur de ne pas effacer les données (Safari peut purger un site non installé). */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

const ARRAYS = ['tests', 'readiness', 'sessions', 'club', 'clubSkips', 'pains', 'rests'] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function migrate(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Fichier illisible.');
  const d = raw as Partial<AppData>;
  if (typeof d.schemaVersion !== 'number') throw new Error('Ce fichier ne vient pas de l’appli (version absente).');
  if (d.schemaVersion > SCHEMA_VERSION) throw new Error('Ce fichier vient d’une version plus récente de l’appli. Mets d’abord l’appli à jour sur cet appareil.');
  for (const k of ARRAYS) {
    const v = d[k];
    if (v == null) continue;
    if (!Array.isArray(v)) throw new Error(`Fichier abîmé : « ${k} » n’est pas une liste.`);
    for (const item of v as unknown[]) {
      const date = (item as { date?: unknown } | null)?.date;
      if (typeof date !== 'string' || !DATE.test(date)) throw new Error(`Fichier abîmé : une entrée de « ${k} » n’a pas de date valide.`);
    }
  }
  if (d.profile != null && typeof d.profile !== 'object') throw new Error('Fichier abîmé : profil illisible.');
  const base = emptyData();
  return {
    ...base,
    ...d,
    tests: d.tests ?? [],
    readiness: d.readiness ?? [],
    sessions: d.sessions ?? [],
    club: d.club ?? [],
    clubSkips: d.clubSkips ?? [],
    pains: d.pains ?? [],
    rests: d.rests ?? [],
    schemaVersion: SCHEMA_VERSION,
  };
}

/** Enveloppe du fichier d'export : identifie l'appli et la date d'export. */
export const APP_ID = 'appli-entrainement';
export const FILE_FORMAT = 1;
export interface ExportFile { app: typeof APP_ID; format: number; exportedAt: string; data: AppData }

export function exportJSON(data: AppData, exportedAt = new Date().toISOString()): string {
  const file: ExportFile = { app: APP_ID, format: FILE_FORMAT, exportedAt, data };
  return JSON.stringify(file, null, 2);
}

export function exportFileName(date: string, time: string): string {
  return `entrainement-${date}-${time.replace(':', 'h')}.json`;
}

export interface Imported { data: AppData; exportedAt?: string }

export function importJSON(text: string): Imported {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Le fichier n’est pas un JSON valide.');
  }
  const p = parsed as Partial<ExportFile> | null;
  if (p && typeof p === 'object' && 'app' in p) {
    if (p.app !== APP_ID) throw new Error('Ce fichier ne vient pas de l’appli.');
    if (typeof p.format !== 'number' || p.format > FILE_FORMAT) throw new Error('Ce fichier vient d’une version plus récente de l’appli. Mets d’abord l’appli à jour sur cet appareil.');
    return { data: migrate(p.data), exportedAt: typeof p.exportedAt === 'string' ? p.exportedAt : undefined };
  }
  // Ancien format (v0.1) : les données brutes, sans enveloppe.
  return { data: migrate(parsed) };
}

export interface Summary {
  hasProfile: boolean;
  sessions: number;
  club: number;
  tests: number;
  readiness: number;
  rests: number;
  first?: string;
  last?: string;
}

/** Résumé lisible d'un jeu de données, pour la confirmation d'import. */
export function summarize(d: AppData): Summary {
  const dates = [...d.sessions, ...d.club, ...d.rests, ...d.readiness, ...d.tests].map((x) => x.date).sort();
  return {
    hasProfile: !!d.profile?.cycleStart,
    sessions: d.sessions.length,
    club: d.club.length,
    tests: d.tests.length,
    readiness: d.readiness.length,
    rests: d.rests.length,
    first: dates[0],
    last: dates[dates.length - 1],
  };
}

/** Avertissements avant d'écraser les données de l'appareil. */
export function importWarnings(current: AppData, incoming: AppData): string[] {
  const c = summarize(current);
  const n = summarize(incoming);
  const w: string[] = [];
  if (!n.hasProfile) w.push('Le fichier ne contient pas de profil : l’appli repartira de la configuration initiale.');
  if (c.last && (!n.last || n.last < c.last))
    w.push(`Le fichier s’arrête au ${n.last ?? '(vide)'} alors que cet appareil a des données jusqu’au ${c.last}. Ce qui a été saisi après sera perdu.`);
  const lost = (['sessions', 'club', 'tests', 'readiness', 'rests'] as const).filter((k) => n[k] < c[k]);
  if (lost.length) w.push('Le fichier contient moins d’entrées que cet appareil (' + lost.map((k) => `${LABEL[k]} : ${n[k]} au lieu de ${c[k]}`).join(', ') + ').');
  return w;
}

const LABEL = { sessions: 'séances', club: 'séances de club', tests: 'tests', readiness: 'questionnaires', rests: 'repos' } as const;

/** Copie des données d'avant le dernier import, pour pouvoir l'annuler. */
const UNDO_KEY = 'beforeImport';

/** Le retour en arrière n'est proposé que quelques jours, pour éviter d'écraser des séances saisies depuis. */
export const UNDO_DAYS = 7;

export async function saveUndo(data: AppData, now = Date.now()): Promise<void> {
  await put(UNDO_KEY, { savedAt: now, data });
}
export async function loadUndo(now = Date.now()): Promise<AppData | null> {
  const v = (await get(UNDO_KEY)) as { savedAt?: number; data?: unknown } | undefined;
  if (!v?.savedAt || now - v.savedAt > UNDO_DAYS * 86400000) return null;
  return migrate(v.data);
}
export async function clearUndo(): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(UNDO_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
