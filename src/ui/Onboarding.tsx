import { useState } from 'preact/hooks';
import { mondayOf, today } from '../engine/dates';
import { levelsFromTests } from '../engine/levels';
import { PARAMS } from '../engine/params';
import type { AppData, Levels, Profile, Screening, TestResults, Weekday } from '../engine/types';
import { Check, Update } from './common';
import { sportOf } from '../engine/decision';
import { ProfileForm } from './ProfileForm';
import { TestsForm } from './TestsForm';
import { LevelsSummary } from './LevelsSummary';
import { Backup } from './Backup';

// PAR-Q+ 2024, 7 questions générales (paraphrase française ; version officielle : eparmedx.com).
export const PARQ = [
  'Un médecin t’a-t-il déjà dit que tu avais un problème cardiaque ou une hypertension artérielle ?',
  'Ressens-tu une douleur dans la poitrine au repos, dans la vie quotidienne ou pendant une activité physique ?',
  'As-tu perdu l’équilibre à cause d’un étourdissement, ou perdu connaissance, au cours des 12 derniers mois ? (Réponds non si l’étourdissement venait d’un essoufflement pendant un effort intense.)',
  'As-tu reçu un diagnostic d’une autre maladie chronique (autre que cardiaque ou hypertension) ?',
  'Prends-tu actuellement des médicaments prescrits pour une maladie chronique ?',
  'As-tu actuellement, ou as-tu eu dans les 12 derniers mois, un problème d’os, d’articulation, de muscle, de tendon ou de ligament qui pourrait s’aggraver avec plus d’activité ? (Réponds non si ce problème ne limite plus ta capacité à être actif.)',
  'Un médecin t’a-t-il dit de ne faire de l’activité physique que sous surveillance médicale ?',
];

export function defaultProfile(): Profile {
  return {
    createdAt: today(), age: 50, kineDays: [] as Weekday[], clubDays: [] as Weekday[], sportName: '',
    equipment: { bands: true, anchor: true, step: false, mat: true },
    neighborsBelow: false, slipperyFloor: false, spaceM2: 9, planMode: '3+1',
    shoulderTier: PARAMS.shoulder.startTier, overheadAllowed: false, cardiacCheckDone: false,
    kineExercises: [], injuriesNote: '',
  };
}

export function Parq({ initial, onDone }: { initial?: Screening; onDone: (s: Screening) => void }) {
  const [answers, setAnswers] = useState<(boolean | undefined)[]>(initial?.answers ?? PARQ.map(() => undefined));
  const [clearance, setClearance] = useState(initial?.medicalClearance ?? false);
  const anyYes = answers.some((a) => a === true);
  const complete = answers.every((a) => a !== undefined);
  return (
    <div>
      <h1>Dépistage avant l’effort</h1>
      <p class="muted">Questionnaire PAR-Q+ (7 questions générales). Il ne remplace pas un avis médical.</p>
      {PARQ.map((q, i) => (
        <div class="card">
          <p>{i + 1}. {q}</p>
          <div class="choices c2">
            {[true, false].map((v) => (
              <button type="button" class={answers[i] === v ? 'on' : ''} onClick={() => setAnswers(answers.map((a, j) => (j === i ? v : a)))}>{v ? 'Oui' : 'Non'}</button>
            ))}
          </div>
        </div>
      ))}
      {anyYes && (
        <div class="card warn">
          <p><b>Au moins une réponse « oui ».</b> Avant les tests d’effort et les intervalles intenses, il faut l’avis d’un médecin (ou de ton kiné pour un problème articulaire déjà suivi).</p>
          <p class="muted">Sans cet avis, l’appli démarre à des niveaux prudents, en intensité modérée, sans tests.</p>
          <Check checked={clearance} onChange={setClearance}>J’ai cet avis : la reprise et les tests sont autorisés.</Check>
        </div>
      )}
      <button class="primary big" disabled={!complete} onClick={() => onDone({ date: today(), answers: answers as boolean[], anyYes, medicalClearance: anyYes ? clearance : false })}>Continuer</button>
    </div>
  );
}

