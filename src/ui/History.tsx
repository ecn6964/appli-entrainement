import { DAY_LABELS } from '../engine/generate';
import { fromISO } from '../engine/dates';
import type { AppData } from '../engine/types';
import { sportOf } from '../engine/decision';
import { Backup } from './Backup';
import type { Update } from './common';

type Entry = { date: string; text: string; cls: string; clubId?: string };

export function History({ data, update, replaceAll, onEditClub }: { data: AppData; update: Update; replaceAll: (d: AppData) => void; onEditClub: (id: string) => void }) {
  const entries: Entry[] = [
    ...data.sessions.map((s) => ({ date: s.date, cls: 'home', text: `${DAY_LABELS[s.dayType]} · ${s.actualMinutes} min · effort ${s.rpe}/10${s.pain ? ` · douleur ${s.pain}/10` : ''}${s.stoppedBySignal ? ` · arrêt : ${s.stoppedBySignal}` : ''}${s.note ? ` · « ${s.note} »` : ''}` })),
    ...data.club.map((k) => ({ date: k.date, cls: 'club', clubId: k.id, text: `${sportOf(data.profile!)} · ${k.minutes} min · effort ${k.rpe}/10${k.sparring ? ' · sparring' : ''}${k.headKnock ? ' · coup à la tête' : ''}${k.editedOn ? ` · corrigée le ${fromISO(k.editedOn).toLocaleDateString('fr-FR')}` : ''}` })),
    ...(data.clubSkips ?? []).map((x) => ({ date: x.date, cls: 'rest', text: `Pas de ${sportOf(data.profile!)} · rien à rattraper` })),
    ...(data.kineMoves ?? []).map((m) => ({ date: m.date, cls: 'rest', text: m.to ? `Kiné déplacée au ${fromISO(m.to).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}${m.swap ? ' · séances maison échangées' : ''}` : 'Pas de kiné cette semaine-là' })),
    ...data.rests.map((r) => ({ date: r.date, cls: 'rest', text: `Repos ✓ · ${r.reason}` })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <main>
      <h1>Historique</h1>
      <Backup data={data} update={update} replaceAll={replaceAll} />
      <h3>Séances</h3>
      {entries.length === 0 && <p class="muted">Rien pour l’instant.</p>}
      <table>
        <tbody>{entries.map((e) => <tr><td style={{ whiteSpace: 'nowrap' }}>{e.date}</td><td><span class={`pill ${e.cls}`} style={{ display: 'inline' }}>{e.text}</span>{e.clubId && <> <button class="small" onClick={() => onEditClub(e.clubId!)}>Modifier</button></>}</td></tr>)}</tbody>
      </table>
    </main>
  );
}
