// Décision du jour : questionnaire + sport en club + historique → s'entraîner, alléger, récupérer, se reposer.
// programme.md §4 (placement), §7 (charge), §8 (questionnaire), §10 (épaule) ; règles de sécurité 3 à 6.

import { clubMissedWindows } from './absences';
import { addDays, diffDays, frDate, mondayOf } from './dates';
import { clubExpected, clubSkipped } from './club';
import { kineOn } from './kine';
import { chronicWeeklyAverage, dayLoad, rollingWeekLoad } from './load';
import { PARAMS } from './params';
import type { AppData, DailyDecision, ISODate, Profile, Readiness, Verdict, Zone } from './types';

const ORDER: Verdict[] = ['train', 'light', 'recovery', 'rest'];
function worst(a: Verdict, b: Verdict): Verdict {
  return ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b;
}

export type ReadinessColor = 'green' | 'orange' | 'red';

export function readinessScore(r: Readiness, refHR?: number): { total: number; color: ReadinessColor; why: string } {
  const items = [r.sleep, r.fatigue, r.soreness, r.stress, r.pain];
  const total = items.reduce((a, b) => a + b, 0);
  const p = PARAMS.readiness;
  const hrHigh = refHR != null && r.restingHR != null && r.restingHR > refHR + p.restingHRDeltaRed;
  if (total > p.orangeMax || items.includes(5) || hrHigh) {
    const why = hrHigh
      ? `FC de repos ${r.restingHR} bpm, plus de ${p.restingHRDeltaRed} au-dessus de ta référence`
      : items.includes(5)
        ? 'un item du questionnaire à 5/5'
        : `score de forme ${total}/25`;
    return { total, color: 'red', why };
  }
  if (total > p.greenMax || items.includes(4))
    return { total, color: 'orange', why: items.includes(4) ? 'un item du questionnaire à 4/5' : `score de forme ${total}/25` };
  return { total, color: 'green', why: `score de forme ${total}/25` };
}

/** Séance arrêtée par un signal d'alerte, reprise pas encore validée (règles 1 et 2). */
export function stopLockActive(data: AppData): boolean {
  const l = data.stopLock;
  return !!l && !(l.symptomsGone && l.medicalOk);
}

export function concussionActive(data: AppData): boolean {
  const c = data.concussion;
  return !!c && !(c.symptomsGone && c.medicalOk);
}

/** Nombre de séances maison avec bloc haut du corps dans la semaine (lundi → date exclue). */
export function upperSessionsThisWeek(data: AppData, date: ISODate): number {
  const mon = mondayOf(date);
  return data.sessions.filter((s) => s.upper && s.date >= mon && s.date < date).length;
}

/** Le bloc haut du corps est-il autorisé ce jour-là ? (programme.md §10) */
export function upperAllowedOn(data: AppData, date: ISODate): { ok: boolean; why?: string } {
  const p = data.profile!;
  if (kineOn(data, date)) return { ok: false, why: 'jour de kiné : pas de bloc haut du corps' };
  const yesterday = addDays(date, -1);
  const clubYesterday = data.club.some((k) => k.date === yesterday) || clubExpected(data, yesterday);
  if (clubYesterday) return { ok: false, why: `lendemain de ${sportOf(p)} : pas de bloc haut du corps` };
  if (upperSessionsThisWeek(data, date) >= PARAMS.shoulder.maxUpperSessionsPerWeek)
    return { ok: false, why: `déjà ${PARAMS.shoulder.maxUpperSessionsPerWeek} séances haut du corps cette semaine` };
  return { ok: true };
}

