// Transforme une séance en suite d'étapes pour le lecteur. Fonction pure, testée.

import { PARAMS } from './params';
import type { Block, Exercise, GeneratedSession } from './types';

export interface Step {
  /** work : exercice ; rest : récupération ; prep : annonce du prochain exercice ; switch : changement de côté. */
  kind: 'work' | 'rest' | 'prep' | 'switch';
  block: Block['key'];
  blockTitle: string;
  exercise?: Exercise;
  /** Mode d'affichage : décompte (time) ou répétitions validées à la main (reps). */
  mode: 'time' | 'reps';
  seconds?: number;
  reps?: number;
  side?: 'gauche' | 'droite';
  round?: number;
  rounds?: number;
  label: string;
}

function work(b: Block, e: Exercise, target: number, round?: number, side?: Step['side'], secondsOverride?: number): Step {
  const isTime = e.mode === 'time' || secondsOverride != null;
  return {
    kind: 'work', block: b.key, blockTitle: b.title, exercise: e,
    mode: isTime ? 'time' : 'reps',
    seconds: isTime ? (secondsOverride ?? target) : undefined,
    reps: isTime ? undefined : target,
    side, round, rounds: b.rounds > 1 ? b.rounds : undefined,
    label: e.name + (side ? ` (côté ${side})` : ''),
  };
}

function rest(b: Block, seconds: number, label = 'Récupération'): Step {
  return { kind: 'rest', block: b.key, blockTitle: b.title, mode: 'time', seconds, label };
}

function switchSide(b: Block, e: Exercise): Step {
  return { kind: 'switch', block: b.key, blockTitle: b.title, exercise: e, mode: 'time', seconds: PARAMS.player.switchSideSeconds, side: 'droite', label: 'Change de côté' };
}

/** Exercice d'un côté puis de l'autre, avec 5 s pour changer de côté. */
function bothSides(out: Step[], b: Block, e: Exercise, target: number, round?: number, secondsOverride?: number) {
  out.push(work(b, e, target, round, 'gauche', secondsOverride));
  out.push(switchSide(b, e));
  out.push(work(b, e, target, round, 'droite', secondsOverride));
}

function rawSteps(s: GeneratedSession): Step[] {
  const out: Step[] = [];
  for (const b of s.blocks) {
    if (b.rounds === 1 && b.items.every((i) => !i.interval)) {
      // bloc minuté simple (échauffement, retour au calme, récup)
      for (const it of b.items) {
        if (it.exercise.perSide) bothSides(out, b, it.exercise, it.target);
        else out.push(work(b, it.exercise, it.target));
      }
      continue;
    }
    for (let r = 1; r <= b.rounds; r++) {
      const items = b.items.filter((i) => r <= i.maxRounds);
      items.forEach((it, idx) => {
        const e = it.exercise;
        if (it.interval) {
          for (let k = 0; k < it.interval.reps; k++) {
            if (e.perSide) bothSides(out, b, e, it.interval.work, undefined, it.interval.work);
            else out.push(work(b, e, it.interval.work, undefined, undefined, it.interval.work));
            if (k < it.interval.reps - 1) out.push(rest(b, it.interval.rest));
          }
        } else if (e.perSide) bothSides(out, b, e, it.target, r);
        else out.push(work(b, e, it.target, r));
        if (idx < items.length - 1) out.push(rest(b, b.restBetween, 'Transition'));
      });
      if (r < b.rounds) out.push(rest(b, b.restRounds, 'Récupération entre les tours'));
    }
  }
  return out;
}

/**
 * Ajoute une annonce de 5 s avant chaque nouvel exercice qui n'est pas déjà précédé
 * d'une récupération (la récupération annonce elle-même l'exercice suivant).
 */
export function withAnnouncements(steps: Step[]): Step[] {
  const out: Step[] = [];
  let lastWorkId: string | undefined;
  for (const st of steps) {
    if (st.kind === 'work') {
      const prev = out[out.length - 1];
      const announced = prev && (prev.kind === 'rest' || prev.kind === 'prep' || prev.kind === 'switch');
      if (!announced && st.exercise?.id !== lastWorkId)
        out.push({ kind: 'prep', block: st.block, blockTitle: st.blockTitle, exercise: st.exercise, mode: 'time', seconds: PARAMS.player.prepSeconds, label: 'Prépare-toi' });
      lastWorkId = st.exercise?.id;
    }
    out.push(st);
  }
  return out;
}

export function toSteps(s: GeneratedSession): Step[] {
  return withAnnouncements(rawSteps(s));
}

/** Remplace un exercice dans les étapes restantes (à partir de `from`). */
export function replaceExercise(steps: Step[], from: number, oldId: string, next: Exercise | null): Step[] {
  const out: Step[] = steps.slice(0, from);
  for (const st of steps.slice(from)) {
    if (st.exercise?.id !== oldId) {
      out.push(st);
      continue;
    }
    if (!next) continue; // exercice supprimé (annonces et changements de côté compris)
    if (st.kind === 'prep') { out.push({ ...st, exercise: next }); continue; }
    if (st.kind === 'switch') { if (next.perSide) out.push({ ...st, exercise: next }); continue; }
    if (!next.perSide && st.side === 'droite') continue;
    const side = next.perSide ? st.side : undefined;
    const isTime = next.mode === 'time' && st.mode === 'time';
    out.push({
      ...st,
      exercise: next,
      mode: isTime || (st.mode === 'time' && st.block === 'agicardio') ? 'time' : next.mode,
      seconds: next.mode === 'time' ? (st.block === 'agicardio' ? st.seconds : next.seconds) : undefined,
      reps: next.mode === 'reps' ? (next.reps?.[0] ?? 8) : undefined,
      side,
      label: next.name + (side ? ` (côté ${side})` : ''),
    });
  }
  // retirer les récupérations orphelines consécutives
  return out.filter((st, i, arr) => !(st.kind === 'rest' && arr[i + 1]?.kind === 'rest' && i >= from));
}

/** Étape précédente pour le bouton retour : saute les annonces et changements de côté. */
export function previousIndex(steps: Step[], i: number): number {
  for (let j = i - 1; j >= 0; j--) if (steps[j].kind === 'work' || steps[j].kind === 'rest') return j;
  return i;
}
