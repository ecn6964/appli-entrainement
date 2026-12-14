// Génération de la séance du jour. Fonction pure : (données, date, décision) → séance.
// programme.md §3 (structure), §4 (plan), §5-6 (intensité, périodisation), §10 (épaule).

import { COOLDOWN, LIBRARY, RECOVERY, WARMUP } from './exercises';
import { cycleWeek, DAY_NAMES, diffDays, frDate, isIntroWeek, weekday, weeksSince } from './dates';
import { agilityCap, levelsOf } from './levels';
import { clubSkipped } from './club';
import { kineMoveFrom, kineMovesTo, swappedWith } from './kine';
import { decideDay, sportOf } from './decision';
import { activeDeload, scheduledDeload } from './deload';
import { stepOf, targetFor } from './progress';
import { PARAMS } from './params';
import type {
  AppData, Block, DailyDecision, DayType, Exercise, Family, GeneratedSession, ISODate, Intensity, Levels, PlannedItem, Profile, Readiness, Zone,
} from './types';

interface Slot {
  family: Family;
  track?: 'bi' | 'uni';
  heavy: boolean;
}

const H = (family: Family, track?: 'bi' | 'uni'): Slot => ({ family, track, heavy: true });
const Lt = (family: Family, track?: 'bi' | 'uni'): Slot => ({ family, track, heavy: false });

/**
 * Gabarits de blocs. Le gainage n'est jamais « lourd ».
 * Paires d'antagonistes (programme.md §1.7) : poussée et tirage dans la même séance, quadriceps et extension de hanche aussi.
 * Lundi : gainage arrière (bloc A) et ischios (bloc B, après l'introduction décalée, voir hamsUnlocked).
 */
export const TEMPLATES: Record<'lower' | 'upper' | 'full' | 'lowerLight', { A: Slot[]; B: Slot[] }> = {
  lower: { A: [H('knee', 'bi'), Lt('coreBack'), H('hip', 'bi')], B: [H('knee', 'uni'), Lt('coreLat'), H('hams')] },
  upper: { A: [H('push'), Lt('coreFront'), H('pull')], B: [Lt('scap'), Lt('hip', 'uni'), Lt('coreLat')] },
  full: { A: [H('knee', 'bi'), H('push'), Lt('coreFront')], B: [H('pull'), H('hip', 'uni'), Lt('coreLat')] },
  lowerLight: { A: [Lt('knee', 'uni'), Lt('coreFront'), Lt('hip', 'bi')], B: [Lt('hip', 'uni'), Lt('coreLat'), Lt('knee', 'bi')] },
};

/** Les ischios arrivent 2 semaines après la première séance avec gainage arrière (règle 7 : une nouveauté à la fois). */
export function hamsUnlocked(data: AppData, date: ISODate): boolean {
  const first = data.sessions.filter((s) => s.families?.includes('coreBack')).map((s) => s.date).sort()[0];
  return !!first && diffDays(date, first) >= PARAMS.hamsAfterDays;
}

export const DAY_LABELS: Record<DayType, string> = {
  lower: 'Bas du corps, tronc et agilité',
  upper: 'Force complète, dominante haut du corps',
  full: 'Force complète et cardio',
  lowerLight: 'Jambes légères, tronc et cardio',
  mobility: 'Mobilité et cardio doux',
  recovery: 'Récupération active 20 min',
  rest: 'Repos complet',
  none: 'Pas de séance maison prévue',
};

export function plannedDayType(profile: Profile, date: ISODate): { type: DayType; note?: string } {
  let mode = profile.planMode;
  let note: string | undefined;
  if (mode === '4+1' && weeksSince(profile.cycleStart, date) < PARAMS.minWeekFor4plus1) {
    mode = '3+1';
    note = `Plan 3 + 1 jusqu’à la semaine ${PARAMS.minWeekFor4plus1} (récupération progressive).`;
  }
  return { type: PARAMS.weekPlan[mode][weekday(date)], note };
}

