// Types du domaine. Aucune dépendance à l'interface ni au stockage.

/** Date locale au format AAAA-MM-JJ. */
export type ISODate = string;

/** 0 = lundi … 6 = dimanche. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Family =
  | 'knee' // genou-dominant (squat, fentes)
  | 'hip' // hanche-dominant (pont, charnière)
  | 'push' // poussée haut du corps
  | 'pull' // tirage haut du corps (bandes)
  | 'scap' // omoplates / rotateurs (accessoire de tirage)
  | 'coreFront' // gainage anti-extension
  | 'coreLat' // gainage latéral / anti-rotation
  | 'coreBack' // gainage arrière : lombaires, extension de hanche (programme.md §5.1)
  | 'hams' // ischios en flexion du genou (programme.md §5.1)
  | 'agility'
  | 'cardio';

export type Zone =
  | 'epaule_droite'
  | 'epaule_gauche'
  | 'cou'
  | 'poignets'
  | 'dos_lombaires'
  | 'hanche'
  | 'genou'
  | 'cheville'
  | 'autre';

export type Muscle =
  | 'quadriceps'
  | 'fessiers'
  | 'ischios'
  | 'mollets'
  | 'pectoraux'
  | 'dos'
  | 'coiffe'
  | 'abdominaux'
  | 'obliques'
  | 'lombaires'
  | 'cardio'
  | 'coordination'
  | 'mobilite';

export interface Exercise {
  id: string;
  name: string;
  family: Family | 'warmup' | 'cooldown' | 'recovery';
  /** Variante dans la famille : piste bilatérale ou unilatérale. */
  track?: 'bi' | 'uni';
  level: number; // 1 à 6
  mainMuscle: Muscle;
  mode: 'reps' | 'time';
  /** Répétitions cibles (bas, haut) ou secondes. */
  reps?: [number, number];
  seconds?: number;
  perSide?: boolean;
  /** Secondes estimées par répétition, pour le calcul de durée. */
  secPerRep?: number;
  cue: string; // consigne clé en une phrase
  /** Zones sollicitées : exclu si douleur ≥ 4 dans la zone. */
  zones: Zone[];
  /** Sollicite l'épaule (compte comme bloc haut du corps). */
  upper?: boolean;
  overhead?: boolean;
  jump?: boolean;
  needsBand?: boolean;
  needsAnchor?: boolean;
  /** Mouvements rapides de tête ou transitions au sol : exclu en cas de commotion. */
  headRisk?: boolean;
  /** Mode de réaction : l'écran affiche des directions aléatoires. */
  reaction?: boolean;
}

export type DayType =
  | 'lower' // bas du corps + tronc + agilité
  | 'upper' // force complète, dominante haut du corps (jambes légères)
  | 'full' // force complète + cardio
  | 'lowerLight' // jambes légères + cardio (remplace « haut du corps » quand l'épaule est ménagée)
  | 'mobility' // mobilité + cardio doux (vendredi du plan 4 + 1, veille de la séance complète)
  | 'recovery' // récupération active 20 min
  | 'rest'
  | 'none'; // rien de plus (kiné, sport en club)

export type PlanMode = '3+1' | '4+1';

export interface Equipment {
  bands: boolean;
  anchor: boolean;
  step: boolean; // marche stable de ~30 cm pour le test cardio
  mat: boolean;
}

