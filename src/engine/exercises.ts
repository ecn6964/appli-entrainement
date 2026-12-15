// Bibliothèque d'exercices (données versionnées).
// Aucun saut, aucun travail au-dessus de la tête, aucune frappe explosive :
// voir programme.md §10 (exclusions pendant une reprise d'épaule).

import type { Exercise } from './types';

export const LIBRARY_VERSION = 3;

const knee: Exercise[] = [
  { id: 'kb1', name: 'Assis-debout sur chaise', family: 'knee', track: 'bi', level: 1, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 12], secPerRep: 3, cue: 'Pieds largeur de hanches, se lever sans élan, s’asseoir lentement.', zones: ['genou'] },
  { id: 'kb2', name: 'Squat au poids du corps', family: 'knee', track: 'bi', level: 2, mainMuscle: 'quadriceps', mode: 'reps', reps: [10, 15], secPerRep: 3, cue: 'Talons au sol, genoux dans l’axe des pieds, dos long.', zones: ['genou'] },
  { id: 'kb3', name: 'Squat tempo 3-1-1', family: 'knee', track: 'bi', level: 3, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 12], secPerRep: 5, cue: '3 s pour descendre, 1 s en bas, remonter en 1 s.', zones: ['genou'] },
  { id: 'kb4', name: 'Squat avec pause 2 s en bas', family: 'knee', track: 'bi', level: 4, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 12], secPerRep: 5, cue: 'Pause immobile en bas, sans rebond.', zones: ['genou'] },
  { id: 'kb5', name: 'Squat et demi', family: 'knee', track: 'bi', level: 5, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 10], secPerRep: 6, cue: 'Descendre, remonter à mi-course, redescendre, puis se relever.', zones: ['genou'] },
  { id: 'kb6', name: 'Squat tempo 4-2-1', family: 'knee', track: 'bi', level: 6, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 10], secPerRep: 7, cue: '4 s de descente, 2 s de pause, montée contrôlée.', zones: ['genou'] },
  { id: 'ku1', name: 'Fente arrière avec appui sur chaise', family: 'knee', track: 'uni', level: 1, mainMuscle: 'quadriceps', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 3, cue: 'Une main sur la chaise, genou arrière vers le sol, buste droit.', zones: ['genou'] },
  { id: 'ku2', name: 'Fente arrière alternée', family: 'knee', track: 'uni', level: 2, mainMuscle: 'quadriceps', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 3, cue: 'Grand pas en arrière, genou avant au-dessus du pied.', zones: ['genou'] },
  { id: 'ku3', name: 'Fente statique (split squat)', family: 'knee', track: 'uni', level: 3, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 12], perSide: true, secPerRep: 3, cue: 'Pieds fixes, descendre à la verticale, poids sur la jambe avant.', zones: ['genou'] },
  { id: 'ku4', name: 'Fente arrière tempo 3 s', family: 'knee', track: 'uni', level: 4, mainMuscle: 'quadriceps', mode: 'reps', reps: [8, 10], perSide: true, secPerRep: 5, cue: 'Descente en 3 s, genou arrière frôle le sol.', zones: ['genou'] },
  { id: 'ku5', name: 'Squat bulgare (pied arrière sur chaise)', family: 'knee', track: 'uni', level: 5, mainMuscle: 'quadriceps', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 4, cue: 'Pied arrière posé, descendre droit, genou avant stable.', zones: ['genou'] },
  { id: 'ku6', name: 'Squat bulgare tempo 3 s', family: 'knee', track: 'uni', level: 6, mainMuscle: 'quadriceps', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 6, cue: 'Descente en 3 s, pause 1 s, montée contrôlée.', zones: ['genou'] },
];

