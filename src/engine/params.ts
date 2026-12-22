// Tous les seuils du programme, au même endroit.
// [H] = hypothèse à recaler sur 4 à 6 semaines de données réelles (programme.md).
// Modifier ici ne demande aucune autre modification du code.

import type { DayType, Family, Weekday } from './types';

export const PARAMS = {
  /** Questionnaire de forme (programme.md §8). Items de 1 à 5. */
  readiness: {
    greenMax: 12, // total ≤ 12 et aucun item à 5 → séance prévue
    orangeMax: 16, // 13 à 16 ou un item à 4 → séance allégée
    // ≥ 17 ou un item à 5 → récupération active ou repos
    restingHRDeltaRed: 7, // FC de repos > référence + 7 bpm → rouge
    painZoneThreshold: 3, // zone demandée si douleur ≥ 3
    painExcludeThreshold: 4, // exercices de la zone remplacés si ≥ 4
    painFollowUpHours: 72,
  },

  /** Douleur pendant l'exercice (règle de sécurité 6). Échelle 0-10. */
  pain: {
    continueMax: 3, // 0 à 3 : on continue
    regressMax: 5, // 4 à 5 : variante régressée ; au-delà : arrêt
    /** Haut du corps : seuil validé par le kiné, douleur strictement < 3. */
    upperStopAt: 3,
    /** Règle 6, 2e partie : toute douleur notée pendant ou après une séance (≥ ce seuil, sur 10) est revérifiée le lendemain matin. */
    nextDayCheckMin: 1,
  },

  /** Épaule en reprise (programme.md §10). */
  shoulder: {
    /** Palier de départ : 5 à volume réduit [H : à confirmer par le kiné]. */
    startTier: 5,
    maxUpperSessionsPerWeek: 2,
    /** Séries de poussée max : semaines 1-2, puis semaines suivantes. */
    pushSetsIntro: 2,
    pushSets: 3,
    weeksBeforeTierUp: 2,
    /** Séances de kiné annulées de suite à partir desquelles l'épaule ne progresse plus en variante [H] (decisions.md, 2026-12-22). */
    kineCancelledPause: 3,
    /** Palier → niveau max de la famille poussée et tirage. */
    pushLevelForTier: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 6 } as Record<number, number>,
    pullLevelForTier: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 } as Record<number, number>,
    /** Pas de variante plus dure que les pompes complètes pendant les 4 premières semaines. */
    pushMaxLevelFirstWeeks: 6,
  },

  /** Double progression (programme.md §5). */
  progression: {
    /** Nouvelle variante seulement à partir de la semaine 5 (bloc 1 = tolérance des tissus ; §10 : pas de nouvelle variante de poussée avant). */
    levelUpFromWeek: 5,
    /** Au moins 2 semaines entre deux changements de variante d'une même famille. */
    minDaysBetweenLevelUps: 14,
    /** Séance qui compte : douleur ≤ 2/10 (programme §5). */
    maxPain: 2,
    /** Exercices minutés : 3 crans de +5 s avant la variante suivante. */
    timeSteps: 3,
    timeStepSeconds: 5,
  },

  /** Décharge anticipée (programme.md §9) : 2 critères ou plus sur 7 jours. */
  earlyDeload: {
    minCriteria: 2,
    days: 7,
    orangeDays: 3,
    restingHRDelta: 5,
    restingHRDays: 3,
    badSleepDays: 3,
    painDays: 2,
    painMin10: 3,
    noMotivationDays: 3,
  },

  /** Plan hebdomadaire (programme.md §4). 0 = lundi. */
  weekPlan: {
    '3+1': { 0: 'lower', 1: 'upper', 2: 'none', 3: 'recovery', 4: 'none', 5: 'full', 6: 'rest' },
    // Vendredi : mobilité + cardio doux, car il précède la séance complète du samedi (decisions.md, 2026-12-13)
    '4+1': { 0: 'lower', 1: 'upper', 2: 'none', 3: 'recovery', 4: 'mobility', 5: 'full', 6: 'rest' },
  } as Record<string, Record<Weekday, DayType>>,
  minWeekFor4plus1: 5,

  /** Périodisation (programme.md §6). */
  cycle: {
    lengthWeeks: 12,
    introWeeks: [1, 2],
    deloadWeeks: [4, 8, 12],
    deloadVolumeFactor: 0.55, // −45 %
    /** Après une décharge anticipée : semaines normales complètes avant la décharge programmée suivante,
     *  puis une décharge toutes les `deloadEveryWeeks` semaines (règle 8 : au moins toutes les 4 à 6 semaines). */
    normalWeeksAfterEarlyDeload: 3,
    deloadEveryWeeks: 4,
  },

  /** Charge (programme.md §7). */
  load: {
    weeklyIncreaseMax: 0.1, // +10 % vs moyenne des 4 semaines précédentes
    chronicWeeks: 4,
    /** Semaines de décharge exclues de la moyenne : on remonte au plus jusqu'ici pour trouver 4 semaines. */
    chronicLookbackWeeks: 6,
    /** Semaines sans club (annulé) exclues de la moyenne, au plus, sur cette même période [H]. Au-delà, toutes comptent : reprise progressive. */
    clubMissedWeeksExcludedMax: 2,
    /** Effort conseillé à la première séance de club après un arrêt plus long [H]. */
    clubReturnMaxRPE: 5,
    clubHardRPE: 8, // lendemain d'un sport en club ≥ 8 ou avec sparring : récup seulement
    // Veille d'un club avec combat : séance allégée, seulement si « combat ou sparring au club » est coché dans le profil
    highIntensityRPE: 7, // séance ou sport en club ≥ 7 = intensité haute
    maxConsecutiveHigh: 2,
  },

  /** Séance (programme.md §3). Durées en minutes. */
  session: {
    minMinutes: 30,
    maxMinutes: 40,
    warmup: 6,
    recup: 2,
    agility: 2,
    cardio: 3,
    cooldownMin: 3,
    cooldownMax: 6,
    recovery: 20,
    /** Jour « mobilité + cardio doux » : cardio continu facile (niveau max, travail / récup en s, répétitions). */
    mobilityCardio: { maxLevel: 2, work: 120, rest: 30, reps: 4 },
    roundsNormal: 3,
    roundsLight: 2,
    roundsDeload: 2,
    restBetween: 20, // s entre exercices du circuit
    restRounds: 45, // s entre tours
    rir: { intro: 3, normal: 2, light: 3, deload: 3 } as Record<string, number>,
    plannedRPE: { intro: 6, normal: 7, light: 5, deload: 5, recovery: 3 } as Record<string, number>,
    /** Effort visé du jour « mobilité + cardio doux » (sous le seuil d'intensité haute). */
    mobilityRPE: 4,
    /** Intervalles cardio : travail, récup (s), nombre. */
    interval: { work: 20, rest: 40, reps: 3 },
    intervalModerateWork: 15,
  },

  /** Agilité (programme.md §1.6 et §2). */
  agility: {
    balanceMinForDirectionChanges: 10, // s yeux ouverts [H]
    levelCapIfPoorBalance: 2,
    levelCapIfSlippery: 4, // pas de changements de direction rapides sur sol glissant
    levelCapSmallSpace: 3, // moins de 4 m² : appuis sur place seulement
  },

  /** Correspondance tests → niveau de départ (1 à 6). Seuils [H], non standardisés. */
  testToLevel: {
    // niveau attribué si résultat ≥ seuil (lus dans l'ordre décroissant)
    squat60s: [[45, 5], [35, 4], [25, 3], [15, 2], [0, 1]],
    bridgeMin: [[25, 5], [20, 4], [15, 3], [8, 2], [0, 1]],
    plankSec: [[90, 5], [60, 4], [40, 3], [20, 2], [0, 1]],
    pushupsRIR3: [[10, 6], [1, 5], [0, 4]],
    bandRowRIR2: [[15, 4], [8, 3], [0, 2]],
    squareTouches: [[20, 5], [15, 4], [10, 3], [0, 2]],
    // FC 1 min après le step : plus bas = mieux
    stepHR1minMax: [[90, 4], [105, 3], [120, 2], [999, 1]],
  } as Record<string, [number, number][]>,
  asymmetryFlag: 0.15, // [H] écart > 15 % signalé

  /** Niveaux par défaut si les tests ne sont pas faits (dépistage « oui » sans avis médical). */
  defaultLevels: { knee: 2, hip: 2, push: 5, pull: 2, scap: 1, coreFront: 2, coreLat: 1, coreBack: 1, hams: 1, agility: 1, cardio: 1 } as Record<Family, number>,
  /** Ischios introduits ce nombre de jours après la première séance avec gainage arrière (règle 7, programme.md §5.1). */
  hamsAfterDays: 14,
  /** Gainage arrière : niveau maximal (pas de bras levé) et niveau maximal sous le palier d'épaule 3 (appui genoux décollés). */
  coreBack: { maxLevel: 4, maxLevelBelowTier3: 3 },

  /** Lecteur de séance. */
  player: {
    prepSeconds: 5, // annonce du prochain exercice
    switchSideSeconds: 5, // changement de côté gauche → droite
    endBeeps: 3, // bips des 3 dernières secondes
  },

  /** Rappel d'export (spec.md §2). */
  exportReminderDays: 14,
  /** « Plus tard » sur le rappel de sauvegarde : le reporte de N jours. */
  exportSnoozeDays: 7,
};

export type Params = typeof PARAMS;
