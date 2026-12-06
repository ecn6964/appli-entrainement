import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays, today } from '../engine/dates';
import type { AppData, TestResults } from '../engine/types';
import { sportOf } from '../engine/decision';
import { beep, NumberField, unlockAudio } from './common';

/** Minuteur simple : décompte (seconds) ou chronomètre (seconds absent). Métronome optionnel (bpm). */
function Timer({ seconds, bpm, label }: { seconds?: number; bpm?: number; label: string }) {
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const lastBeat = useRef(0);
  useEffect(() => {
    if (start == null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (bpm) {
        const beat = Math.floor((t - start) / (60000 / bpm));
        if (beat > lastBeat.current) { lastBeat.current = beat; beep(beat % 4 === 0 ? 1000 : 700, 60, 0.2); }
      }
    }, 50);
    return () => clearInterval(id);
  }, [start, bpm]);
  const elapsed = start == null ? 0 : (now - start) / 1000;
  const done = seconds != null && elapsed >= seconds;
  useEffect(() => { if (done && start != null) { beep(1200, 400); setStart(null); } }, [done]);
  const shown = seconds != null ? Math.max(0, Math.ceil(seconds - elapsed)) : Math.floor(elapsed);
  return (
    <div class="spread" style={{ margin: '8px 0' }}>
      <span style={{ fontSize: '2.2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{shown} s</span>
      {start == null
        ? <button class="primary" onClick={() => { unlockAudio(); lastBeat.current = 0; setStart(Date.now()); setNow(Date.now()); }}>{label}</button>
        : <button onClick={() => setStart(null)}>Arrêter</button>}
    </div>
  );
}

export function TestsForm({ data, tests: t, onChange }: { data: AppData; tests: TestResults; onChange: (t: TestResults) => void }) {
  const set = <K extends keyof TestResults>(k: K, v: TestResults[K]) => onChange({ ...t, [k]: v });
  const mob = (k: string, v: unknown) => onChange({ ...t, mobility: { ...t.mobility, [k]: v } });
  const clubYesterday = data.club.some((k) => k.date === addDays(today(), -1) && (k.rpe >= 7 || k.sparring));
  const p = data.profile!;
  return (
    <div>
      <h1>Tests d’entrée</h1>
      {clubYesterday && <div class="card warn">{sportOf(p)} intense hier : fais plutôt les tests un autre jour.</div>}
      <div class="card">
        <p><b>Avant de commencer :</b> 8 min d’échauffement (marche, cercles de hanches, dos rond-dos creux, ponts). En chaussures.</p>
        <p class="muted">Chaque test est facultatif : un test non fait garde un niveau prudent. Douleur pendant un test : arrête-le et note-la en bas.</p>
      </div>

      <div class="card">
        <h3>1. Pompes lentes (pas de test au maximum)</h3>
        <p>Pompes complètes sur poings ou poignées, 3 s en descente. Arrête quand il te reste <b>3 répétitions en réserve</b> ou dès que l’épaule atteint <b>2/10</b>, selon ce qui arrive en premier.</p>
        <NumberField label="Nombre de pompes" value={t.pushupsRIR3} onChange={(v) => set('pushupsRIR3', v)} />
      </div>
      <div class="card">
        <h3>2. Squat en 60 s</h3>
        <p>Répétitions contrôlées, tempo régulier, talons au sol.</p>
        <Timer seconds={60} label="Lancer 60 s" />
        <NumberField label="Répétitions" value={t.squat60s} onChange={(v) => set('squat60s', v)} />
      </div>
      <div class="card">
        <h3>3. Pont fessier sur une jambe</h3>
        <p>Maximum par côté, bassin horizontal.</p>
        <div class="row">
          <NumberField label="Gauche" value={t.bridgeLeft} onChange={(v) => set('bridgeLeft', v)} />
          <NumberField label="Droite" value={t.bridgeRight} onChange={(v) => set('bridgeRight', v)} />
        </div>
      </div>
      <div class="card">
        <h3>4. Gainage ventral sur les avant-bras</h3>
        <p>Arrêt au premier creux du bas du dos.</p>
        <Timer label="Chrono" />
        <NumberField label="Secondes tenues" value={t.plankSec} onChange={(v) => set('plankSec', v)} />
      </div>
      {p.equipment.bands && (
        <div class="card">
          <h3>5. Tirage à la bande moyenne</h3>
          <p>Répétitions en gardant 2 en réserve. Épaule sous 3/10.</p>
          <NumberField label="Répétitions" value={t.bandRowRIR2} onChange={(v) => set('bandRowRIR2', v)} />
        </div>
      )}
      <div class="card">
        <h3>6. Équilibre sur une jambe (max 30 s)</h3>
        <p>Près d’un appui. Yeux ouverts, puis yeux fermés.</p>
        <Timer seconds={30} label="Lancer 30 s" />
        <div class="row">
          <NumberField label="Gauche, yeux ouverts" value={t.balanceOpenLeft} onChange={(v) => set('balanceOpenLeft', v)} />
          <NumberField label="Droite, yeux ouverts" value={t.balanceOpenRight} onChange={(v) => set('balanceOpenRight', v)} />
        </div>
        <div class="row">
          <NumberField label="Gauche, yeux fermés" value={t.balanceClosedLeft} onChange={(v) => set('balanceClosedLeft', v)} />
          <NumberField label="Droite, yeux fermés" value={t.balanceClosedRight} onChange={(v) => set('balanceClosedRight', v)} />
        </div>
      </div>
      <div class="card">
        <h3>7. Agilité : carré de 1 m</h3>
        <p>4 repères au sol en carré de 1 m. Touche les coins dans l’ordre 1-2-3-4, en revenant au centre. Compte les touches propres en 20 s. Test maison, pour suivre tes propres progrès.</p>
        <Timer seconds={20} label="Lancer 20 s" />
        <NumberField label="Touches propres" value={t.squareTouches} onChange={(v) => set('squareTouches', v)} />
      </div>
      {p.equipment.step ? (
        <div class="card">
          <h3>8. Test de marche 3 min (step)</h3>
          <p>Marche de 30 cm, 24 montées par minute (suis le bip : un pied par bip). Puis assieds-toi et compte ton pouls pendant 1 min (ou 15 s × 4).</p>
          <Timer seconds={180} bpm={96} label="Lancer 3 min" />
          <NumberField label="FC pendant la minute qui suit" value={t.stepHR1min} onChange={(v) => set('stepHR1min', v)} />
        </div>
      ) : <div class="card"><h3>8. Test cardio</h3><p class="muted">Pas de marche de 30 cm : test reporté, cardio démarré au niveau 1.</p></div>}
      <div class="card">
        <h3>9. Mobilité</h3>
        <label>Flexion avant jambes tendues (ex. doigts au sol, aux chevilles, aux genoux)</label>
        <input type="text" value={t.mobility?.forwardFold ?? ''} onInput={(e) => mob('forwardFold', (e.target as HTMLInputElement).value)} />
        <label>Squat profond talons au sol (oui, non, avec appui)</label>
        <input type="text" value={t.mobility?.deepSquat ?? ''} onInput={(e) => mob('deepSquat', (e.target as HTMLInputElement).value)} />
        <label>Mains derrière le dos (écart entre les mains, côté gauche puis droit en haut). Sans forcer une épaule en reprise.</label>
        <input type="text" value={t.mobility?.handsBehind ?? ''} onInput={(e) => mob('handsBehind', (e.target as HTMLInputElement).value)} />
        <div class="row">
          <NumberField label="Cheville genou-mur, gauche (cm)" value={t.mobility?.kneeWallLeft} onChange={(v) => mob('kneeWallLeft', v)} />
          <NumberField label="Droite (cm)" value={t.mobility?.kneeWallRight} onChange={(v) => mob('kneeWallRight', v)} />
        </div>
      </div>
      <div class="card">
        <label>Douleur pendant un test (lequel, où, combien sur 10)</label>
        <input type="text" value={t.painDuringTest ?? ''} onInput={(e) => set('painDuringTest', (e.target as HTMLInputElement).value || undefined)} />
      </div>
    </div>
  );
}