/** Jour prévu en tenant compte d'une séance de club annulée (voir club.ts) et des séances de kiné déplacées (voir kine.ts). */
export function plannedDay(data: AppData, date: ISODate): { type: DayType; note?: string; clubSkipped?: boolean; swappedWith?: ISODate } {
  const other = swappedWith(data, date);
  if (other) {
    const base = plannedDayType(data.profile!, other);
    const day = DAY_NAMES[weekday(other)].toLowerCase();
    const note = kineMoveFrom(data, date)
      ? `Kiné déplacée au ${day} : la séance prévue ce ${day} a lieu aujourd’hui à la place.`
      : `Kiné aujourd’hui (déplacée du ${day}) : séance échangée avec celle du ${day}, sans haut du corps aujourd’hui.`;
    return { type: base.type, note: [base.note, note].filter(Boolean).join(' '), swappedWith: other };
  }
  const base = plannedDayType(data.profile!, date);
  const arrived = kineMovesTo(data, date);
  if (arrived.length > 0 && (base.type === 'upper' || base.type === 'full')) {
    const day = DAY_NAMES[weekday(arrived[0].date)].toLowerCase();
    const note = `Kiné aujourd’hui (déplacée du ${day}) : pas de bloc haut du corps. Rien n’est rattrapé ailleurs dans la semaine.`;
    return { ...base, note: [base.note, note].filter(Boolean).join(' ') };
  }
  if (base.type === 'none' && clubSkipped(data, date)) {
    const note = [base.note, `Pas de ${sportOf(data.profile!)} aujourd’hui : récupération active facultative, ou repos. Rien à rattraper.`].filter(Boolean).join(' ');
    return { type: 'recovery', note, clubSkipped: true };
  }
  return base;
}

export function intensityFor(scheduledDeloadWeek: boolean, verdict: DailyDecision['verdict'], earlyDeload = false, intro = false): Intensity {
  if (verdict === 'recovery' || verdict === 'rest') return 'recovery';
  if (scheduledDeloadWeek || earlyDeload) return 'deload';
  if (verdict === 'light') return 'light';
  if (intro) return 'intro';
  return 'normal';
}

interface Ctx {
  profile: Profile;
  levels: Levels;
  excluded: Set<Zone>;
  noHeadRisk: boolean;
}

function available(e: Exercise, ctx: Ctx): boolean {
  const eq = ctx.profile.equipment;
  if (e.needsBand && !eq.bands) return false;
  if (e.needsAnchor && !eq.anchor) return false;
  if (e.jump) return false; // aucune réception de saut au MVP
  if (e.overhead && !ctx.profile.overheadAllowed) return false;
  if (e.headRisk && ctx.noHeadRisk) return false;
  if (e.zones.some((z) => ctx.excluded.has(z))) return false;
  return true;
}

/** Niveau effectif d'une famille, avec plafonds épaule et agilité. */
/** `week` : semaine depuis le tout début (sans modulo), pour les limites des 4 premières semaines. */
export function effectiveLevel(family: Family, ctx: Ctx, week: number): number {
  const tier = Math.max(1, Math.min(5, ctx.profile.shoulderTier));
  let lvl = ctx.levels[family] ?? 1;
  if (family === 'push') {
    lvl = Math.min(lvl, PARAMS.shoulder.pushLevelForTier[tier]);
    if (week <= 4) lvl = Math.min(lvl, PARAMS.shoulder.pushMaxLevelFirstWeeks);
  }
  if (family === 'pull') lvl = Math.min(lvl, PARAMS.shoulder.pullLevelForTier[tier]);
  if (family === 'scap') lvl = tier >= 3 ? 3 : 2;
  if (family === 'agility') lvl = Math.min(lvl, agilityCap(ctx.profile));
  if (family === 'coreBack') lvl = Math.min(lvl, tier >= 3 ? PARAMS.coreBack.maxLevel : PARAMS.coreBack.maxLevelBelowTier3);
  return Math.max(1, Math.min(6, lvl));
}