export interface Profile {
  createdAt: ISODate;
  age: number;
  /** Jours de kiné (sollicitent l'épaule). */
  kineDays: Weekday[];
  /** Nom du sport pratiqué en club (affiché dans l'appli). */
  sportName: string;
  /** Épaule en reprise, si elle existe : règles de paliers renforcées. */
  rehabShoulder?: 'epaule_droite' | 'epaule_gauche';
  /** Jours de sport en club habituels. */
  clubDays: Weekday[];
  /** Le club comporte du combat ou du sparring : pas de séance intense la veille. Absent = non. */
  clubCombat?: boolean;
  equipment: Equipment;
  neighborsBelow: boolean;
  slipperyFloor: boolean;
  spaceM2: number;
  planMode: PlanMode;
  /** Date de début du cycle de 12 semaines (lundi). */
  cycleStart?: ISODate;
  /** Palier du haut du corps (1 à 5), voir programme.md §10. */
  shoulderTier: number;
  shoulderTierChangedOn?: ISODate;
  overheadAllowed: boolean;
  cardiacCheckDone: boolean;
  /** Exercices donnés par le kiné, intégrés tels quels à l'échauffement. */
  kineExercises: { name: string; minutes: number }[];
  /** FC de repos de référence (au réveil, couché). */
  restingHR?: number;
  injuriesNote: string;
}

export interface Screening {
  date: ISODate;
  answers: boolean[];
  anyYes: boolean;
  medicalClearance: boolean;
}

export type Levels = Record<Family, number>;

export interface TestResults {
  date: ISODate;
  pushupsRIR3?: number; // pompes lentes complètes jusqu'à RIR 3 ou douleur 2
  squat60s?: number;
  bridgeLeft?: number;
  bridgeRight?: number;
  plankSec?: number;
  bandRowRIR2?: number;
  stepHR1min?: number;
  balanceOpenLeft?: number;
  balanceOpenRight?: number;
  balanceClosedLeft?: number;
  balanceClosedRight?: number;
  squareTouches?: number;
  mobility?: { forwardFold?: string; deepSquat?: string; handsBehind?: string; kneeWallLeft?: number; kneeWallRight?: number };
  painDuringTest?: string;
}

export type Illness = 'none' | 'aboveNeck' | 'belowNeck';

export interface Readiness {
  date: ISODate;
  time: string; // HH:MM
  sleep: number; // 1 (excellent) à 5 (très mauvais)
  fatigue: number;
  soreness: number;
  stress: number;
  pain: number;
  painZone?: Zone;
  illness: Illness;
  restingHR?: number;
  /** Uniquement si la veille comportait un bloc haut du corps. */
  shoulderBackToBaseline?: boolean;
  /** Douleur de l'épaule en reprise ce matin, de 0 à 10 (échelle du kiné). Demandée les jours prévus avec haut du corps. */
  shoulderPain?: number;
  noMotivation?: boolean;
  /** Règle 6, 2e partie : zones douloureuses la veille, revenues (true) ou non (false) à leur niveau habituel ce matin. */
  zonesBackToBaseline?: Partial<Record<Zone, boolean>>;
}

export interface ClubLog {
  id: string;
  date: ISODate;
  minutes: number;
  rpe: number;
  sparring: boolean;
  headKnock: boolean;
  /** Date de la dernière correction. Absent = jamais corrigée. */
  editedOn?: ISODate;
}

/** Séance de club habituelle qui n'a pas eu lieu ce jour-là (rien à rattraper). */
export interface ClubSkip {
  date: ISODate;
}

/** Séance de kiné habituelle déplacée (ou annulée) une semaine donnée. */
export interface KineMove {
  /** Date de la séance de kiné habituelle. */
  date: ISODate;
  /** Nouveau jour, dans la même semaine. Absent : séance annulée. */
  to?: ISODate;
  /** Les séances maison des deux jours ont été échangées (décidé à l'enregistrement). */
  swap?: boolean;
}

export interface PainEvent {
  id: string;
  date: ISODate;
  zone: Zone;
  intensity: number; // 0 à 10
  exerciseId?: string;
  resolvedOn?: ISODate;
}

export interface SessionLog {
  id: string;
  date: ISODate;
  dayType: DayType;
  intensity: Intensity;
  plannedMinutes: number;
  actualMinutes: number;
  rpe: number;
  pain: number;
  painZone?: Zone;
  note?: string;
  upper: boolean;
  /** Arrêt par signal d'alerte. */
  stoppedBySignal?: string;
  tooHard: string[]; // ids d'exercices
  completed: boolean;
  /** Familles de force présentes dans la séance (introduction décalée des nouvelles familles). */
  families?: Family[];
}

