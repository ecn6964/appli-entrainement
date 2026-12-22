import { useState } from 'preact/hooks';
import { fromISO, today } from '../engine/dates';
import { clubLogsOn, isClubDay, knockQuestionNeeded, type KnockAnswer } from '../engine/club';
import { sportOf } from '../engine/decision';
import type { AppData, ClubLog } from '../engine/types';
import { Check, Choices, NumberField, uid } from './common';
import { EffortScale } from './EffortScale';

function longDate(d: string): string {
  return fromISO(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

/**
 * Saisie d'une séance de club, ou correction d'une séance déjà saisie (`editing`).
 * Date future refusée, avertissement si une séance est déjà saisie ce jour-là,
 * coup à la tête retiré seulement après la question « erreur de saisie ? » (règle de sécurité 4).
 */
export function ClubForm({ data, editing, onSave, onDelete, onEditOther, onCancel }: {
  data: AppData;
  editing?: ClubLog;
  onSave: (k: ClubLog, answer: KnockAnswer) => void;
  onDelete?: (opts: { markSkipped?: boolean } & KnockAnswer) => void;
  onEditOther: (id: string) => void;
  onCancel: () => void;
}) {
  const t = today();
  const sport = sportOf(data.profile!);
  const [k, setK] = useState<Partial<ClubLog>>(editing ?? { date: t, minutes: 90, sparring: false, headKnock: false });
  const [knockError, setKnockError] = useState(false);
  const [knockAsk, setKnockAsk] = useState(false);
  const [knockKept, setKnockKept] = useState(false);
  const [allowSecond, setAllowSecond] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteKnock, setDeleteKnock] = useState<null | 'error' | 'real'>(null);

  const future = !!k.date && k.date > t;
  const sameDay = k.date ? clubLogsOn(data, k.date).filter((x) => x.id !== editing?.id) : [];
  const duplicate = sameDay.length > 0 && !allowSecond;
  const askKnock = !!editing && knockQuestionNeeded(data, editing);
  const canSave = k.rpe != null && !!k.minutes && !!k.date && !future && !duplicate && !knockAsk;

  const toggleKnock = (v: boolean) => {
    if (!v && editing?.headKnock && askKnock && !knockError) { setKnockAsk(true); return; }
    if (v) setKnockError(false);
    setK({ ...k, headKnock: v });
  };

  const save = () => onSave({ ...(k as ClubLog), id: editing?.id ?? uid() }, { knockWasError: knockError });
  const habitual = !!editing && isClubDay(data.profile!, editing.date) && clubLogsOn(data, editing.date).length === 1;
  const deleteNeedsKnock = !!editing?.headKnock && askKnock;

  return (
    <main>
      <h1>{editing ? `Corriger la séance de ${sport}` : `Séance de ${sport}`}</h1>
      <div class="card">
        {k.date && <p style={{ fontSize: '1.3rem', marginTop: 0 }}><b>{longDate(k.date)}</b></p>}
        <label>Date</label>
        <input type="date" max={t} value={k.date} onInput={(e) => { setAllowSecond(false); setK({ ...k, date: (e.target as HTMLInputElement).value }); }} />
        {future && <p class="muted">Une séance pas encore faite ne se saisit pas : elle compterait déjà dans la charge.</p>}
        {sameDay.length > 0 && !allowSecond && (
          <div class="card">
            <p style={{ marginTop: 0 }}>Une séance de {sport} est déjà saisie ce jour-là ({sameDay[0].minutes} min, effort {sameDay[0].rpe}/10).</p>
            <div class="row">
              <button class="primary" onClick={() => onEditOther(sameDay[0].id)}>La modifier</button>
              <button onClick={() => setAllowSecond(true)}>En ajouter une deuxième</button>
            </div>
          </div>
        )}
        <NumberField label="Durée (minutes)" value={k.minutes} onChange={(v) => setK({ ...k, minutes: v })} />
        <label>Effort moyen de toute la séance</label>
        <EffortScale value={k.rpe} />
        <Choices cls="c11" values={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} value={k.rpe} onChange={(v) => setK({ ...k, rpe: v })} />
        <Check checked={!!k.sparring} onChange={(v) => setK({ ...k, sparring: v })}>Sparring</Check>
        <Check checked={!!k.headKnock} onChange={toggleKnock}>Coup à la tête</Check>
        {knockAsk && (
          <div class="card danger">
            <p style={{ marginTop: 0 }}><b>As-tu reçu un coup à la tête ce jour-là ?</b></p>
            <div class="row">
              <button onClick={() => { setKnockAsk(false); setKnockError(true); setKnockKept(false); setK({ ...k, headKnock: false }); }}>Non, c’était une erreur de saisie</button>
              <button onClick={() => { setKnockAsk(false); setKnockKept(true); }}>Oui</button>
            </div>
          </div>
        )}
        {knockKept && k.headKnock && (
          <p class="muted">Le coup à la tête reste noté et la restriction reste active. Tu la lèveras dans Profil quand tu n’auras plus de symptômes et qu’un médecin aura validé la reprise.</p>
        )}
        {k.headKnock && !editing?.headKnock && (
          <div class="card danger">
            Pas d’intensité haute ni de travail au sol tant que les symptômes persistent (maux de tête, vertiges, nausées, troubles de la vue, de la concentration ou du sommeil). Reprise progressive validée par un médecin. En cas d’aggravation, de vomissements ou de somnolence : appelle le 15.
          </div>
        )}
      </div>
      <button class="primary big" disabled={!canSave} onClick={save}>{editing ? 'Enregistrer les modifications' : 'Enregistrer'}</button>
      <p><button class="ghost" onClick={onCancel}>Annuler</button></p>

      {editing && onDelete && !confirmDelete && (
        <p><button class="ghost small" onClick={() => setConfirmDelete(true)}>Supprimer cette séance</button></p>
      )}
      {editing && onDelete && confirmDelete && (
        <div class="card">
          <p style={{ marginTop: 0 }}>Supprimer la séance de {sport} du {longDate(editing.date)} ? Sa charge sera retirée de la semaine.</p>
          {deleteNeedsKnock && deleteKnock === null ? (
            <>
              <p><b>Cette séance a déclenché la restriction « coup à la tête ». As-tu reçu un coup à la tête ce jour-là ?</b></p>
              <div class="row">
                <button onClick={() => setDeleteKnock('error')}>Non, erreur de saisie</button>
                <button onClick={() => setDeleteKnock('real')}>Oui</button>
              </div>
            </>
          ) : (
            <>
              {deleteKnock === 'real' && <p class="muted">La restriction « coup à la tête » reste active : lève-la dans Profil quand tu n’as plus de symptômes et qu’un médecin a validé la reprise.</p>}
              <div class="row" style={{ flexWrap: 'wrap' }}>
                <button onClick={() => { setConfirmDelete(false); setDeleteKnock(null); }}>Annuler</button>
                <button class="danger" onClick={() => onDelete({ knockWasError: deleteKnock === 'error' })}>Supprimer</button>
                {habitual && <button class="danger" onClick={() => onDelete({ markSkipped: true, knockWasError: deleteKnock === 'error' })}>Supprimer et noter : pas de {sport} ce jour-là</button>}
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}