/** Trouve l'exercice disponible le plus proche en descendant de niveau. */
export function resolve(family: Family, track: 'bi' | 'uni' | undefined, level: number, ctx: Ctx): Exercise | null {
  const pool = LIBRARY.filter((e) => e.family === family);
  for (const tr of track ? [track, track === 'bi' ? 'uni' : 'bi'] : [undefined]) {
    for (let l = level; l >= 1; l--) {
      const c = pool.find((e) => e.level === l && (tr === undefined || e.track === tr) && available(e, ctx) && e.id !== 'r0' && e.id !== 'cl0');
      if (c) return c;
    }
  }
  // replis
  const fallback = pool.find((e) => (e.id === 'r0' || e.id === 'cl0') && available(e, ctx));
  return fallback ?? null;
}


export function itemSeconds(it: PlannedItem): number {
  const e = it.exercise;
  const sides = e.perSide ? 2 : 1;
  const sw = e.perSide ? PARAMS.player.switchSideSeconds : 0;
  if (it.interval) return it.interval.reps * (it.interval.work * sides + sw + it.interval.rest);
  if (e.mode === 'time') return it.target * sides + sw;
  return it.target * (e.secPerRep ?? 3) * sides + sw;
}

export function blockSeconds(b: Block): number {
  let t = 0;
  for (let r = 1; r <= b.rounds; r++) {
    const items = b.items.filter((i) => r <= i.maxRounds);
    t += items.reduce((a, i) => a + itemSeconds(i), 0);
    t += Math.max(0, items.length - 1) * b.restBetween;
    if (r < b.rounds) t += b.restRounds;
  }
  // annonces de 5 s avant chaque exercice des blocs minutés, et en début de bloc
  const simple = b.rounds === 1 && b.items.every((i) => !i.interval);
  t += PARAMS.player.prepSeconds * (simple ? b.items.length : 1);
  return t;
}

export function sessionMinutes(blocks: Block[]): number {
  return Math.round(blocks.reduce((a, b) => a + blockSeconds(b), 0) / 60);
}

function timeBlock(key: Block['key'], title: string, list: Exercise[]): Block {
  return {
    key, title, rounds: 1, restBetween: 0, restRounds: 0,
    items: list.map((e) => ({ exercise: e, target: e.seconds ?? 30, maxRounds: 1, heavy: false })),
  };
}

function warmupBlock(profile: Profile): Block {
  const kine: Exercise[] = profile.kineExercises.filter((k) => k.name.trim()).map((k, i) => ({
    id: `kine${i}`, name: k.name, family: 'warmup', level: 1, mainMuscle: 'mobilite', mode: 'time',
    seconds: Math.round(k.minutes * 60), cue: 'Exercice donné par ton kiné, à faire comme il te l’a montré.', zones: [],
  }));
  return timeBlock('warmup', 'Échauffement', [...kine, ...WARMUP]);
}