const hip: Exercise[] = [
  { id: 'hb1', name: 'Pont fessier', family: 'hip', track: 'bi', level: 1, mainMuscle: 'fessiers', mode: 'reps', reps: [10, 15], secPerRep: 3, cue: 'Serrer les fessiers en haut, ne pas creuser le bas du dos.', zones: ['dos_lombaires'] },
  { id: 'hb2', name: 'Pont fessier pause 3 s', family: 'hip', track: 'bi', level: 2, mainMuscle: 'fessiers', mode: 'reps', reps: [8, 12], secPerRep: 5, cue: 'Tenir 3 s en haut, bassin horizontal.', zones: ['dos_lombaires'] },
  { id: 'hb3', name: 'Pont pieds surélevés', family: 'hip', track: 'bi', level: 3, mainMuscle: 'fessiers', mode: 'reps', reps: [10, 12], secPerRep: 4, cue: 'Talons sur une chaise basse ou une marche, monter le bassin.', zones: ['dos_lombaires'] },
  { id: 'hb4', name: 'Hip thrust, dos sur le canapé', family: 'hip', track: 'bi', level: 4, mainMuscle: 'fessiers', mode: 'reps', reps: [10, 15], secPerRep: 3, cue: 'Haut du dos sur le canapé, menton rentré, hanches à l’horizontale.', zones: ['dos_lombaires'] },
  { id: 'hb5', name: 'Hip thrust pause 3 s', family: 'hip', track: 'bi', level: 5, mainMuscle: 'fessiers', mode: 'reps', reps: [8, 12], secPerRep: 5, cue: 'Pause de 3 s en haut, côtes basses.', zones: ['dos_lombaires'] },
  { id: 'hb6', name: 'Hip thrust tempo 3-3', family: 'hip', track: 'bi', level: 6, mainMuscle: 'fessiers', mode: 'reps', reps: [8, 12], secPerRep: 7, cue: 'Monter, tenir 3 s, redescendre en 3 s.', zones: ['dos_lombaires'] },
  { id: 'hu1', name: 'Pont avec marche alternée', family: 'hip', track: 'uni', level: 1, mainMuscle: 'fessiers', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 3, cue: 'En pont, décoller un pied puis l’autre sans que le bassin bouge.', zones: ['dos_lombaires'] },
  { id: 'hu2', name: 'Pont unilatéral, amplitude réduite', family: 'hip', track: 'uni', level: 2, mainMuscle: 'fessiers', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 3, cue: 'Une jambe tendue en l’air, monter à mi-hauteur, bassin droit.', zones: ['dos_lombaires'] },
  { id: 'hu3', name: 'Pont unilatéral', family: 'hip', track: 'uni', level: 3, mainMuscle: 'fessiers', mode: 'reps', reps: [8, 12], perSide: true, secPerRep: 3, cue: 'Bassin horizontal, pousser dans le talon.', zones: ['dos_lombaires'] },
  { id: 'hu4', name: 'Pont unilatéral pause 3 s', family: 'hip', track: 'uni', level: 4, mainMuscle: 'fessiers', mode: 'reps', reps: [8, 10], perSide: true, secPerRep: 5, cue: 'Tenir 3 s en haut sans laisser tomber la hanche libre.', zones: ['dos_lombaires'] },
  { id: 'hu5', name: 'Hip thrust unilatéral, dos sur le canapé', family: 'hip', track: 'uni', level: 5, mainMuscle: 'fessiers', mode: 'reps', reps: [8, 12], perSide: true, secPerRep: 4, cue: 'Une jambe, hanches à l’horizontale, menton rentré.', zones: ['dos_lombaires'] },
  { id: 'hu6', name: 'Soulevé de terre roumain sur une jambe', family: 'hip', track: 'uni', level: 6, mainMuscle: 'ischios', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 4, cue: 'Dos plat, la jambe libre recule pendant que le buste descend.', zones: ['dos_lombaires', 'cheville'] },
];

