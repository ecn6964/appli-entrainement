import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { easierVariant } from '../engine/generate';
import { painAction } from '../engine/pain';
import { replaceExercise, toSteps, type Step } from '../engine/steps';
import type { AppData, DailyDecision, Exercise, GeneratedSession, PainEvent, Zone } from '../engine/types';
import { today } from '../engine/dates';
import { beep, Choices, STOP_SIGNALS, uid, ZonePicker } from './common';

export interface PlayerResult {
  actualMinutes: number;
  tooHard: Record<string, number>;
  painEvents: PainEvent[];
  painStops: { exercise: Exercise; intensity: number }[];
  tierDown: boolean;
  completed: boolean;
  stoppedBySignal?: string;
}

const ARROWS = ['↑', '↓', '←', '→', '↖', '↗'];

function useWakeLock(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const req = async () => {
      try { lock = (await nav.wakeLock?.request('screen')) ?? null; setOk(!!lock); } catch { setOk(false); }
    };
    req();
    const onVis = () => { if (document.visibilityState === 'visible') req(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); lock?.release().catch(() => {}); };
  }, []);
  return ok;
}

export function Player({ session, data, decision, onFinish }: {
  session: GeneratedSession; data: AppData; decision: DailyDecision; onFinish: (r: PlayerResult) => void;
}) {
  const initial = useMemo(() => toSteps(session), [session]);
  const [steps, setSteps] = useState<Step[]>(initial);
  const [i, setI] = useState(0);
  const [stepStart, setStepStart] = useState(Date.now());
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [modal, setModal] = useState<null | 'pain' | 'signal' | 'quit'>(null);
  const [pain, setPain] = useState<{ zone?: Zone; level?: number }>({});
  const [toast, setToast] = useState<string | null>(null);
  const [arrow, setArrow] = useState(0);
  const sessionStart = useRef(Date.now());
  const tooHard = useRef<Record<string, number>>({});
  const painEvents = useRef<PainEvent[]>([]);
  const painStops = useRef<{ exercise: Exercise; intensity: number }[]>([]);
  const tierDown = useRef(false);
  const lastBeep = useRef(-1);
  const wake = useWakeLock();

  const step = steps[i];
  const paused = pausedAt != null || modal != null;
  const elapsed = ((paused ? (pausedAt ?? now) : now) - stepStart) / 1000;
  const remaining = step?.mode === 'time' ? Math.max(0, Math.ceil((step.seconds ?? 0) - elapsed)) : 0;

  const finish = (completed: boolean, signal?: string) => onFinish({
    actualMinutes: Math.max(1, Math.round((Date.now() - sessionStart.current) / 60000)),
    tooHard: tooHard.current, painEvents: painEvents.current, painStops: painStops.current,
    tierDown: tierDown.current, completed, stoppedBySignal: signal,
  });

  const next = () => {
    beep(step?.kind === 'rest' ? 1100 : 660, 180);
    lastBeep.current = -1;
    if (i + 1 >= steps.length) { finish(true); return; }
    setI(i + 1);
    setStepStart(Date.now());
    setPausedAt(null);
  };

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!step || step.mode !== 'time' || paused) return;
    if (remaining <= 3 && remaining > 0 && lastBeep.current !== remaining) { lastBeep.current = remaining; beep(520, 90, 0.18); }
    if (remaining === 0 && elapsed > 0.5) next();
  }, [remaining, paused]);

  useEffect(() => {
    if (!step?.exercise?.reaction || step.kind !== 'work' || paused) return;
    const t = setTimeout(() => { setArrow(Math.floor(Math.random() * ARROWS.length)); beep(900, 80, 0.2); }, 1500 + Math.random() * 1000);
    return () => clearTimeout(t);
  }, [arrow, i, paused]);

  const pause = () => {
    if (pausedAt == null) setPausedAt(Date.now());
    else { setStepStart(stepStart + (Date.now() - pausedAt)); setPausedAt(null); }
  };
  const openModal = (m: 'pain' | 'signal' | 'quit') => { if (pausedAt == null) setPausedAt(Date.now()); setModal(m); };
  const closeModal = () => { if (pausedAt != null) setStepStart(stepStart + (Date.now() - pausedAt)); setPausedAt(null); setModal(null); };

  const currentExercise = step?.exercise ?? steps.slice(i).find((s) => s.exercise && s.kind === 'work')?.exercise;
  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 6000); };

  const onTooHard = () => {
    const e = currentExercise;
    if (!e) return;
    tooHard.current[e.id] = (tooHard.current[e.id] ?? 0) + 1;
    const alt = easierVariant(e, data, decision.excludedZones, decision.noHeadRisk);
    if (alt) {
      setSteps(replaceExercise(steps, i, e.id, alt));
      showToast(`Variante plus facile : ${alt.name}.`);
    } else showToast('Déjà la variante la plus facile : ralentis, réduis l’amplitude ou fais moins de répétitions.');
  };

  const onPain = () => {
    const e = currentExercise;
    const lvl = pain.level ?? 0;
    const zone = pain.zone ?? (e?.upper ? (data.profile?.rehabShoulder ?? 'epaule_droite') : 'autre');
    const res = painAction(e, lvl, zone);
    painEvents.current.push({ id: uid(), date: today(), zone, intensity: lvl, exerciseId: e?.id });
    if (res.tierDown) tierDown.current = true;
    if (e && res.action !== 'continue') {
      painStops.current.push({ exercise: e, intensity: lvl });
      let alt: Exercise | null = null;
      if (res.action === 'regress' || res.tierDown) alt = easierVariant(e, data, res.tierDown ? decision.excludedZones : [...decision.excludedZones, zone], decision.noHeadRisk);
      let ns = replaceExercise(steps, i, e.id, alt);
      if (res.tierDown) {
        // Palier inférieur pour tous les exercices d'épaule restants de la séance (programme.md §10)
        const ids = [...new Set(ns.slice(i).filter((x) => x.exercise?.upper && x.exercise.id !== alt?.id).map((x) => x.exercise!.id))];
        for (const id of ids) {
          const ex = ns.slice(i).find((x) => x.exercise?.id === id)!.exercise!;
          ns = replaceExercise(ns, i, id, easierVariant(ex, data, decision.excludedZones, decision.noHeadRisk));
        }
      }
      setSteps(ns);
      if (ns.length <= i) { setModal(null); finish(true); return; }
      setStepStart(Date.now());
      setPausedAt(null);
      setModal(null);
      setPain({});
      showToast(res.message + (alt ? ` Remplacé par : ${alt.name}.` : ' Exercice retiré.') + (res.tierDown ? ' Les autres exercices d’épaule de la séance passent aussi au palier inférieur.' : ''));
      return;
    }
    setPain({});
    closeModal();
    showToast(res.message);
  };

  if (!step) return null;
  const nextWork = steps.slice(i + 1).find((s) => s.kind === 'work');
  const progress = Math.round((i / steps.length) * 100);

  return (
    <div class="player">
      <div class="top">
        <button class="small" onClick={() => openModal('quit')}>Terminer</button>
        <span>{step.blockTitle}{step.round ? ` · tour ${step.round}/${step.rounds}` : ''}</span>
        <button class="danger small" onClick={() => openModal('signal')}>Signal d’alerte</button>
      </div>
      <div class="progress"><div style={{ width: `${progress}%` }} /></div>
      {!wake && i === 0 && <small class="muted">Écran : le maintien allumé n’est pas disponible ici. Règle le verrouillage automatique sur « Jamais » pendant la séance.</small>}
      <div class="center">
        {step.kind === 'rest' ? (
          <>
            <div class="exname" style={{ color: 'var(--info)' }}>{step.label}</div>
            <div class={`count rest`}>{remaining}</div>
            {nextWork && <div class="next">Ensuite : <b>{nextWork.label}</b>{nextWork.reps ? ` · ${nextWork.reps}${nextWork.exercise?.perSide ? ' par côté' : ''}` : ''}</div>}
          </>
        ) : (
          <>
            <div class="exname">{step.label}</div>
            {step.exercise?.reaction && !paused ? <div class="arrow">{ARROWS[arrow]}</div> : null}
            {step.mode === 'time'
              ? <div class={`count ${remaining <= 3 ? 'last' : ''}`}>{remaining}</div>
              : <div class="count">{step.reps}<span style={{ fontSize: '.25em' }}>{step.exercise?.perSide ? ' / côté' : ' rép.'}</span></div>}
            <div class="cue">{step.exercise?.cue}</div>
            {step.block === 'A' || step.block === 'B' ? <div class="next">Garde {session.rir} répétitions en réserve. Jamais jusqu’à l’échec.</div> : null}
            {nextWork && <div class="next">Ensuite : {nextWork.label}</div>}
          </>
        )}
        {toast && <div class="card warn" style={{ fontSize: '1.1rem' }}>{toast}</div>}
        {pausedAt != null && modal == null && <div class="badge orange">En pause</div>}
      </div>
      <div class="controls">
        <button class="primary main-action" onClick={next}>{step.kind === 'rest' ? 'Passer la récup' : step.mode === 'reps' ? 'Fait' : 'Suivant'}</button>
        <button onClick={onTooHard} disabled={!currentExercise || step.block === 'warmup' || step.block === 'cooldown'}>Trop dur</button>
        <button onClick={() => { setPain({ zone: currentExercise?.upper ? data.profile?.rehabShoulder : undefined }); openModal('pain'); }} style={{ borderColor: 'var(--warn)', color: 'var(--warn)' }}>Douleur</button>
        <button onClick={pause}>{pausedAt != null ? 'Reprendre' : 'Pause'}</button>
      </div>

      {modal === 'pain' && (
        <div class="modal">
          <div class="card">
            <h2>Douleur</h2>
            <label>Où ?</label>
            <ZonePicker value={pain.zone} onChange={(z) => setPain({ ...pain, zone: z })} />
            <label>Intensité (0 aucune · 10 maximale)</label>
            <Choices cls="c11" values={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} value={pain.level} onChange={(v) => setPain({ ...pain, level: v })} />
            <p class="muted">Épaule : on arrête dès 3/10 (avis de ton kiné). Ailleurs : 0-3 on continue, 4-5 variante plus facile, au-delà on arrête l’exercice.</p>
            <div class="row" style={{ marginTop: '12px' }}>
              <button onClick={() => { setPain({}); closeModal(); }}>Annuler</button>
              <button class="primary" disabled={pain.level == null || !pain.zone} onClick={onPain}>Valider</button>
            </div>
          </div>
        </div>
      )}
      {modal === 'signal' && (
        <div class="modal">
          <div class="card signal-list">
            <h2>Quel signal ?</h2>
            <p class="muted">Toucher un signal arrête la séance immédiatement.</p>
            {STOP_SIGNALS.map((s) => <button class="danger" onClick={() => finish(false, s)}>{s}</button>)}
            <button onClick={closeModal}>Retour à la séance (aucun signal)</button>
          </div>
        </div>
      )}
      {modal === 'quit' && (
        <div class="modal">
          <div class="card">
            <h2>Terminer maintenant ?</h2>
            <p>Arrêter plus tôt est un bon choix si tu es fatigué. Tu pourras noter l’effort ensuite.</p>
            <div class="row">
              <button onClick={closeModal}>Continuer la séance</button>
              <button class="primary" onClick={() => finish(false)}>Terminer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