export function generateSession(data: AppData, date: ISODate, decision: DailyDecision): GeneratedSession | null {
  const profile = data.profile!;
  const levels = levelsOf(data);
  const week = cycleWeek(profile.cycleStart, date, PARAMS.cycle.lengthWeeks);
  const reasons = [...decision.reasons];
  const planned = plannedDay(data, date);
  if (planned.note) reasons.push(planned.note);

  if (decision.verdict === 'rest') return null;

  const early = activeDeload(data, date);
  const absWeek = weeksSince(profile.cycleStart, date);
  const sched = scheduledDeload(data, date);
  const intensity = intensityFor(sched.on, decision.verdict, !!early, isIntroWeek(profile.cycleStart, date, PARAMS.cycle.introWeeks));
  if (intensity === 'recovery' || planned.type === 'recovery') {
    const blocks = [timeBlock('recovery', 'Récupération active', RECOVERY)];
    if (planned.type === 'recovery' && !planned.clubSkipped && decision.verdict !== 'recovery') reasons.push('Jour de récupération active prévu au plan.');
    return { date, dayType: 'recovery', intensity: 'recovery', week, blocks, estimatedMinutes: sessionMinutes(blocks), plannedRPE: PARAMS.session.plannedRPE.recovery, rir: 5, upper: false, reasons };
  }
  if (planned.type === 'rest' || planned.type === 'none') return null;
  if (planned.type === 'mobility') return mobilitySession(data, date, decision, intensity, week, reasons);

  let dayType: DayType = planned.type;
  const upperDay = dayType === 'upper' || dayType === 'full';
  let dropUpper = false;
  if (upperDay && !decision.allowUpper) {
    if (dayType === 'upper') {
      dayType = 'lowerLight';
      reasons.push('Bloc haut du corps impossible aujourd’hui : séance remplacée par jambes légères, tronc et cardio (pas de jambes lourdes deux jours de suite).');
    } else {
      dropUpper = true;
      reasons.push('Bloc haut du corps retiré aujourd’hui (épaule ménagée ou placement dans la semaine).');
    }
  }
  if (intensity === 'deload') reasons.push(sched.on
    ? (sched.after
      ? `Semaine de décharge prévue, recalée après la décharge anticipée du ${frDate(sched.after.start)} (une décharge toutes les ${PARAMS.cycle.deloadEveryWeeks} semaines) : volume réduit d’environ 45 %, pas de nouvel exercice.`
      : `Semaine ${week} : semaine de décharge prévue (volume réduit d’environ 45 %, pas de nouvel exercice).`)
    : `Décharge anticipée jusqu’au ${frDate(early!.end)} inclus (${early!.reasons.join(' ; ')}) : volume réduit d’environ 45 %, pas de nouvel exercice.`);
  if (intensity === 'intro') reasons.push(`Semaine ${week} : introduction, 3 répétitions en réserve sur chaque série.`);

  const ctx: Ctx = { profile, levels, excluded: new Set(decision.excludedZones), noHeadRisk: decision.noHeadRisk };
  const S = PARAMS.session;
  const rounds = intensity === 'light' ? S.roundsLight : intensity === 'deload' ? S.roundsDeload : S.roundsNormal;
  const pushRounds = Math.min(rounds, absWeek <= 2 ? PARAMS.shoulder.pushSetsIntro : PARAMS.shoulder.pushSets);

  const tpl = TEMPLATES[dayType as keyof typeof TEMPLATES];
  const build = (slots: Slot[]): PlannedItem[] => {
    const out: PlannedItem[] = [];
    for (const slot of slots) {
      // Avant leur introduction, les ischios laissent la place au pont sur une jambe (ancien gabarit).
      const s = slot.family === 'hams' && !hamsUnlocked(data, date) ? H('hip', 'uni') : slot;
      const isUpper = s.family === 'push' || s.family === 'pull' || s.family === 'scap';
      if (isUpper && (dropUpper || !decision.allowUpper)) continue;
      let lvl = effectiveLevel(s.family, ctx, absWeek);
      if (!s.heavy && s.family !== 'coreFront' && s.family !== 'coreLat' && s.family !== 'coreBack' && !isUpper) lvl = Math.max(1, lvl - 1);
      const e = resolve(s.family, s.track, lvl, ctx);
      if (!e) continue;
      if (out.some((o) => o.exercise.id === e.id)) continue;
      out.push({ exercise: e, target: targetFor(e, intensity, stepOf(data, s.family)), maxRounds: s.family === 'push' ? pushRounds : rounds, heavy: s.heavy });
    }
    return out;
  };

  const blockA: Block = { key: 'A', title: 'Bloc A', rounds, items: build(tpl.A), restBetween: S.restBetween, restRounds: S.restRounds };
  const blockB: Block = { key: 'B', title: 'Bloc B', rounds, items: build(tpl.B), restBetween: S.restBetween, restRounds: S.restRounds };
  const recup = timeBlock('recup', 'Récupération active', [{ ...RECOVERY[0], seconds: S.recup * 60, name: 'Marche et respiration' }]);

  // Agilité (en début de bloc, encore frais) puis cardio
  const agi = resolve('agility', undefined, effectiveLevel('agility', ctx, absWeek), ctx);
  const moderate = decision.noHighIntensity || intensity !== 'normal';
  const cardioLvl = Math.min(effectiveLevel('cardio', ctx, absWeek), moderate ? 3 : 6);
  const car = resolve('cardio', undefined, cardioLvl, ctx);
  const agiItems: PlannedItem[] = [];
  if (agi) {
    const work = agi.seconds ?? 20;
    const reps = Math.max(1, Math.round((S.agility * 60) / ((agi.perSide ? 2 * work : work) + 10)));
    agiItems.push({ exercise: agi, target: work, maxRounds: 1, heavy: false, interval: { work, rest: 10, reps } });
  }
  if (car) {
    const work = moderate ? S.intervalModerateWork : S.interval.work;
    const rest = S.interval.work + S.interval.rest - work;
    agiItems.push({ exercise: car, target: work, maxRounds: 1, heavy: false, interval: { work, rest, reps: S.interval.reps } });
  }
  if (moderate && car) reasons.push(decision.noHighIntensity && !profile.cardiacCheckDone
    ? 'Cardio en intensité modérée tant que le bilan cardiaque n’est pas coché dans le profil.'
    : 'Cardio en intensité modérée.');
  const agicardio: Block = { key: 'agicardio', title: 'Agilité puis cardio', rounds: 1, items: agiItems, restBetween: 20, restRounds: 0 };

  const warm = warmupBlock(profile);
  let blocks: Block[] = [warm, blockA, recup, blockB, agicardio];

  // Retour au calme ajusté pour viser 30 à 40 min
  const base = blocks.reduce((a, b) => a + blockSeconds(b), 0);
  const targetTotal = 35 * 60;
  let cdSeconds = Math.min(S.cooldownMax * 60, Math.max(S.cooldownMin * 60, targetTotal - base));
  if (base + cdSeconds < S.minMinutes * 60) cdSeconds = S.minMinutes * 60 - base;
  const cd: Exercise[] = [];
  let acc = 0;
  for (let i = 0; acc < cdSeconds - 20; i++) {
    const e = COOLDOWN[i % COOLDOWN.length];
    const d = (e.seconds ?? 30) * (e.perSide ? 2 : 1);
    cd.push(i >= COOLDOWN.length ? { ...e, id: `${e.id}b${i}` } : e);
    acc += d + 5;
    if (i > 20) break;
  }
  blocks.push(timeBlock('cooldown', 'Retour au calme', cd));

  // Trop long (la progression allonge les séries) : on retire, dans l'ordre, un tour du bloc B,
  // des étirements de fin au-delà du minimum, une minute de récupération, puis un tour du bloc A.
  const cdBlock = blocks[blocks.length - 1];
  const minCd = 2;
  for (let guard = 0; guard < 12 && sessionMinutes(blocks) > S.maxMinutes; guard++) {
    if (blockB.rounds > 2 || (blockB.rounds > 1 && guard === 0)) {
      blockB.rounds -= 1;
      blockB.items.forEach((i) => (i.maxRounds = Math.min(i.maxRounds, blockB.rounds)));
    } else if (cdBlock.items.length > minCd) cdBlock.items.pop();
    else if (recup.items[0].target > 60) recup.items[0].target = 60;
    else if (blockA.rounds > 2) {
      blockA.rounds -= 1;
      blockA.items.forEach((i) => (i.maxRounds = Math.min(i.maxRounds, blockA.rounds)));
    } else break;
  }
  blocks = blocks.filter((b) => b.items.length > 0);

  const upper = blocks.some((b) => b.items.some((i) => i.exercise.upper));
  return {
    date, dayType, intensity, week, blocks,
    estimatedMinutes: sessionMinutes(blocks),
    plannedRPE: PARAMS.session.plannedRPE[intensity],
    rir: PARAMS.session.rir[intensity] ?? 3,
    upper,
    reasons,
  };
}