// Poussée : niveau plafonné par le palier de l'épaule (params.shoulder.pushLevelForTier).
const push: Exercise[] = [
  { id: 'p1', name: 'Poussée isométrique contre un mur', family: 'push', level: 1, mainMuscle: 'pectoraux', mode: 'time', seconds: 20, cue: 'Bras sous l’épaule, pousser le mur à 30 % de ton effort, respirer.', zones: ['epaule_droite', 'epaule_gauche'], upper: true },
  { id: 'p2', name: 'Pompes contre un mur', family: 'push', level: 2, mainMuscle: 'pectoraux', mode: 'reps', reps: [10, 15], secPerRep: 4, cue: '3 s pour descendre, coudes à 45° du corps.', zones: ['epaule_droite', 'epaule_gauche'], upper: true },
  { id: 'p3', name: 'Pompes inclinées sur table ou plan de travail', family: 'push', level: 3, mainMuscle: 'pectoraux', mode: 'reps', reps: [8, 12], secPerRep: 4, cue: 'Corps gainé en planche, 3 s en descente, coudes à 45°.', zones: ['epaule_droite', 'epaule_gauche', 'poignets'], upper: true },
  { id: 'p4', name: 'Pompes inclinées sur chaise ou marche', family: 'push', level: 4, mainMuscle: 'pectoraux', mode: 'reps', reps: [8, 12], secPerRep: 4, cue: 'Chaise calée contre le mur, 3 s en descente.', zones: ['epaule_droite', 'epaule_gauche', 'poignets'], upper: true },
  { id: 'p5', name: 'Pompes sur les genoux, lentes', family: 'push', level: 5, mainMuscle: 'pectoraux', mode: 'reps', reps: [8, 12], secPerRep: 4, cue: 'Sur poings ou poignées, 3 s en descente, garde 3 répétitions en réserve.', zones: ['epaule_droite', 'epaule_gauche', 'poignets'], upper: true },
  { id: 'p6', name: 'Pompes complètes, lentes', family: 'push', level: 6, mainMuscle: 'pectoraux', mode: 'reps', reps: [6, 10], secPerRep: 4, cue: 'Sur poings ou poignées, 3 s en descente, jamais jusqu’à l’échec.', zones: ['epaule_droite', 'epaule_gauche', 'poignets'], upper: true },
];