export function Onboarding({ data, update, replaceAll }: { data: AppData; update: Update; replaceAll: (d: AppData) => void }) {
  const [step, setStep] = useState<'welcome' | 'parq' | 'profile' | 'tests' | 'plan'>('welcome');
  const [profile, setProfile] = useState<Profile>(data.profile ?? defaultProfile());
  const [screening, setScreening] = useState<Screening | undefined>(data.screening);
  const [tests, setTests] = useState<TestResults>({ date: today() });
  const [levels, setLevels] = useState<Levels | null>(null);
  const testsAllowed = !screening?.anyYes || screening.medicalClearance;

  if (step === 'welcome')
    return (
      <main>
        <h1>Bienvenue</h1>
        <p>Cette appli te prépare chaque jour une séance de 30 à 40 min, adaptée à ta forme, à ton sport en club et à tes blessures.</p>
        <div class="card">
          <p><b>La sécurité passe avant la progression.</b> L’appli ne fait aucun diagnostic. Douleur vive, articulaire, irradiante, nocturne ou qui dure plus de 72 h : arrêt et avis d’un médecin ou de ton kiné.</p>
          <p class="muted">Tes données restent sur cet appareil. Rien n’est envoyé.</p>
        </div>
        <p>Première utilisation : environ 25 min (dépistage, profil, tests guidés).</p>
        <button class="primary big" onClick={() => setStep('parq')}>Commencer</button>
        <Backup data={data} update={update} replaceAll={replaceAll} importOnly />
      </main>
    );
  if (step === 'parq')
    return <main><Parq initial={screening} onDone={(s) => { setScreening(s); setStep('profile'); }} /></main>;
  if (step === 'profile')
    return (
      <main>
        <h1>Ton profil</h1>
        <ProfileForm profile={profile} onChange={setProfile} />
        <button class="primary big" onClick={() => {
          if (testsAllowed) setStep('tests');
          else { setLevels({ ...(PARAMS.defaultLevels as Levels) }); setStep('plan'); }
        }}>Continuer</button>
      </main>
    );
  if (step === 'tests')
    return (
      <main>
        <TestsForm data={{ ...data, profile }} tests={tests} onChange={setTests} />
        <button class="primary big" onClick={() => { setLevels(levelsFromTests(tests, profile).levels); setStep('plan'); }}>Voir mon plan</button>
      </main>
    );
  const res = testsAllowed ? levelsFromTests(tests, profile) : { levels: levels!, notes: ['Niveaux prudents par défaut : tests reportés en attendant l’avis médical.'], flags: [] };
  return (
    <main>
      <h1>Ton plan de départ</h1>
      <LevelsSummary profile={profile} levels={levels ?? res.levels} onChange={setLevels} />
      {res.flags.length > 0 && <div class="card warn"><b>À signaler à ton kiné</b><ul class="reasons">{res.flags.map((f) => <li>{f}</li>)}</ul></div>}
      {res.notes.length > 0 && <div class="card"><ul class="reasons">{res.notes.map((f) => <li>{f}</li>)}</ul></div>}
      <div class="card">
        <h3>Semaines 1 à 4 : 3 séances + 1 récupération active</h3>
        <p>Lundi bas du corps, mardi haut du corps, jeudi récupération active, samedi séance complète. Dimanche repos complet. Les jours de kiné et de {sportOf(profile)} ne reçoivent pas de séance maison en plus.</p>
        <p class="muted">Pourquoi pas 4 + 1 tout de suite : la récupération est plus lente avec l’âge, et 4 + 1 avec le sport en club fait 6 jours actifs sur 7. Passage à 4 + 1 possible en semaine 5 si la forme reste au vert.</p>
        <p class="muted">Semaines 1-2 : introduction (3 répétitions en réserve). Semaine 4 : décharge. Haut du corps : palier {profile.shoulderTier}, jamais le jour du kiné ni le lendemain de {sportOf(profile)}.</p>
      </div>
      <button class="primary big" onClick={() => update((d) => ({
        ...d, profile: { ...profile, cycleStart: mondayOf(today()) }, screening,
        tests: testsAllowed ? [...d.tests, tests] : d.tests, levels: levels ?? res.levels,
      }))}>Valider et commencer</button>
    </main>
  );
}