/**
 * Décision et séance du jour, avec la charge réelle de la séance prévue (minutes estimées × effort visé)
 * pour le plafond de +10 % (règle 7). Avant : une valeur fixe (35 min × 7), qui surestimait les jours
 * de récupération ou de mobilité et affichait à tort « séance allégée » (decisions.md, 2026-12-14).
 */
export function decideAndGenerate(data: AppData, date: ISODate, r: Readiness): { decision: DailyDecision; session: GeneratedSession | null } {
  const first = generateSession(data, date, decideDay(data, date, r));
  // Récupération et mobilité : déjà sous le seuil d'intensité haute, rien à alléger (pas de message trompeur).
  const lowEffort = !first || first.intensity === 'recovery' || first.dayType === 'mobility';
  const planned = lowEffort ? 0 : first.estimatedMinutes * first.plannedRPE;
  const decision = decideDay(data, date, r, planned);
  return { decision, session: generateSession(data, date, decision) };
}

/**
 * Jour « mobilité + cardio doux » (vendredi du plan 4 + 1, decisions.md 2026-12-13) : il précède la séance complète
 * du samedi, donc aucune force ni intervalle. Échauffement, cardio continu facile (tu peux parler), mobilité, retour au calme.
 * Ne fait jamais progresser (intensité « allégée » ou « décharge ») et reste sous le seuil d'intensité haute.
 */