export function decideDay(data: AppData, date: ISODate, r: Readiness, plannedLoad = 0): DailyDecision {
  const profile = data.profile!;
  const reasons: string[] = [];
  let verdict: Verdict = 'train';
  const excluded = new Set<Zone>();
  let noHigh = false;
  let noHeadRisk = false;
  let offerRest = false;
  let referral: string | undefined;
  let tierDown = false;

  // Signal d'alerte lors d'une séance précédente (règles 1 et 2) : aucune séance avant la validation de la reprise
  if (stopLockActive(data)) {
    verdict = 'rest';
    reasons.push(`Séance arrêtée le ${frDate(data.stopLock!.since)} (« ${data.stopLock!.signal} ») : pas d’entraînement tant que les symptômes n’ont pas disparu et qu’un professionnel de santé n’a pas validé la reprise.`);
  }

  // Maladie (règle 5)
  if (r.illness === 'belowNeck') {
    verdict = 'rest';
    reasons.push('Fièvre ou symptômes sous le cou : repos complet aujourd’hui (règle de sécurité 5).');
  } else if (r.illness === 'aboveNeck') {
    verdict = worst(verdict, 'light');
    noHigh = true;
    reasons.push('Symptômes au-dessus du cou seulement : séance légère possible, sans intervalles intenses.');
  }

  // Commotion (règle 4)
  if (concussionActive(data)) {
    noHigh = true;
    noHeadRisk = true;
    reasons.push('Coup à la tête signalé : pas d’intensité haute ni d’exercice à réaction rapide tant que les symptômes et l’avis médical ne sont pas validés (règle 4).');
  }

  // Dépistage (règle 3) et bilan cardiaque (revue PH)
  if (data.screening?.anyYes && !data.screening.medicalClearance) {
    noHigh = true;
    reasons.push('Dépistage avec une réponse « oui » sans avis médical : intensité modérée uniquement.');
  }
  if (!profile.cardiacCheckDone) noHigh = true;

  // Questionnaire (§8)
  const score = readinessScore(r, profile.restingHR);
  if (score.color === 'red') {
    verdict = worst(verdict, 'recovery');
    offerRest = true;
    reasons.push(`Forme au rouge (${score.why}) : récupération active 20 min ou repos. Le repos compte comme une réussite.`);
  } else if (score.color === 'orange') {
    verdict = worst(verdict, 'light');
    reasons.push(`Forme à l’orange (${score.why}) : séance allégée (une série de moins, cardio modéré).`);
  }

  // Douleur par zone
  // Questionnaire noté de 1 à 5 : 4 ou 5 → zone exclue (équivaut à ≥ 4/10 sur l'échelle de la règle 6)
  if (r.painZone && r.pain >= 4) {
    excluded.add(r.painZone);
    reasons.push(`Douleur marquée (${r.pain}/5) : exercices sollicitant la zone « ${zoneLabel(r.painZone)} » remplacés. Suivi sur 72 h.`);
  }
  for (const ev of data.pains) {
    if (ev.resolvedOn) continue;
    const age = diffDays(date, ev.date);
    if (ev.intensity >= PARAMS.readiness.painExcludeThreshold && age * 24 <= PARAMS.readiness.painFollowUpHours) {
      if (!excluded.has(ev.zone)) reasons.push(`Douleur ${ev.intensity}/10 signalée le ${ev.date} (zone « ${zoneLabel(ev.zone)} ») : zone ménagée pendant 72 h.`);
      excluded.add(ev.zone);
    }
    if (age * 24 > PARAMS.readiness.painFollowUpHours && r.painZone === ev.zone && r.pain >= 3) {
      referral = `La douleur « ${zoneLabel(ev.zone)} » dure depuis plus de 72 h : arrête les exercices qui la sollicitent et consulte un médecin ou ton kiné (règle de sécurité 1).`;
      excluded.add(ev.zone);
    }
  }

  // Épaule en reprise ce matin (seuil du kiné : strictement moins de 3/10)
  const shoulderZoneHurts = r.painZone != null && SHOULDERS.includes(r.painZone) && r.pain >= PARAMS.readiness.painZoneThreshold;
  if ((r.shoulderPain ?? 0) >= PARAMS.pain.upperStopAt || shoulderZoneHurts) {
    SHOULDERS.forEach((z) => excluded.add(z));
    reasons.push(r.shoulderPain != null && r.shoulderPain >= PARAMS.pain.upperStopAt
      ? `Épaule à ${r.shoulderPain}/10 ce matin (seuil du kiné : moins de 3) : pas de haut du corps aujourd’hui.`
      : `Douleur à l’épaule ce matin (${r.pain}/5) : pas de haut du corps aujourd’hui.`);
  }

  // Épaule : douleur du lendemain (§10)
  if (r.shoulderBackToBaseline === false) {
    tierDown = true;
    SHOULDERS.forEach((z) => excluded.add(z));
    reasons.push('Épaule plus douloureuse que d’habitude ce matin : pas de haut du corps aujourd’hui, palier abaissé d’un cran pour la semaine.');
  }

  // Règle 6, 2e partie, toutes zones : douleur de la veille pas revenue à son niveau habituel
  for (const z of Object.keys(r.zonesBackToBaseline ?? {}) as Zone[]) {
    if (r.zonesBackToBaseline![z] !== false) continue;
    if (SHOULDERS.includes(z)) {
      SHOULDERS.forEach((s) => excluded.add(s));
      if (z === profile.rehabShoulder) tierDown = true;
    } else excluded.add(z);
    reasons.push(`Douleur « ${zoneLabel(z)} » plus forte ce matin qu’avant la séance d’hier : exercices qui la sollicitent remplacés aujourd’hui, et l’exercice en cause redescend d’une variante (règle de sécurité 6). Si elle dure plus de 72 h, consulte.`);
  }

  // Sport en club (§4)
  const yesterday = addDays(date, -1);
  const clubY = data.club.filter((k) => k.date === yesterday);
  if (clubY.some((k) => k.sparring || k.rpe >= PARAMS.load.clubHardRPE)) {
    verdict = worst(verdict, 'recovery');
    reasons.push(`${sportOf(profile)} intense ou avec sparring hier : mobilité ou récupération active seulement.`);
  }

  // Veille d'un club avec combat ou sparring (§4) : seulement si le profil l'indique (decisions.md, 2026-12-13)
  if (profile.clubCombat && clubExpected(data, addDays(date, 1))) {
    verdict = worst(verdict, 'light');
    reasons.push(`${sportOf(profile)} avec combat demain : pas de séance intense la veille, séance allégée.`);
  }

  // Pas plus de 2 jours d'intensité haute consécutifs
  const high1 = dayLoad(data, yesterday, PARAMS.load.highIntensityRPE).high;
  const high2 = dayLoad(data, addDays(date, -2), PARAMS.load.highIntensityRPE).high;
  if (high1 && high2) {
    verdict = worst(verdict, 'light');
    reasons.push('Deux jours d’intensité haute d’affilée (sport en club compris) : séance allégée aujourd’hui.');
  }

  // Charge hebdo +10 % max (§7)
  const chronic = chronicWeeklyAverage(data, addDays(date, -1));
  if (chronic && plannedLoad > 0) {
    const week = rollingWeekLoad(data, addDays(date, -1)) - dayLoad(data, addDays(date, -7)).total + plannedLoad;
    if (week > chronic * (1 + PARAMS.load.weeklyIncreaseMax)) {
      verdict = worst(verdict, 'light');
      reasons.push(`Charge des 7 derniers jours au-dessus de +${Math.round(PARAMS.load.weeklyIncreaseMax * 100)} % de ta moyenne des 4 semaines : séance allégée.`);
      const missed = clubMissedWindows(data, addDays(date, -1));
      if (missed > PARAMS.load.clubMissedWeeksExcludedMax)
        reasons.push(`${missed} semaines sans ${sportOf(profile)} récemment : reprise progressive, tes séances redeviennent normales au fil des semaines.`);
    }
  }

  // Épaule : placement
  const up = upperAllowedOn(data, date);
  const allowUpper = up.ok && !SHOULDERS.some((z) => excluded.has(z)) && verdict !== 'recovery' && verdict !== 'rest';

  // Séance de club annulée : la récupération proposée à la place reste facultative
  if (clubSkipped(data, date)) offerRest = true;

  if (verdict === 'rest') offerRest = true;
  return { verdict, reasons, excludedZones: [...excluded], allowUpper, noHighIntensity: noHigh, noHeadRisk, offerRest, referral, tierDown };
}

export const SHOULDERS: Zone[] = ['epaule_droite', 'epaule_gauche'];

export function sportOf(p: Profile): string {
  return p.sportName?.trim() || 'sport en club';
}

export const ZONE_LABELS: Record<Zone, string> = {
  epaule_droite: 'épaule droite',
  epaule_gauche: 'épaule gauche',
  cou: 'cou',
  poignets: 'poignets',
  dos_lombaires: 'bas du dos',
  hanche: 'hanche',
  genou: 'genou',
  cheville: 'cheville',
  autre: 'autre',
};

export function zoneLabel(z: Zone): string {
  return ZONE_LABELS[z];
}
