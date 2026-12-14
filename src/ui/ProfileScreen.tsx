import { useState } from 'preact/hooks';
import { today, weeksSince } from '../engine/dates';
import { levelsFromTests, levelsOf } from '../engine/levels';
import { PARAMS } from '../engine/params';
import type { AppData, Profile, TestResults } from '../engine/types';
import { Check, type Update } from './common';
import { LevelsSummary } from './LevelsSummary';
import { Parq } from './Onboarding';
import { ProfileForm } from './ProfileForm';
import { TestsForm } from './TestsForm';

const TIERS = [
  ['1', 'Isométriques contre un mur', 'Rotation externe et rétraction à la bande légère'],
  ['2', 'Pompes contre un mur', 'Tirage horizontal, bande légère'],
  ['3', 'Pompes inclinées (table)', 'Tirage, bande moyenne'],
  ['4', 'Pompes inclinées basses (chaise)', 'Tirage unilatéral, bande moyenne à forte'],
  ['5', 'Pompes sur genoux puis complètes', 'Tirages variés'],
];

export function ProfileScreen({ data, update, onLibrary }: { data: AppData; update: Update; onLibrary: () => void }) {
  const [p, setP] = useState<Profile>(data.profile!);
  const [mode, setMode] = useState<'view' | 'tests' | 'parq'>('view');
  const [tests, setTests] = useState<TestResults>({ date: today() });
  const [saved, setSaved] = useState(false);
  const levels = levelsOf(data);
  const save = (np: Profile) => { update((d) => ({ ...d, profile: np })); setSaved(true); setTimeout(() => setSaved(false), 2000); };

  if (mode === 'parq')
    return <main><Parq initial={data.screening} onDone={(s) => { update((d) => ({ ...d, screening: s })); setMode('view'); }} /><button class="ghost" onClick={() => setMode('view')}>Annuler</button></main>;
  if (mode === 'tests')
    return (
      <main>
        <TestsForm data={data} tests={tests} onChange={setTests} />
        <button class="primary big" onClick={() => {
          const r = levelsFromTests(tests, data.profile!);
          // Gainage arrière et ischios n'ont pas de test : on garde leur niveau actuel.
          update((d) => ({ ...d, tests: [...d.tests, tests], levels: { ...r.levels, coreBack: levels.coreBack, hams: levels.hams } }));
          setMode('view');
        }}>Enregistrer et recalculer les niveaux</button>
        <button class="ghost" onClick={() => setMode('view')}>Annuler</button>
      </main>
    );

  const c = data.concussion;
  const w = weeksSince(p.cycleStart, today());
  return (
    <main>
      <h1>Profil</h1>
      <button class="big" onClick={onLibrary}>Voir tous les exercices (animations)</button>
      <div class="card">
        <h3>Palier du haut du corps{p.rehabShoulder ? ` (épaule ${p.rehabShoulder === 'epaule_droite' ? 'droite' : 'gauche'} en reprise)` : ''}</h3>
        <p class="muted">Règle de reprise : douleur strictement sous 3/10. On monte d’un palier après 2 semaines sans douleur ≥ 3, jamais plus vite. Effet : plafonne la poussée et le tirage.</p>
        <table><tbody>{TIERS.map(([n, push, pull]) => (
          <tr style={{ background: String(p.shoulderTier) === n ? 'var(--panel2)' : undefined }}>
            <td><button class={`small ${String(p.shoulderTier) === n ? 'primary' : ''}`} onClick={() => { const np = { ...p, shoulderTier: Number(n), shoulderTierChangedOn: today() }; setP(np); save(np); }}>{n}</button></td>
            <td>{push}</td><td>{pull}</td>
          </tr>
        ))}</tbody></table>
        <p class="muted">Au-dessus de la tête : exclu tant que ton kiné ne l’a pas autorisé.</p>
      </div>

      <LevelsSummary profile={p} levels={levels} onChange={(l) => update((d) => ({ ...d, levels: l }))} />

      <div class="card">
        <h3>Plan</h3>
        <div class="choices c2">
          {(['3+1', '4+1'] as const).map((m) => <button class={p.planMode === m ? 'on' : ''} onClick={() => { const np = { ...p, planMode: m }; setP(np); save(np); }}>{m === '3+1' ? '3 + 1' : '4 + 1'}</button>)}
        </div>
        {p.planMode === '4+1' && w < PARAMS.minWeekFor4plus1 && <p class="muted">Le 4 + 1 ne s’appliquera qu’à partir de la semaine {PARAMS.minWeekFor4plus1} (tu es en semaine {w}).</p>}
        <p class="muted">Début du cycle : {p.cycleStart}. Semaine actuelle : {w}.</p>
      </div>

      {c && (
        <div class="card danger">
          <h3>Coup à la tête du {c.since}</h3>
          <Check checked={c.symptomsGone} onChange={(v) => update((d) => ({ ...d, concussion: { ...c, symptomsGone: v } }))}>Plus aucun symptôme</Check>
          <Check checked={c.medicalOk} onChange={(v) => update((d) => ({ ...d, concussion: { ...c, medicalOk: v } }))}>Un médecin a validé la reprise progressive</Check>
          {c.symptomsGone && c.medicalOk && <button onClick={() => update((d) => ({ ...d, concussion: undefined }))}>Lever la restriction</button>}
        </div>
      )}

      <h2>Infos et matériel</h2>
      <ProfileForm profile={p} onChange={setP} />
      <button class="primary big" onClick={() => save(p)}>{saved ? 'Enregistré ✓' : 'Enregistrer le profil'}</button>

      <div class="card">
        <h3>Dépistage et tests</h3>
        <p class="muted">PAR-Q+ du {data.screening?.date ?? '—'}{data.screening?.anyYes ? (data.screening.medicalClearance ? ' · « oui » avec avis médical' : ' · « oui » sans avis médical') : ''}. Derniers tests : {data.tests[data.tests.length - 1]?.date ?? 'aucun'}. Re-test conseillé toutes les 6 semaines, en fin de semaine de décharge.</p>
        <div class="row">
          <button onClick={() => setMode('parq')}>Refaire le dépistage</button>
          <button disabled={!!data.screening?.anyYes && !data.screening.medicalClearance} onClick={() => setMode('tests')}>Refaire les tests</button>
        </div>
      </div>
      <p class="muted">Version 0.1 · données stockées uniquement sur cet appareil.</p>
    </main>
  );
}