function mobilitySession(data: AppData, date: ISODate, decision: DailyDecision, intensity: Intensity, week: number, reasons: string[]): GeneratedSession {
  const profile = data.profile!;
  const levels = levelsOf(data);
  const ctx: Ctx = { profile, levels, excluded: new Set(decision.excludedZones), noHeadRisk: decision.noHeadRisk };
  const M = PARAMS.session.mobilityCardio;
  const deload = intensity === 'deload';
  const car = resolve('cardio', undefined, Math.min(M.maxLevel, effectiveLevel('cardio', ctx, weeksSince(profile.cycleStart, date))), ctx);
  const cardio: Block = {
    key: 'agicardio', title: 'Cardio doux', rounds: 1, restBetween: 0, restRounds: 0,
    items: car ? [{ exercise: car, target: M.work, maxRounds: 1, heavy: false, interval: { work: M.work, rest: M.rest, reps: M.reps } }] : [],
  };
  const mob = timeBlock('recovery', 'Mobilité', RECOVERY.filter((e) => e.mainMuscle === 'mobilite' && e.id !== 'v8'));
  const cd = timeBlock('cooldown', 'Retour au calme', COOLDOWN.filter((e) => e.id === 'd2' || e.id === 'd4'));
  const blocks = [warmupBlock(profile), cardio, mob, cd].filter((b) => b.items.length > 0);
  reasons.push('Mobilité et cardio doux : la veille de la séance complète, pas de force ni d’intervalles. Rythme où tu peux parler.');
  return {
    date, dayType: 'mobility', intensity: deload ? 'deload' : 'light', week, blocks,
    estimatedMinutes: sessionMinutes(blocks), plannedRPE: PARAMS.session.mobilityRPE, rir: 5, upper: false, reasons,
  };
}

/** Muscles principaux travaillés en lourd dans la séance. */
export function heavyMuscles(s: GeneratedSession | null): Set<string> {
  const out = new Set<string>();
  if (!s) return out;
  for (const b of s.blocks) for (const i of b.items) if (i.heavy) out.add(i.exercise.mainMuscle);
  return out;
}

/** Vrai si deux exercices consécutifs (tours enchaînés compris) partagent le même muscle principal. */
export function hasConsecutiveSameMuscle(s: GeneratedSession): boolean {
  for (const b of s.blocks) {
    if (b.key === 'warmup' || b.key === 'cooldown' || b.key === 'recovery' || b.key === 'recup') continue;
    const seq: string[] = [];
    for (let r = 1; r <= b.rounds; r++) for (const i of b.items) if (r <= i.maxRounds) seq.push(i.exercise.mainMuscle);
    for (let k = 1; k < seq.length; k++) if (seq[k] === seq[k - 1]) return true;
  }
  return false;
}

/** Variante plus facile d'un exercice (bouton « trop dur », douleur 4-5, palier épaule −1). */
export function easierVariant(e: Exercise, data: AppData, excludedZones: Zone[] = [], noHeadRisk = false): Exercise | null {
  if (e.family === 'warmup' || e.family === 'cooldown' || e.family === 'recovery') return null;
  const ctx: Ctx = { profile: data.profile!, levels: levelsOf(data), excluded: new Set(excludedZones), noHeadRisk };
  if (e.level <= 1) return null;
  const alt = resolve(e.family as Family, e.track, e.level - 1, ctx);
  return alt && alt.id !== e.id && alt.level < e.level ? alt : null;
}
