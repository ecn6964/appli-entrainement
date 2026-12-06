// Stockage local (IndexedDB). Aucune donnée ne quitte l'appareil (règle de sécurité 10).

import type { AppData } from '../engine/types';

export const SCHEMA_VERSION = 1;
const DB_NAME = 'appli-entrainement';
const STORE = 'kv';
const KEY = 'data';

export function emptyData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, tests: [], readiness: [], sessions: [], club: [], pains: [], rests: [] };
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadData(): Promise<AppData> {
  const db = await open();
  const v = await new Promise<unknown>((resolve, reject) => {
    const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return v ? migrate(v) : emptyData();
}

export async function saveData(data: AppData): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(data, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Demande au navigateur de ne pas effacer les données (Safari peut purger un site non installé). */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export function migrate(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('Fichier illisible.');
  const d = raw as Partial<AppData>;
  if (typeof d.schemaVersion !== 'number') throw new Error('Ce fichier ne vient pas de l’appli (version absente).');
  if (d.schemaVersion > SCHEMA_VERSION) throw new Error('Ce fichier vient d’une version plus récente de l’appli.');
  const base = emptyData();
  return {
    ...base,
    ...d,
    tests: d.tests ?? [],
    readiness: d.readiness ?? [],
    sessions: d.sessions ?? [],
    club: d.club ?? [],
    pains: d.pains ?? [],
    rests: d.rests ?? [],
    schemaVersion: SCHEMA_VERSION,
  };
}

export function exportJSON(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function importJSON(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Le fichier n’est pas un JSON valide.');
  }
  return migrate(parsed);
}
