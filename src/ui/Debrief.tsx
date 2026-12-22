import { useState } from 'preact/hooks';
import type { Zone } from '../engine/types';
import { Choices, ZonePicker } from './common';
import { EffortScale, StrengthHint } from './EffortScale';

export interface DebriefResult { rpe: number; pain: number; painZone?: Zone; note?: string }

export function Debrief({ minutes, strength, changesFor, onDone }: { minutes: number; strength: boolean; changesFor: (r: DebriefResult) => string[]; onDone: (r: DebriefResult) => void }) {
  const [rpe, setRpe] = useState<number | undefined>();
  const [pain, setPain] = useState<number>(0);
  const [zone, setZone] = useState<Zone | undefined>();
  const [note, setNote] = useState('');
  const changes = rpe == null ? [] : changesFor({ rpe, pain, painZone: pain > 0 ? zone : undefined });
  return (
    <main>
      <h1>Bilan</h1>
      <p class="muted">{minutes} min. Bravo pour la régularité, pas pour la souffrance.</p>
      <div class="card">
        <b>Effort perçu de la séance</b>
        <p class="muted">Note l’effort moyen de toute la séance, pas la série la plus dure.</p>
        <EffortScale value={rpe} />
        <Choices cls="c11" values={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} value={rpe} onChange={setRpe} />
        {strength && <StrengthHint />}
      </div>
      <div class="card">
        <b>Douleur maintenant (0 à 10)</b>
        <Choices cls="c11" values={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} value={pain} onChange={setPain} />
        {pain > 0 && <><label>Où ?</label><ZonePicker value={zone} onChange={setZone} /></>}
        {pain > 5 && <p class="muted">Douleur élevée : si elle est vive, articulaire, irradiante ou dure plus de 72 h, consulte un médecin ou ton kiné.</p>}
      </div>
      {changes.length > 0 && <div class="card"><b>Ajustements pour les prochaines séances</b><ul class="reasons">{changes.map((c) => <li>{c}</li>)}</ul></div>}
      <div class="card">
        <label>Note (facultatif)</label>
        <input type="text" value={note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
      </div>
      <button class="primary big" disabled={rpe == null || (pain > 0 && !zone)} onClick={() => onDone({ rpe: rpe!, pain, painZone: pain > 0 ? zone : undefined, note: note || undefined })}>Enregistrer</button>
    </main>
  );
}