export interface RestLog {
  date: ISODate;
  reason: string;
}

export interface ConcussionState {
  since: ISODate;
  symptomsGone: boolean;
  medicalOk: boolean;
  /** Séance de club qui a déclenché la restriction. Absent dans les données antérieures. */
  fromClubId?: string;
}

/** Séance arrêtée par un signal d'alerte : aucune séance tant que la reprise n'est pas validée (règles 1 et 2). */
export interface StopLock {
  since: ISODate;
  signal: string;
  symptomsGone: boolean;
  medicalOk: boolean;
}

/** Double progression (programme.md §5) : position dans la fourchette de répétitions, par famille. */
export interface FamilyProgress {
  /** 0 = bas de fourchette. +1 répétition (ou +5 s) par séance réussie. */
  step: number;
  /** Dernier changement de niveau (montée ou descente). */
  levelChangedOn?: ISODate;
}

/** Décharge anticipée déclenchée par les critères de programme.md §9. */
export interface Deload {
  start: ISODate;
  /** Dernier jour inclus (7 jours). */
  end: ISODate;
  reasons: string[];
  cancelledOn?: ISODate;
}

export interface AppData {
  schemaVersion: number;
  profile?: Profile;
  screening?: Screening;
  tests: TestResults[];
  levels?: Levels;
  readiness: Readiness[];
  sessions: SessionLog[];
  club: ClubLog[];
  /** Séances de club prévues mais non réalisées. Absent dans les fichiers antérieurs. */
  clubSkips?: ClubSkip[];
  /** Séances de kiné déplacées ou annulées. Absent dans les fichiers antérieurs. */
  kineMoves?: KineMove[];
  pains: PainEvent[];
  rests: RestLog[];
  concussion?: ConcussionState;
  /** Absent dans les fichiers antérieurs. */
  stopLock?: StopLock;
  progress?: Partial<Record<Family, FamilyProgress>>;
  deloads?: Deload[];
  lastExport?: ISODate;
  /** Rappel de sauvegarde reporté jusqu'à cette date (« Plus tard »). */
  backupReminderAfter?: ISODate;
}

export type Intensity = 'normal' | 'intro' | 'light' | 'deload' | 'recovery';

export interface PlannedItem {
  exercise: Exercise;
  /** Répétitions cibles ou secondes. */
  target: number;
  /** Nombre de tours max pour cet exercice (ex. poussée plafonnée). */
  maxRounds: number;
  heavy: boolean;
  /** Intervalles (agilité, cardio) : travail / récup (s) × répétitions. */
  interval?: { work: number; rest: number; reps: number };
}

export interface Block {
  key: 'warmup' | 'A' | 'recup' | 'B' | 'agicardio' | 'cooldown' | 'recovery';
  title: string;
  rounds: number;
  items: PlannedItem[];
  /** Repos entre exercices et entre tours (s). */
  restBetween: number;
  restRounds: number;
}

export type Verdict = 'train' | 'light' | 'recovery' | 'rest';

export interface DailyDecision {
  verdict: Verdict;
  reasons: string[];
  excludedZones: Zone[];
  allowUpper: boolean;
  noHighIntensity: boolean;
  noHeadRisk: boolean;
  /** Proposer le repos comme alternative (récup ou repos au choix). */
  offerRest: boolean;
  /** Message de renvoi vers un professionnel. */
  referral?: string;
  /** La douleur de l'épaule n'est pas revenue au niveau habituel : palier −1 pour la semaine. */
  tierDown?: boolean;
}

export interface GeneratedSession {
  date: ISODate;
  dayType: DayType;
  intensity: Intensity;
  week: number;
  blocks: Block[];
  estimatedMinutes: number;
  plannedRPE: number;
  rir: number;
  upper: boolean;
  reasons: string[];
}