const pull: Exercise[] = [
  { id: 'r1', name: 'Rotation externe à la bande légère', family: 'pull', level: 1, mainMuscle: 'coiffe', mode: 'reps', reps: [12, 15], perSide: true, secPerRep: 3, cue: 'Coude collé au corps, avant-bras qui s’ouvre lentement vers l’extérieur.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true, needsAnchor: true },
  { id: 'r2', name: 'Tirage horizontal, bande légère', family: 'pull', level: 2, mainMuscle: 'dos', mode: 'reps', reps: [12, 15], secPerRep: 3, cue: 'Tirer les coudes vers l’arrière, omoplates serrées, épaules basses.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true, needsAnchor: true },
  { id: 'r3', name: 'Tirage horizontal, bande moyenne', family: 'pull', level: 3, mainMuscle: 'dos', mode: 'reps', reps: [10, 15], secPerRep: 3, cue: 'Pause 1 s coudes en arrière, retour lent.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true, needsAnchor: true },
  { id: 'r4', name: 'Tirage unilatéral à la bande', family: 'pull', level: 4, mainMuscle: 'dos', mode: 'reps', reps: [10, 12], perSide: true, secPerRep: 3, cue: 'Buste fixe, pas de rotation, coude près du corps.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true, needsAnchor: true },
  { id: 'r5', name: 'Tirage de haut en bas à la bande, bras sous l’épaule', family: 'pull', level: 5, mainMuscle: 'dos', mode: 'reps', reps: [10, 12], secPerRep: 3, cue: 'Ancrage à hauteur de poitrine, tirer vers les hanches, épaules basses.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true, needsAnchor: true },
  // Sans bande : tirage peu dosable (programme.md §1.2). Solution de repli.
  { id: 'r0', name: 'Rétraction des omoplates allongé sur le ventre (W)', family: 'pull', level: 1, mainMuscle: 'dos', mode: 'reps', reps: [10, 15], secPerRep: 4, cue: 'Coudes près du corps, serrer les omoplates 2 s, front posé.', zones: ['epaule_droite', 'epaule_gauche'], upper: true },
];

const scap: Exercise[] = [
  { id: 's1', name: 'Rétraction des omoplates debout', family: 'scap', level: 1, mainMuscle: 'coiffe', mode: 'reps', reps: [12, 15], secPerRep: 3, cue: 'Bras le long du corps, serrer les omoplates 2 s, épaules basses.', zones: ['epaule_droite', 'epaule_gauche'], upper: true },
  { id: 's2', name: 'Rotation externe à la bande légère', family: 'scap', level: 2, mainMuscle: 'coiffe', mode: 'reps', reps: [12, 15], perSide: true, secPerRep: 3, cue: 'Coude collé au corps, ouverture lente.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true, needsAnchor: true },
  { id: 's3', name: 'Écarté à la bande, bras à hauteur de poitrine', family: 'scap', level: 3, mainMuscle: 'coiffe', mode: 'reps', reps: [12, 15], secPerRep: 3, cue: 'Bras tendus sous l’épaule, ouvrir en serrant les omoplates.', zones: ['epaule_droite', 'epaule_gauche'], upper: true, needsBand: true },
];

const coreFront: Exercise[] = [
  { id: 'cf1', name: 'Dead bug, jambes seules', family: 'coreFront', level: 1, mainMuscle: 'abdominaux', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 3, cue: 'Dos plaqué au sol, bras vers le plafond, descendre une jambe lentement. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
  { id: 'cf2', name: 'Dead bug, jambe tendue', family: 'coreFront', level: 2, mainMuscle: 'abdominaux', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 4, cue: 'Bas du dos collé au sol pendant que la jambe s’allonge. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
  { id: 'cf3', name: 'Planche sur les avant-bras', family: 'coreFront', level: 3, mainMuscle: 'abdominaux', mode: 'time', seconds: 30, cue: 'Coudes sous les épaules, fessiers serrés, arrêt au premier creux du dos. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
  { id: 'cf4', name: 'Planche sur les avant-bras', family: 'coreFront', level: 4, mainMuscle: 'abdominaux', mode: 'time', seconds: 45, cue: 'Respirer, corps en ligne droite, arrêt au premier creux du dos. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
  { id: 'cf5', name: 'Planche avant-bras, lever de jambe alterné', family: 'coreFront', level: 5, mainMuscle: 'abdominaux', mode: 'time', seconds: 40, cue: 'Lever une jambe 2 s sans que le bassin tourne. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
  { id: 'cf6', name: 'Planche avant-bras, petits glissements', family: 'coreFront', level: 6, mainMuscle: 'abdominaux', mode: 'time', seconds: 40, cue: 'Avancer et reculer le corps de 5 cm sur les avant-bras, dos fixe. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
];

const coreLat: Exercise[] = [
  { id: 'cl1', name: 'Planche latérale sur les genoux', family: 'coreLat', level: 1, mainMuscle: 'obliques', mode: 'time', seconds: 20, perSide: true, cue: 'Coude sous l’épaule. Côté de l’épaule en reprise seulement si douleur ≤ 2.', zones: ['epaule_droite', 'epaule_gauche'] },
  { id: 'cl2', name: 'Planche latérale sur les genoux', family: 'coreLat', level: 2, mainMuscle: 'obliques', mode: 'time', seconds: 30, perSide: true, cue: 'Bassin haut, corps aligné. Côté de l’épaule en reprise seulement si douleur ≤ 2.', zones: ['epaule_droite', 'epaule_gauche'] },
  { id: 'cl3', name: 'Planche latérale', family: 'coreLat', level: 3, mainMuscle: 'obliques', mode: 'time', seconds: 20, perSide: true, cue: 'Pieds décalés, bassin haut. Côté de l’épaule en reprise seulement si douleur ≤ 2.', zones: ['epaule_droite', 'epaule_gauche'] },
  { id: 'cl4', name: 'Planche latérale', family: 'coreLat', level: 4, mainMuscle: 'obliques', mode: 'time', seconds: 30, perSide: true, cue: 'Corps en ligne, respiration calme.', zones: ['epaule_droite', 'epaule_gauche'] },
  { id: 'cl5', name: 'Pallof press à la bande', family: 'coreLat', level: 5, mainMuscle: 'obliques', mode: 'reps', reps: [8, 12], perSide: true, secPerRep: 4, cue: 'Bande à hauteur de poitrine, tendre les bras devant sans tourner le buste.', zones: ['epaule_droite', 'epaule_gauche'], needsBand: true, needsAnchor: true },
  { id: 'cl6', name: 'Planche latérale, jambe levée', family: 'coreLat', level: 6, mainMuscle: 'obliques', mode: 'time', seconds: 25, perSide: true, cue: 'Jambe du dessus levée, bassin qui ne descend pas.', zones: ['epaule_droite', 'epaule_gauche'] },
  // Repli sans appui sur l'épaule
  { id: 'cl0', name: 'Bird dog, jambes seules', family: 'coreLat', level: 1, mainMuscle: 'obliques', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 4, cue: 'À quatre pattes, tendre une jambe en arrière sans que le bassin tourne. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: ['dos_lombaires'] },
];

// Gainage arrière (programme.md §5.1) : aucun bras levé tant que le kiné n'a pas autorisé l'élévation avant.
// À partir du niveau 2, appui sur les mains : exclu les jours où l'épaule est ménagée (retour au niveau 1, à plat ventre).
const SHOULDERS_HANDS: Exercise['zones'] = ['dos_lombaires', 'poignets', 'epaule_droite', 'epaule_gauche'];
const coreBack: Exercise[] = [
  { id: 'cb1', name: 'Extension de hanche alternée à plat ventre', family: 'coreBack', level: 1, mainMuscle: 'lombaires', mode: 'reps', reps: [8, 12], perSide: true, secPerRep: 3, cue: 'Front sur un coussin, bras le long du corps. Lever une jambe tendue de 10 cm, 2 s en haut, sans cambrer.', zones: ['dos_lombaires'] },
  { id: 'cb2', name: 'Bird dog, jambes seules', family: 'coreBack', level: 2, mainMuscle: 'lombaires', mode: 'reps', reps: [6, 10], perSide: true, secPerRep: 3, cue: 'À quatre pattes, mains sous les épaules. Tendre une jambe en arrière sans que le bassin tourne ni que le dos se creuse. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: SHOULDERS_HANDS },
  { id: 'cb3', name: 'Bird dog, jambes seules, pause 5 s', family: 'coreBack', level: 3, mainMuscle: 'lombaires', mode: 'reps', reps: [6, 8], perSide: true, secPerRep: 7, cue: 'Jambe tendue tenue 5 s, bassin immobile, respirer. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: SHOULDERS_HANDS },
  { id: 'cb4', name: 'Bird dog, jambes seules, genoux décollés', family: 'coreBack', level: 4, mainMuscle: 'lombaires', mode: 'reps', reps: [6, 8], perSide: true, secPerRep: 5, cue: 'Genoux décollés de 2 cm. Tendre une jambe en arrière, l’autre genou reste en l’air, dos fixe. Bas du ventre légèrement rentré, sans bloquer la respiration.', zones: SHOULDERS_HANDS },
];

// Ischios en flexion du genou (programme.md §5.1) : en chaussettes sur le parquet, ou talons sur une serviette.
const hams: Exercise[] = [
  { id: 'hm1', name: 'Pont tenu, talons éloignés', family: 'hams', level: 1, mainMuscle: 'ischios', mode: 'time', seconds: 20, cue: 'Talons loin des fesses, monter le bassin et tenir sans cambrer. Une crampe : on arrête.', zones: ['dos_lombaires', 'genou'] },
  { id: 'hm2', name: 'Glissé de talons, descente seule', family: 'hams', level: 2, mainMuscle: 'ischios', mode: 'reps', reps: [5, 8], secPerRep: 6, cue: 'En pont, glisser les talons vers l’avant en 4 s, poser le bassin, ramener les pieds sans charge. Une crampe : on arrête.', zones: ['dos_lombaires', 'genou'] },
  { id: 'hm3', name: 'Glissé de talons aller-retour, mi-amplitude', family: 'hams', level: 3, mainMuscle: 'ischios', mode: 'reps', reps: [6, 10], secPerRep: 4, cue: 'Bassin haut, talons qui glissent à mi-course puis reviennent.', zones: ['dos_lombaires', 'genou'] },
  { id: 'hm4', name: 'Glissé de talons aller-retour', family: 'hams', level: 4, mainMuscle: 'ischios', mode: 'reps', reps: [6, 10], secPerRep: 4, cue: 'Bassin haut pendant tout l’aller-retour, sans cambrer.', zones: ['dos_lombaires', 'genou'] },
  { id: 'hm5', name: 'Glissé de talons tempo 3-1-1', family: 'hams', level: 5, mainMuscle: 'ischios', mode: 'reps', reps: [8, 10], secPerRep: 5, cue: '3 s pour allonger les jambes, 1 s de pause, retour en 1 s.', zones: ['dos_lombaires', 'genou'] },
  { id: 'hm6', name: 'Glissé de talon sur une jambe, descente seule', family: 'hams', level: 6, mainMuscle: 'ischios', mode: 'reps', reps: [5, 8], perSide: true, secPerRep: 6, cue: 'Une jambe en l’air, l’autre talon glisse en 4 s, bassin droit.', zones: ['dos_lombaires', 'genou'] },
];

const agility: Exercise[] = [
  { id: 'a1', name: 'Équilibre sur une jambe', family: 'agility', level: 1, mainMuscle: 'coordination', mode: 'time', seconds: 30, perSide: true, cue: 'En chaussures, près d’un appui, regard fixe.', zones: ['cheville'] },
  { id: 'a2', name: 'Équilibre sur une jambe, tête qui tourne', family: 'agility', level: 2, mainMuscle: 'coordination', mode: 'time', seconds: 30, perSide: true, cue: 'Tourner lentement la tête à droite et à gauche sans perdre l’appui.', zones: ['cheville'] },
  { id: 'a3', name: 'Appuis rapides sur place', family: 'agility', level: 3, mainMuscle: 'coordination', mode: 'time', seconds: 20, cue: 'Petits appuis rapides sur l’avant des pieds, en garde, sans sauter.', zones: ['cheville', 'genou'] },
  { id: 'a4', name: 'Pas chassés sur 2 m', family: 'agility', level: 4, mainMuscle: 'coordination', mode: 'time', seconds: 20, cue: 'En garde, pieds qui ne se croisent pas, aller-retour sur 2 m.', zones: ['cheville', 'genou'] },
  { id: 'a5', name: 'Carré de 1 m : toucher les coins dans l’ordre', family: 'agility', level: 5, mainMuscle: 'coordination', mode: 'time', seconds: 20, cue: 'Appuis propres avant la vitesse, revenir au centre à chaque fois.', zones: ['cheville', 'genou'] },
  { id: 'a6', name: 'Réaction : suivre la flèche affichée', family: 'agility', level: 6, mainMuscle: 'coordination', mode: 'time', seconds: 20, cue: 'Un pas dans la direction de la flèche, retour en garde.', zones: ['cheville', 'genou'], reaction: true, headRisk: true },
];

const cardio: Exercise[] = [
  { id: 'c1', name: 'Marche active sur place', family: 'cardio', level: 1, mainMuscle: 'cardio', mode: 'time', seconds: 20, cue: 'Genoux à mi-hauteur, bras qui accompagnent, bras sous l’épaule.', zones: [] },
  { id: 'c2', name: 'Montées de genoux marchées', family: 'cardio', level: 2, mainMuscle: 'cardio', mode: 'time', seconds: 20, cue: 'Genou à hauteur de hanche, sans sauter.', zones: ['genou'] },
  { id: 'c3', name: 'Montées de genoux rythmées', family: 'cardio', level: 3, mainMuscle: 'cardio', mode: 'time', seconds: 20, cue: 'Rythme soutenu, un pied toujours au sol.', zones: ['genou'] },
  { id: 'c4', name: 'Déplacements en garde (sans frappe)', family: 'cardio', level: 4, mainMuscle: 'cardio', mode: 'time', seconds: 20, cue: 'Avant, arrière, côtés, garde haute, sans frappes explosives.', zones: ['genou', 'cheville'] },
  { id: 'c5', name: 'Pas écartés rapides, bras bas', family: 'cardio', level: 5, mainMuscle: 'cardio', mode: 'time', seconds: 20, cue: 'Écarter un pied puis l’autre, bras sous l’épaule, sans saut.', zones: ['genou'] },
  { id: 'c6', name: 'Montées de genoux rapides sans saut', family: 'cardio', level: 6, mainMuscle: 'cardio', mode: 'time', seconds: 20, cue: 'Vite mais un pied au sol, buste droit.', zones: ['genou'] },
];

export const WARMUP: Exercise[] = [
  { id: 'w1', name: 'Marche sur place, bras relâchés', family: 'warmup', level: 1, mainMuscle: 'cardio', mode: 'time', seconds: 45, cue: 'Monter doucement le rythme.', zones: [] },
  { id: 'w2', name: 'Cercles de hanches', family: 'warmup', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 30, cue: 'Grands cercles lents, dans les deux sens.', zones: [] },
  { id: 'w3', name: 'Dos rond, dos creux à quatre pattes', family: 'warmup', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 45, cue: 'Mouvement lent, vertèbre par vertèbre.', zones: [] },
  { id: 'w4', name: 'Ouverture thoracique sur le côté', family: 'warmup', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 60, perSide: true, cue: 'Allongé sur le côté, ouvrir le bras du dessus sans forcer l’épaule.', zones: [] },
  // Activation du transverse (programme.md §3, decisions.md 2026-12-15) : sur le dos, aucune charge sur l'épaule.
  { id: 'w8', name: 'Respiration, ventre rentré', family: 'warmup', level: 1, mainMuscle: 'abdominaux', mode: 'time', seconds: 45, cue: 'Sur le dos, genoux pliés. Expirer lentement en rentrant doucement le bas du ventre, tenir 5 s sans bloquer la respiration, bassin immobile. 6 à 8 fois.', zones: [] },
  { id: 'w5', name: 'Pont fessier lent (activation)', family: 'warmup', level: 1, mainMuscle: 'fessiers', mode: 'time', seconds: 45, cue: '10 ponts lents, serrer en haut.', zones: [] },
  { id: 'w6', name: 'Rétraction des omoplates', family: 'warmup', level: 1, mainMuscle: 'coiffe', mode: 'time', seconds: 30, cue: 'Bras le long du corps, serrer 2 s, relâcher.', zones: [] },
  { id: 'w7', name: 'Montées de genoux progressives', family: 'warmup', level: 1, mainMuscle: 'cardio', mode: 'time', seconds: 45, cue: 'De la marche vers un rythme modéré, sans sauter.', zones: [] },
];

export const COOLDOWN: Exercise[] = [
  { id: 'd1', name: 'Étirement des fléchisseurs de hanche', family: 'cooldown', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 45, perSide: true, cue: 'Genou au sol, bassin vers l’avant, sans cambrer.', zones: [] },
  { id: 'd2', name: 'Flexion avant assis', family: 'cooldown', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 45, cue: 'Jambes tendues, dos long, respirer.', zones: [] },
  { id: 'd3', name: 'Mollets contre le mur', family: 'cooldown', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 30, perSide: true, cue: 'Talon arrière au sol, genou tendu.', zones: [] },
  { id: 'd4', name: 'Respiration lente', family: 'cooldown', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 60, cue: 'Inspirer 4 s, expirer 6 s.', zones: [] },
  { id: 'd5', name: 'Squat profond tenu, appui sur un meuble', family: 'cooldown', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 45, cue: 'Talons au sol si possible, sans douleur.', zones: [] },
  { id: 'd6', name: 'Cheville genou-mur', family: 'cooldown', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 30, perSide: true, cue: 'Genou vers le mur, talon au sol.', zones: [] },
];

export const RECOVERY: Exercise[] = [
  { id: 'v1', name: 'Marche sur place ou dans le logement', family: 'recovery', level: 1, mainMuscle: 'cardio', mode: 'time', seconds: 240, cue: 'Rythme facile, tu peux parler.', zones: [] },
  { id: 'v2', name: 'Dos rond, dos creux', family: 'recovery', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 120, cue: 'Lent et ample.', zones: [] },
  { id: 'v3', name: 'Ouverture thoracique sur le côté', family: 'recovery', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 60, perSide: true, cue: 'Sans forcer les épaules.', zones: [] },
  { id: 'v4', name: 'Cercles de hanches et de chevilles', family: 'recovery', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 120, cue: 'Dans les deux sens.', zones: [] },
  { id: 'v5', name: 'Pont fessier lent', family: 'recovery', level: 1, mainMuscle: 'fessiers', mode: 'time', seconds: 120, cue: 'Sans effort, pour mobiliser.', zones: [] },
  { id: 'v6', name: 'Étirement des fléchisseurs de hanche', family: 'recovery', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 60, perSide: true, cue: 'Doux, respiration lente.', zones: [] },
  { id: 'v7', name: 'Cheville genou-mur', family: 'recovery', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 60, perSide: true, cue: 'Doux.', zones: [] },
  { id: 'v8', name: 'Respiration allongé', family: 'recovery', level: 1, mainMuscle: 'mobilite', mode: 'time', seconds: 240, cue: 'Inspirer 4 s, expirer 6 s.', zones: [] },
];

export const LIBRARY: Exercise[] = [...knee, ...hip, ...push, ...pull, ...scap, ...coreFront, ...coreLat, ...coreBack, ...hams, ...agility, ...cardio];

export const ALL_EXERCISES: Exercise[] = [...LIBRARY, ...WARMUP, ...COOLDOWN, ...RECOVERY];

export function byId(id: string): Exercise | undefined {
  return ALL_EXERCISES.find((e) => e.id === id);
}
