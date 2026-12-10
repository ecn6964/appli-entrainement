// Sauvegarde et transfert entre appareils : fichier JSON, partage natif iOS (AirDrop, Fichiers / iCloud Drive).
// Aucun serveur : c'est l'utilisateur qui choisit où va le fichier (règle de sécurité 10).
import { useEffect, useState } from 'preact/hooks';
import { today } from '../engine/dates';
import type { AppData } from '../engine/types';
import { APP_VERSION, clearUndo, exportFileName, exportJSON, importJSON, importWarnings, loadUndo, saveUndo, summarize, type Imported } from '../store/db';
import type { Update } from './common';

const n = (k: number, word: string) => `${k} ${word}${k > 1 ? 's' : ''}`;

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function fmtExport(iso?: string) {
  if (!iso) return 'date inconnue (ancien format)';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
}

/** importOnly : version réduite pour le premier écran d'un nouvel appareil (pas de profil, donc pas d'historique). */
export function Backup({ data, update, replaceAll, importOnly = false }: { data: AppData; update: Update; replaceAll: (d: AppData) => void; importOnly?: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<Imported | null>(null);
  const [undo, setUndo] = useState<AppData | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => { loadUndo().then(setUndo).catch(() => setUndo(null)); }, []);

  const doExport = async () => {
    setMsg(null);
    const date = today();
    const name = exportFileName(date, nowHHMM());
    const file = new File([exportJSON({ ...data, lastExport: date, backupReminderAfter: undefined })], name, { type: 'application/json' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file] });
        setMsg('Fichier envoyé. Sur l’autre appareil : Historique → Importer.');
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        setMsg('Fichier téléchargé.');
      }
      update((d) => ({ ...d, lastExport: date, backupReminderAfter: undefined }));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg('Export impossible : ' + (e as Error).message);
    }
  };

  const onFile = async (input: HTMLInputElement) => {
    const f = input.files?.[0];
    input.value = ''; // permet de rechoisir le même fichier
    if (!f) return;
    setMsg(null);
    try { setPending(importJSON(await f.text())); } catch (e) { setPending(null); setMsg((e as Error).message); }
  };

  const confirmImport = async () => {
    if (!pending) return;
    try {
      await saveUndo(data);
      setUndo(data);
      replaceAll(pending.data);
      setPending(null);
      setMsg('Import terminé.');
    } catch (e) {
      setMsg('Import impossible : ' + (e as Error).message);
    }
  };

  const doUndo = async () => {
    if (!undo) return;
    replaceAll(undo);
    await clearUndo().catch(() => undefined);
    setUndo(null);
    setMsg('Données d’avant rétablies.');
  };

  const doWipe = async () => {
    await saveUndo(data).catch(() => undefined);
    setUndo(data);
    replaceAll({ schemaVersion: data.schemaVersion, tests: [], readiness: [], sessions: [], club: [], clubSkips: [], kineMoves: [], pains: [], rests: [] });
    setConfirmWipe(false);
  };

  const s = pending ? summarize(pending.data) : null;
  const warnings = pending ? importWarnings(data, pending.data) : [];

  return (
    <>
      <div class="card">
        {importOnly ? <>
          <h3>Déjà utilisée sur un autre appareil ?</h3>
          <p class="muted">Exporte tes données depuis l’autre appareil (Historique → Exporter → AirDrop ou Fichiers), puis importe le fichier ici. Version de l’appli : {APP_VERSION}.</p>
        </> : <>
        <h3>Sauvegarde et transfert</h3>
        <p class="muted">Tes données restent sur cet appareil. Pour les copier sur l’iPad ou les mettre à l’abri, exporte un fichier : AirDrop vers ton autre appareil, ou « Enregistrer dans Fichiers » (iCloud Drive). Le fichier contient tes données de santé : garde-le pour toi.{data.lastExport ? ` Dernier export : ${data.lastExport}.` : ' Aucun export pour l’instant.'}</p>
        <p class="muted" style={{ fontSize: '.85rem' }}>Version de l’appli : {APP_VERSION}. Les deux appareils doivent avoir la même version, ou celui qui importe une plus récente.</p>
        </>}
        <div class="row">
          {!importOnly && <button class="primary" onClick={doExport}>Exporter</button>}
          <label class="btn" style={{ textAlign: 'center', margin: 0, color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Importer
            <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => onFile(e.target as HTMLInputElement)} />
          </label>
        </div>
        {msg && <p role="status">{msg}</p>}
        {pending && s && (
          <div class={`card ${warnings.length ? 'warn' : ''}`}>
            <h3 style={{ marginTop: 0 }}>Contenu du fichier</h3>
            <ul>
              <li>Exporté le {fmtExport(pending.exportedAt)}{pending.appVersion ? ` (version ${pending.appVersion})` : ''}</li>
              <li>Profil : {s.hasProfile ? 'oui' : 'non'}</li>
              <li>{n(s.sessions, 'séance')}, {n(s.club, 'séance')} de club, {s.rests} repos</li>
              <li>{n(s.tests, 'test')}, {n(s.readiness, 'questionnaire')}</li>
              {s.first && <li>Du {s.first} au {s.last}</li>}
            </ul>
            {warnings.map((w) => <p><b>Attention :</b> {w}</p>)}
            <p>Les données de cet appareil seront <b>remplacées</b> (pas fusionnées). Tu pourras revenir en arrière depuis Historique.</p>
            <div class="row">
              <button onClick={() => setPending(null)}>Annuler</button>
              <button class="primary" onClick={confirmImport}>Remplacer</button>
            </div>
          </div>
        )}
        {undo && !pending && (
          <div class="row" style={{ marginTop: '8px' }}>
            <button class="small" onClick={doUndo}>Revenir aux données d’avant l’import ou l’effacement ({n(summarize(undo).sessions, 'séance')})</button>
          </div>
        )}
      </div>
      {!importOnly && <details class="card danger">
        <summary>Effacer toutes les données</summary>
        <p class="muted">Exporte avant. Seules les données juste avant l’effacement peuvent être rétablies, depuis cet écran.</p>
        {!confirmWipe && <button onClick={() => setConfirmWipe(true)}>Effacer…</button>}
        {confirmWipe && <div class="row"><button onClick={() => setConfirmWipe(false)}>Annuler</button><button class="danger" onClick={doWipe}>Oui, tout effacer</button></div>}
      </details>}
    </>
  );
}
