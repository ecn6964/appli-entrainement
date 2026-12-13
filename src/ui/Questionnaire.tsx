import { useState } from 'preact/hooks';
import { today } from '../engine/dates';
import type { AppData, Illness, Readiness, Zone } from '../engine/types';
import { Check, Choices, NumberField, ZonePicker } from './common';
import { plannedDay } from '../engine/generate';
import { ZONE_LABELS } from '../engine/decision';
import { shoulderCheckNeeded, zonesToCheck } from '../engine/nextday';

const ITEMS: { key: 'sleep' | 'fatigue' | 'soreness' | 'stress' | 'pain'; label: string; hint: string }[] = [
  { key: 'sleep', label: 'Sommeil', hint: '1 excellent · 5 très mauvais' },
  { key: 'fatigue', label: 'Fatigue', hint: '1 en pleine forme · 5 épuisé' },
  { key: 'soreness', label: 'Courbatures', hint: '1 aucune · 5 très fortes' },
  { key: 'stress', label: 'Stress', hint: '1 détendu · 5 très stressé' },
  { key: 'pain', label: 'Douleur', hint: '1 aucune · 5 forte' },
];

export function Questionnaire({ data, onDone, onCancel }: { data: AppData; onDone: (r: Readiness) => void; onCancel: () => void }) {
  const [v, setV] = useState<Partial<Readiness>>({ illness: 'none' });
  const askShoulder = shoulderCheckNeeded(data, today());
  // Règle 6, 2e partie : chaque douleur notée hier est revérifiée ce matin
  const checkZones = data.profile ? zonesToCheck(data, today()) : [];
  const zb = v.zonesBackToBaseline ?? {};
  const setZone = (z: Zone, ok: boolean) => setV({ ...v, zonesBackToBaseline: { ...zb, [z]: ok } });
  // Épaule en reprise : douleur du matin sur l'échelle du kiné (0-10), les jours prévus avec haut du corps
  const rehab = data.profile?.rehabShoulder;
  const plannedType = data.profile ? plannedDay(data, today()).type : 'none';
  const askShoulderPain = !!rehab && (plannedType === 'upper' || plannedType === 'full');
  const complete = ITEMS.every((i) => v[i.key] != null) && (!askShoulder || v.shoulderBackToBaseline != null) && (!askShoulderPain || v.shoulderPain != null) && checkZones.every((z) => zb[z] != null) && (!(v.pain! >= 3) || v.painZone);
  const taps = 5 + (askShoulderPain ? 1 : 0) + (askShoulder ? 1 : 0) + checkZones.length;
  return (
    <main>
      <h1>Comment tu te sens ?</h1>
      <p class="muted">Juste avant la séance. {taps} taps{taps <= 6 ? ', moins de 20 s' : ''}.</p>
      {ITEMS.map((i) => (
        <div class="card" style={{ padding: '12px' }}>
          <div class="spread"><b>{i.label}</b><small>{i.hint}</small></div>
          <Choices values={[1, 2, 3, 4, 5]} value={v[i.key] as number | undefined} onChange={(n) => setV({ ...v, [i.key]: n })} />
          {i.key === 'pain' && (v.pain ?? 0) >= 3 && (
            <div><label>Où ?</label><ZonePicker value={v.painZone} onChange={(z: Zone) => setV({ ...v, painZone: z })} /></div>
          )}
        </div>
      ))}
      {askShoulder && (
        <div class="card">
          <b>Tes épaules ce matin, après la séance haut du corps d’hier</b>
          <div class="choices c2" style={{ marginTop: '8px' }}>
            <button class={v.shoulderBackToBaseline === true ? 'on' : ''} onClick={() => setV({ ...v, shoulderBackToBaseline: true })}>Comme d’habitude</button>
            <button class={v.shoulderBackToBaseline === false ? 'on' : ''} onClick={() => setV({ ...v, shoulderBackToBaseline: false })}>Plus douloureuse</button>
          </div>
        </div>
      )}
      {checkZones.map((z) => (
        <div class="card">
          <b>{cap(ZONE_LABELS[z])} ce matin, après la douleur notée hier</b>
          <div class="choices c2" style={{ marginTop: '8px' }}>
            <button class={zb[z] === true ? 'on' : ''} onClick={() => setZone(z, true)}>Comme avant la séance</button>
            <button class={zb[z] === false ? 'on' : ''} onClick={() => setZone(z, false)}>Plus de douleur</button>
          </div>
          {zb[z] === false && <p class="muted" style={{ marginBottom: 0 }}>La zone sera ménagée aujourd’hui et l’exercice en cause redescendra d’une variante.</p>}
        </div>
      ))}
      {askShoulderPain && (
        <div class="card" style={{ padding: '12px' }}>
          <div class="spread"><b>Ton {ZONE_LABELS[rehab!]} ce matin</b><small>0 aucune · 10 maximale</small></div>
          <Choices cls="c11" values={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} value={v.shoulderPain} onChange={(n) => setV({ ...v, shoulderPain: n })} />
          {(v.shoulderPain ?? 0) >= 3 && <p class="muted" style={{ marginBottom: 0 }}>3 ou plus : pas de haut du corps aujourd’hui (seuil de ton kiné).</p>}
        </div>
      )}
      <div class="card" style={{ padding: '12px' }}>
        <b>Malade ?</b>
        <div class="choices c3" style={{ marginTop: '8px' }}>
          {([['none', 'Non'], ['aboveNeck', 'Rhume, nez, gorge'], ['belowNeck', 'Fièvre, poitrine, courbatures']] as [Illness, string][]).map(([k, l]) => (
            <button class={v.illness === k ? 'on' : ''} style={{ fontSize: '.95rem' }} onClick={() => setV({ ...v, illness: k })}>{l}</button>
          ))}
        </div>
        <Check checked={!!v.noMotivation} onChange={(b) => setV({ ...v, noMotivation: b })}>Aucune envie de m’entraîner aujourd’hui</Check>
        {data.profile?.restingHR != null && (
          <NumberField label="FC de repos ce matin (au réveil, couché). Facultatif." value={v.restingHR} onChange={(n) => setV({ ...v, restingHR: n })} />
        )}
      </div>
      <button class="primary big" disabled={!complete} onClick={() => {
        const d = new Date();
        onDone({ ...(v as Readiness), date: today(), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` });
      }}>Voir ma séance</button>
      <p><button class="ghost" onClick={onCancel}>Annuler</button></p>
    </main>
  );
}

function cap(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}
