import { DAY_SHORT } from '../engine/dates';
import type { Profile, Weekday } from '../engine/types';
import { Check, NumberField } from './common';

function DaysPicker({ value, onChange }: { value: Weekday[]; onChange: (v: Weekday[]) => void }) {
  return (
    <div class="choices" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
      {DAY_SHORT.map((d, i) => {
        const on = value.includes(i as Weekday);
        return <button type="button" class={on ? 'on' : ''} style={{ fontSize: '.9rem' }} onClick={() => onChange(on ? value.filter((x) => x !== i) : ([...value, i].sort() as Weekday[]))}>{d}</button>;
      })}
    </div>
  );
}

export function ProfileForm({ profile: p, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => onChange({ ...p, [k]: v });
  const eq = (k: keyof Profile['equipment'], v: boolean) => onChange({ ...p, equipment: { ...p.equipment, [k]: v } });
  return (
    <div>
      <div class="card">
        <NumberField label="Âge" value={p.age} onChange={(v) => set('age', v ?? p.age)} />
        <label>Jours de kiné (sollicitent l’épaule : pas de haut du corps ces jours-là)</label>
        <DaysPicker value={p.kineDays} onChange={(v) => set('kineDays', v)} />
        <label>Sport pratiqué en club (ex. boxe, judo…)</label>
        <input type="text" value={p.sportName} onInput={(e) => set('sportName', (e.target as HTMLInputElement).value)} />
        <label>Jours de ce sport (pas de haut du corps le lendemain)</label>
        <DaysPicker value={p.clubDays} onChange={(v) => set('clubDays', v)} />
        <Check checked={!!p.clubCombat} onChange={(v) => set('clubCombat', v)}>Combat ou sparring au club (pas de séance intense la veille)</Check>
      </div>
      <div class="card">
        <h3>Matériel et espace</h3>
        <Check checked={p.equipment.bands} onChange={(v) => eq('bands', v)}>Bandes élastiques (indispensables pour doser le tirage)</Check>
        <Check checked={p.equipment.anchor} onChange={(v) => eq('anchor', v)}>Ancrage de porte pour les bandes</Check>
        <Check checked={p.equipment.step} onChange={(v) => eq('step', v)}>Marche stable d’environ 30 cm (test cardio)</Check>
        <Check checked={p.equipment.mat} onChange={(v) => eq('mat', v)}>Tapis de sol</Check>
        <Check checked={p.slipperyFloor} onChange={(v) => set('slipperyFloor', v)}>Sol glissant (parquet ciré, carrelage) : limite les changements de direction</Check>
        <Check checked={p.neighborsBelow} onChange={(v) => set('neighborsBelow', v)}>Voisins en dessous (aucun saut n’est proposé de toute façon)</Check>
        <NumberField label="Surface libre au sol (m²)" value={p.spaceM2} onChange={(v) => set('spaceM2', v ?? p.spaceM2)} />
      </div>
      <div class="card">
        <h3>Santé</h3>
        <Check checked={p.cardiacCheckDone} onChange={(v) => set('cardiacCheckDone', v)}>Bilan cardiaque fait chez le médecin (débloque les intervalles intenses)</Check>
        <label>Épaule en reprise (blessure suivie par un kiné)</label>
        <div class="choices c3">
          {([[undefined, 'Aucune'], ['epaule_gauche', 'Gauche'], ['epaule_droite', 'Droite']] as const).map(([v, l]) => (
            <button type="button" class={p.rehabShoulder === v ? 'on' : ''} onClick={() => set('rehabShoulder', v)}>{l}</button>
          ))}
        </div>
        <NumberField label="FC de repos de référence (au réveil, couché, moyenne de 3 jours). Laisse vide si tu ne la mesures pas." value={p.restingHR} onChange={(v) => set('restingHR', v)} />
        <label>Blessures et zones sensibles (note libre)</label>
        <textarea rows={3} value={p.injuriesNote} onInput={(e) => set('injuriesNote', (e.target as HTMLTextAreaElement).value)} />
      </div>
      <div class="card">
        <h3>Exercices donnés par ton kiné</h3>
        <p class="muted">Ils passent avant ceux de l’appli et sont ajoutés tels quels au début de l’échauffement.</p>
        {p.kineExercises.map((k, i) => (
          <div class="row">
            <input type="text" value={k.name} placeholder="Nom de l’exercice" onInput={(e) => set('kineExercises', p.kineExercises.map((x, j) => (j === i ? { ...x, name: (e.target as HTMLInputElement).value } : x)))} />
            <input type="number" style={{ maxWidth: '90px' }} value={k.minutes} min={0.5} step={0.5} onInput={(e) => set('kineExercises', p.kineExercises.map((x, j) => (j === i ? { ...x, minutes: Number((e.target as HTMLInputElement).value) || 1 } : x)))} />
            <button class="small" style={{ flex: 'none' }} onClick={() => set('kineExercises', p.kineExercises.filter((_, j) => j !== i))}>Retirer</button>
          </div>
        ))}
        <button class="small" onClick={() => set('kineExercises', [...p.kineExercises, { name: '', minutes: 2 }])}>Ajouter un exercice (minutes)</button>
      </div>
    </div>
  );
}
