import { useState } from 'preact/hooks';
import { today } from '../engine/dates';
import { DAY_LABELS } from '../engine/generate';
import type { AppData } from '../engine/types';
import { sportOf } from '../engine/decision';
import { exportJSON, importJSON } from '../store/db';
import type { Update } from './common';

type Entry = { date: string; text: string; cls: string };

export function History({ data, update, replaceAll }: { data: AppData; update: Update; replaceAll: (d: AppData) => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmImport, setConfirmImport] = useState<AppData | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(0);

  const entries: Entry[] = [
    ...data.sessions.map((s) => ({ date: s.date, cls: 'home', text: `${DAY_LABELS[s.dayType]} · ${s.actualMinutes} min · effort ${s.rpe}/10${s.pain ? ` · douleur ${s.pain}/10` : ''}${s.stoppedBySignal ? ` · arrêt : ${s.stoppedBySignal}` : ''}${s.note ? ` · « ${s.note} »` : ''}` })),
    ...data.club.map((k) => ({ date: k.date, cls: 'club', text: `${sportOf(data.profile!)} · ${k.minutes} min · effort ${k.rpe}/10${k.sparring ? ' · sparring' : ''}${k.headKnock ? ' · coup à la tête' : ''}` })),
    ...data.rests.map((r) => ({ date: r.date, cls: 'rest', text: `Repos ✓ · ${r.reason}` })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  const doExport = async () => {
    const json = exportJSON({ ...data, lastExport: today() });
    const name = `entrainement-${today()}.json`;
    const file = new File([json], name, { type: 'application/json' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) await nav.share({ files: [file], title: name });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      update((d) => ({ ...d, lastExport: today() }));
      setMsg('Export prêt. Range le fichier dans Fichiers ou iCloud Drive.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg('Export impossible : ' + (e as Error).message);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try { setConfirmImport(importJSON(await f.text())); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <main>
      <h1>Historique</h1>
      <div class="card">
        <h3>Sauvegarde</h3>
        <p class="muted">Tes données sont seulement sur cet appareil. Exporte-les toutes les 2 semaines.{data.lastExport ? ` Dernier export : ${data.lastExport}.` : ' Jamais exporté.'}</p>
        <div class="row">
          <button class="primary" onClick={doExport}>Exporter (JSON)</button>
          <label class="btn" style={{ textAlign: 'center', margin: 0, color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Importer
            <input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(e) => onFile((e.target as HTMLInputElement).files?.[0])} />
          </label>
        </div>
        {msg && <p>{msg}</p>}
        {confirmImport && (
          <div class="card warn">
            <p>Remplacer toutes les données actuelles par celles du fichier ({confirmImport.sessions.length} séances, {confirmImport.club.length} séances de club) ?</p>
            <div class="row">
              <button onClick={() => setConfirmImport(null)}>Annuler</button>
              <button class="primary" onClick={() => { replaceAll(confirmImport); setConfirmImport(null); setMsg('Import terminé.'); }}>Remplacer</button>
            </div>
          </div>
        )}
      </div>
      {entries.length === 0 && <p class="muted">Rien pour l’instant.</p>}
      <table>
        <tbody>{entries.map((e) => <tr><td style={{ whiteSpace: 'nowrap' }}>{e.date}</td><td><span class={`pill ${e.cls}`} style={{ display: 'inline' }}>{e.text}</span></td></tr>)}</tbody>
      </table>
      <div class="card danger" style={{ marginTop: '32px' }}>
        <h3>Effacer toutes les données</h3>
        <p class="muted">Irréversible. Exporte avant.</p>
        {confirmWipe === 0 && <button onClick={() => setConfirmWipe(1)}>Effacer…</button>}
        {confirmWipe === 1 && <div class="row"><button onClick={() => setConfirmWipe(0)}>Annuler</button><button class="danger" onClick={() => { replaceAll({ schemaVersion: 1, tests: [], readiness: [], sessions: [], club: [], pains: [], rests: [] }); setConfirmWipe(0); }}>Oui, tout effacer</button></div>}
      </div>
    </main>
  );
}
