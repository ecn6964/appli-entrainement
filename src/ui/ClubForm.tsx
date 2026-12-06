import { useState } from 'preact/hooks';
import { today } from '../engine/dates';
import type { ClubLog } from '../engine/types';
import { Check, Choices, NumberField, uid } from './common';

export function ClubForm({ onDone, onCancel }: { onDone: (k: ClubLog) => void; onCancel: () => void }) {
  const [k, setK] = useState<Partial<ClubLog>>({ date: today(), minutes: 90, sparring: false, headKnock: false });
  return (
    <main>
      <h1>Séance de __SPORT__</h1>
      <div class="card">
        <label>Date</label>
        <input type="date" value={k.date} onInput={(e) => setK({ ...k, date: (e.target as HTMLInputElement).value })} />
        <NumberField label="Durée (minutes)" value={k.minutes} onChange={(v) => setK({ ...k, minutes: v })} />
        <label>Effort perçu (0 repos · 10 maximal)</label>
        <Choices cls="c11" values={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} value={k.rpe} onChange={(v) => setK({ ...k, rpe: v })} />
        <Check checked={!!k.sparring} onChange={(v) => setK({ ...k, sparring: v })}>Sparring</Check>
        <Check checked={!!k.headKnock} onChange={(v) => setK({ ...k, headKnock: v })}>Coup à la tête</Check>
        {k.headKnock && (
          <div class="card danger">
            Pas d’intensité haute ni de travail au sol tant que les symptômes persistent (maux de tête, vertiges, nausées, troubles de la vue, de la concentration ou du sommeil). Reprise progressive validée par un médecin. En cas d’aggravation, de vomissements ou de somnolence : appelle le 15.
          </div>
        )}
      </div>
      <button class="primary big" disabled={k.rpe == null || !k.minutes || !k.date} onClick={() => onDone({ ...(k as ClubLog), id: uid() })}>Enregistrer</button>
      <p><button class="ghost" onClick={onCancel}>Annuler</button></p>
    </main>
  );
}
