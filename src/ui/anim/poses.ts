// Animations schématiques des exercices : un personnage en traits passe d'une position A à une position B.
// Elles montrent le mouvement général, pas tous les détails techniques : la consigne écrite reste la référence.
// Repère : viewBox 0 0 200 200, sol à y = 180. Vue de profil (tête à droite) sauf mention « face ».

export type Pt = [number, number];
export interface Pose {
  h: Pt; n: Pt; p: Pt; m?: Pt;
  e1: Pt; w1: Pt; e2: Pt; w2: Pt;
  k1: Pt; a1: Pt; k2: Pt; a2: Pt;
}
export type Prop =
  | { kind: 'chair'; x: number; y: number; w: number }
  | { kind: 'wall'; x: number }
  | { kind: 'box'; x: number; y: number; w: number; h: number }
  | { kind: 'band'; from: Pt };

export interface Anim {
  a: Pose;
  b: Pose;
  /** Durée d'un aller-retour (s) si l'exercice n'a pas de tempo. */
  period: number;
  props?: Prop[];
  /** Vue de face : pas de pieds dessinés vers l'avant. */
  front?: boolean;
}

const STAND: Pose = {
  h: [100, 40], n: [100, 56], p: [100, 106],
  e1: [102, 80], w1: [104, 104], e2: [98, 80], w2: [96, 104],
  k1: [101, 143], a1: [100, 180], k2: [99, 143], a2: [99, 180],
};
const P = (base: Pose, o: Partial<Pose>): Pose => ({ ...base, ...o });
function shift(pose: Pose, dx: number, dy = 0): Pose {
  const out = { ...pose } as Record<string, Pt>;
  for (const k of Object.keys(out)) out[k] = [out[k][0] + dx, out[k][1] + dy];
  return out as unknown as Pose;
}

// --- Jambes
const squatTop = P(STAND, { e1: [110, 76], w1: [124, 86], e2: [108, 77], w2: [122, 87] });
const squatBottom: Pose = { h: [110, 72], n: [102, 86], p: [78, 128], e1: [116, 92], w1: [136, 92], e2: [114, 93], w2: [134, 93], k1: [112, 146], a1: [100, 180], k2: [110, 147], a2: [99, 180] };
const lungeBottom: Pose = { h: [100, 62], n: [100, 78], p: [100, 128], e1: [100, 102], w1: [101, 124], e2: [99, 102], w2: [98, 124], k1: [122, 142], a1: [120, 180], k2: [86, 172], a2: [64, 178] };
const splitTop: Pose = P(STAND, { p: [100, 108], k1: [114, 142], a1: [122, 180], k2: [88, 144], a2: [68, 178] });
const splitBottom: Pose = P(lungeBottom, { a1: [122, 180], k1: [124, 146], a2: [68, 178], k2: [84, 172] });
const bulgTop: Pose = P(STAND, { p: [100, 108], k1: [112, 142], a1: [120, 180], k2: [80, 135], a2: [58, 148] });
const bulgBottom: Pose = P(bulgTop, { h: [102, 66], n: [100, 82], p: [96, 132], e1: [100, 106], w1: [101, 128], e2: [99, 106], w2: [98, 128], k1: [122, 148], k2: [78, 165] });

// --- Hanches (allongé sur le dos, tête à gauche)
const bridgeDown: Pose = { h: [38, 166], n: [55, 172], p: [105, 172], e1: [75, 176], w1: [95, 177], e2: [74, 177], w2: [94, 178], k1: [135, 142], a1: [150, 178], k2: [133, 143], a2: [148, 178] };
const bridgeUp: Pose = P(bridgeDown, { p: [105, 146] });
const sbDown = P(bridgeDown, { k2: [133, 160], a2: [162, 150] });
const sbUp = P(bridgeUp, { k2: [135, 143], a2: [165, 138] });
const feDown = P(bridgeDown, { k1: [138, 132], a1: [156, 158], k2: [136, 133], a2: [154, 158] });
const feUp = P(feDown, { p: [105, 140] });
const htDown: Pose = { h: [30, 132], n: [48, 145], p: [90, 172], e1: [40, 152], w1: [30, 154], e2: [42, 153], w2: [32, 155], k1: [128, 146], a1: [135, 180], k2: [126, 147], a2: [133, 180] };
const htUp = P(htDown, { p: [90, 147] });
const shtDown = P(htDown, { k2: [126, 162], a2: [160, 152] });
const shtUp = P(htUp, { k2: [128, 146], a2: [164, 144] });
const rdlTop = P(STAND, { k2: [97, 145], a2: [94, 172] });
const rdlBottom: Pose = { h: [152, 92], n: [138, 98], p: [100, 108], e1: [138, 118], w1: [138, 138], e2: [136, 118], w2: [136, 138], k1: [103, 144], a1: [100, 180], k2: [70, 104], a2: [42, 102] };

// --- Poussée
const puTop: Pose = { h: [152, 128], n: [140, 140], p: [88, 150], e1: [140, 160], w1: [140, 180], e2: [138, 160], w2: [138, 180], k1: [62, 163], a1: [36, 174], k2: [62, 164], a2: [36, 175] };
const puBottom: Pose = { h: [150, 160], n: [138, 166], p: [88, 168], e1: [122, 158], w1: [140, 180], e2: [120, 159], w2: [138, 180], k1: [62, 172], a1: [36, 176], k2: [62, 173], a2: [36, 177] };
const pkTop = P(puTop, { p: [95, 158], k1: [72, 178], a1: [50, 162], k2: [72, 178], a2: [50, 163] });
const pkBottom = P(puBottom, { p: [95, 172], k1: [72, 178], a1: [50, 162], k2: [72, 178], a2: [50, 163] });
const inclTop: Pose = { h: [144, 92], n: [132, 100], p: [90, 138], e1: [142, 110], w1: [150, 120], e2: [140, 111], w2: [148, 120], k1: [72, 160], a1: [55, 180], k2: [72, 161], a2: [55, 180] };
const inclBottom = P(inclTop, { h: [155, 108], n: [143, 114], e1: [132, 124], e2: [130, 125] });
const chairTop: Pose = { h: [144, 110], n: [132, 118], p: [88, 150], e1: [142, 129], w1: [150, 140], e2: [140, 130], w2: [148, 140], k1: [68, 166], a1: [48, 180], k2: [68, 167], a2: [48, 180] };
const chairBottom = P(chairTop, { h: [155, 129], n: [143, 134], p: [90, 158], e1: [130, 144], e2: [128, 145], k1: [68, 170], k2: [68, 171] });
const wallOut: Pose = { h: [138, 58], n: [128, 70], p: [115, 120], e1: [146, 75], w1: [163, 80], e2: [145, 76], w2: [162, 81], k1: [107, 150], a1: [100, 180], k2: [106, 151], a2: [99, 180] };
const wallIn = P(wallOut, { h: [156, 64], n: [145, 74], p: [122, 122], e1: [150, 90], e2: [149, 91], k1: [110, 151], k2: [109, 152] });

// --- Tirage et omoplates
const rowStance = P(STAND, { h: [96, 40], n: [96, 56], p: [92, 106], k1: [98, 143], a1: [96, 180], k2: [96, 143], a2: [95, 180] });
const rowOut = P(rowStance, { e1: [118, 84], w1: [140, 88], e2: [116, 85], w2: [138, 89] });
const rowIn = P(rowStance, { e1: [80, 90], w1: [100, 88], e2: [82, 91], w2: [102, 89] });
const rowUniIn = P(rowOut, { e1: [80, 90], w1: [100, 88] });
const hlOut = P(rowStance, { e1: [116, 72], w1: [138, 70], e2: [114, 73], w2: [136, 71] });
const hlIn = P(rowStance, { e1: [98, 88], w1: [104, 106], e2: [96, 89], w2: [102, 107] });
const FRONT: Pose = { h: [100, 40], n: [100, 56], p: [100, 106], e1: [118, 82], w1: [120, 106], e2: [82, 82], w2: [80, 106], k1: [108, 143], a1: [110, 180], k2: [92, 143], a2: [90, 180] };
const erIn = P(FRONT, { w1: [104, 92] });
const erOut = P(FRONT, { w1: [142, 90] });
const paIn = P(FRONT, { e1: [118, 70], w1: [106, 68], e2: [82, 70], w2: [94, 68] });
const paOut = P(FRONT, { e1: [130, 68], w1: [152, 68], e2: [70, 68], w2: [48, 68] });
const scapA = P(STAND, { e1: [102, 82], w1: [118, 90], e2: [100, 83], w2: [116, 91] });
const scapB = P(STAND, { n: [102, 56], h: [101, 40], e1: [93, 84], w1: [109, 92], e2: [91, 85], w2: [107, 93] });
const proneA: Pose = { h: [152, 168], n: [136, 172], p: [86, 172], e1: [124, 178], w1: [142, 176], e2: [123, 178], w2: [141, 177], k1: [60, 174], a1: [34, 176], k2: [60, 175], a2: [34, 177] };
const proneB = P(proneA, { h: [152, 164], e1: [118, 162], w1: [136, 164], e2: [117, 163], w2: [135, 165] });

// --- Gainage
const deadA: Pose = { h: [38, 166], n: [55, 172], p: [108, 172], e1: [58, 145], w1: [60, 118], e2: [57, 146], w2: [59, 119], k1: [110, 140], a1: [136, 140], k2: [111, 141], a2: [137, 141] };
const deadB = P(deadA, { k2: [140, 162], a2: [172, 170] });
const plankA: Pose = { h: [153, 146], n: [140, 152], p: [86, 158], e1: [140, 178], w1: [162, 178], e2: [138, 178], w2: [160, 178], k1: [60, 167], a1: [34, 176], k2: [60, 168], a2: [34, 177] };
const plankB = P(plankA, { n: [140, 151], p: [86, 157] });
const plankLeg = P(plankA, { k2: [62, 160], a2: [38, 150] });
const sawB = P(shift(plankA, -7), { e1: [140, 178], w1: [162, 178], e2: [138, 178], w2: [160, 178] });
const sideA: Pose = { h: [162, 140], n: [150, 150], p: [100, 174], e1: [150, 178], w1: [170, 178], e2: [128, 154], w2: [108, 160], k1: [70, 175], a1: [40, 177], k2: [70, 174], a2: [40, 175] };
const sideB = P(sideA, { p: [100, 156], e2: [128, 140], w2: [108, 144], k1: [70, 168], k2: [70, 167] });
const sideLeg = P(sideB, { k2: [70, 148], a2: [40, 138] });
const sideKA = P(sideA, { p: [110, 174], k1: [80, 176], a1: [55, 165], k2: [80, 175], a2: [55, 164] });
const sideKB = P(sideKA, { p: [112, 160], e2: [130, 142], w2: [112, 148] });
const pallofA = P(rowStance, { e1: [108, 92], w1: [112, 80], e2: [106, 93], w2: [110, 81] });
const pallofB = P(rowStance, { e1: [122, 80], w1: [142, 80], e2: [120, 81], w2: [140, 81] });
const quadA: Pose = { h: [150, 126], n: [138, 134], p: [86, 134], m: [112, 134], e1: [138, 156], w1: [138, 178], e2: [136, 156], w2: [136, 178], k1: [86, 178], a1: [56, 178], k2: [85, 178], a2: [55, 178] };
const birdB = P(quadA, { k2: [60, 130], a2: [32, 128] });
const catA = P(quadA, { m: [112, 120], h: [150, 142] });
const cowB = P(quadA, { m: [112, 146], h: [152, 120] });

// Gainage arrière (à plat ventre, tête à droite, bras le long du corps ; à quatre pattes)
const proneArmsDown = P(proneA, { e1: [110, 177], w1: [92, 177], e2: [109, 178], w2: [91, 178] });
const proneLegUp = P(proneArmsDown, { k2: [60, 170], a2: [34, 160] });
const hoverA = P(quadA, { p: [86, 128], m: [112, 129], k1: [86, 172], k2: [85, 172] });
const hoverB = P(hoverA, { k2: [60, 126], a2: [32, 124] });

// Ischios (allongé sur le dos, tête à gauche)
const hamHoldA = P(bridgeDown, { p: [105, 154], k1: [140, 152], a1: [172, 178], k2: [138, 153], a2: [170, 178] });
const hamHoldB = P(hamHoldA, { p: [105, 151] });
const slideOut: Pose = P(bridgeDown, { p: [105, 162], k1: [146, 166], a1: [184, 178], k2: [145, 167], a2: [183, 178] });
const slideUniIn = P(bridgeUp, { k2: [135, 143], a2: [165, 138] });
const slideUniOut = P(slideOut, { k2: [140, 150], a2: [172, 140] });

// --- Agilité et cardio
const balA = P(STAND, { k2: [114, 122], a2: [108, 150] });
const balB = P(balA, { n: [102, 56], h: [102, 40] });
const balHeadB = P(balA, { h: [106, 40] });
const guard: Pose = { h: [102, 44], n: [100, 60], p: [98, 108], e1: [114, 80], w1: [120, 62], e2: [110, 82], w2: [116, 64], k1: [104, 144], a1: [102, 180], k2: [94, 144], a2: [92, 180] };
const qfA = P(guard, { k1: [106, 138], a1: [104, 168] });
const qfB = P(guard, { k2: [96, 138], a2: [94, 168] });
const fGuard: Pose = { h: [100, 44], n: [100, 60], p: [100, 108], e1: [112, 80], w1: [108, 62], e2: [88, 80], w2: [92, 62], k1: [114, 143], a1: [120, 180], k2: [86, 143], a2: [80, 180] };
const shufB = shift(P(fGuard, { k1: [108, 143], a1: [108, 180], k2: [92, 143], a2: [92, 180] }), 22);
const marchA = P(STAND, { k1: [116, 122], a1: [110, 152], e2: [108, 78], w2: [116, 96], e1: [94, 80], w1: [88, 100] });
const marchB = P(STAND, { k2: [116, 122], a2: [110, 152], e1: [108, 78], w1: [116, 96], e2: [94, 80], w2: [88, 100] });
const jackA = P(FRONT, { a1: [106, 180], k1: [104, 143], a2: [94, 180], k2: [96, 143], w1: [110, 104], e1: [108, 80], w2: [90, 104], e2: [92, 80] });
const jackB = P(FRONT, { a1: [130, 180], k1: [118, 143], e1: [122, 76], w1: [142, 94], e2: [78, 76], w2: [58, 94] });

// --- Mobilité et étirements
const hipCircA = P(FRONT, { e1: [120, 84], w1: [110, 104], e2: [80, 84], w2: [90, 104] });
const hipCircB = P(hipCircA, { p: [112, 106], w1: [122, 104], w2: [102, 104] });
const obA: Pose = { h: [160, 160], n: [145, 168], p: [95, 170], e1: [146, 148], w1: [146, 128], e2: [148, 150], w2: [148, 130], k1: [80, 148], a1: [58, 160], k2: [82, 150], a2: [60, 162] };
const obB = P(obA, { e2: [132, 152], w2: [116, 142] });
const hfA: Pose = { h: [96, 62], n: [96, 78], p: [96, 128], e1: [100, 100], w1: [108, 120], e2: [98, 100], w2: [106, 120], k1: [124, 146], a1: [124, 180], k2: [80, 178], a2: [56, 178] };
const hfB = P(hfA, { h: [102, 66], n: [102, 82], p: [104, 132], e1: [106, 104], w1: [114, 124], e2: [104, 104], w2: [112, 124] });
const ffA: Pose = { h: [70, 112], n: [70, 128], p: [70, 174], e1: [80, 150], w1: [95, 165], e2: [78, 151], w2: [93, 166], k1: [115, 172], a1: [160, 176], k2: [115, 173], a2: [160, 177] };
const ffB = P(ffA, { h: [126, 150], n: [110, 152], e1: [135, 165], w1: [155, 172], e2: [133, 166], w2: [153, 173] });
const calfA: Pose = { h: [142, 66], n: [132, 78], p: [110, 120], e1: [150, 82], w1: [168, 80], e2: [149, 83], w2: [167, 81], k1: [128, 148], a1: [132, 180], k2: [96, 150], a2: [80, 180] };
const calfB = P(calfA, { h: [150, 70], n: [140, 82], p: [118, 122], k1: [136, 148] });
const breathA = STAND;
const breathB = P(STAND, { n: [100, 54], h: [100, 38] });
const kwA: Pose = P(STAND, { p: [108, 112], k1: [132, 144], a1: [130, 180], k2: [96, 145], a2: [84, 180], n: [106, 62], h: [106, 46] });
const kwB = P(kwA, { k1: [150, 140], p: [116, 114], n: [112, 64], h: [112, 48] });

const CHAIR_BEHIND: Prop = { kind: 'chair', x: 50, y: 134, w: 34 };

export const ANIMS: Record<string, Anim> = {
  squat: { a: squatTop, b: squatBottom, period: 3 },
  chairSquat: { a: squatTop, b: P(squatBottom, { p: [74, 132] }), period: 3, props: [CHAIR_BEHIND] },
  lunge: { a: STAND, b: lungeBottom, period: 3 },
  lungeChair: { a: P(STAND, { e2: [112, 82], w2: [126, 98] }), b: P(lungeBottom, { e2: [112, 100], w2: [128, 108] }), period: 3, props: [{ kind: 'chair', x: 124, y: 108, w: 30 }] },
  splitSquat: { a: splitTop, b: splitBottom, period: 3 },
  bulgarian: { a: bulgTop, b: bulgBottom, period: 3.5, props: [{ kind: 'chair', x: 34, y: 148, w: 30 }] },
  bridge: { a: bridgeDown, b: bridgeUp, period: 3 },
  singleBridge: { a: sbDown, b: sbUp, period: 3 },
  feetElevated: { a: feDown, b: feUp, period: 3, props: [{ kind: 'box', x: 144, y: 158, w: 28, h: 22 }] },
  hipThrust: { a: htDown, b: htUp, period: 3, props: [{ kind: 'box', x: 10, y: 138, w: 44, h: 42 }] },
  singleHipThrust: { a: shtDown, b: shtUp, period: 3, props: [{ kind: 'box', x: 10, y: 138, w: 44, h: 42 }] },
  rdl: { a: rdlTop, b: rdlBottom, period: 4 },
  pushupFull: { a: puTop, b: puBottom, period: 4 },
  pushupKnee: { a: pkTop, b: pkBottom, period: 4 },
  pushupIncline: { a: inclTop, b: inclBottom, period: 4, props: [{ kind: 'box', x: 140, y: 120, w: 40, h: 60 }] },
  pushupChair: { a: chairTop, b: chairBottom, period: 4, props: [{ kind: 'box', x: 142, y: 140, w: 34, h: 40 }] },
  pushupWall: { a: wallOut, b: wallIn, period: 4, props: [{ kind: 'wall', x: 166 }] },
  isoWall: { a: wallOut, b: P(wallOut, { n: [130, 70] }), period: 4, props: [{ kind: 'wall', x: 166 }] },
  row: { a: rowOut, b: rowIn, period: 3, props: [{ kind: 'wall', x: 188 }, { kind: 'band', from: [186, 90] }] },
  rowUni: { a: rowOut, b: rowUniIn, period: 3, props: [{ kind: 'wall', x: 188 }, { kind: 'band', from: [186, 90] }] },
  rowHighLow: { a: hlOut, b: hlIn, period: 3, props: [{ kind: 'wall', x: 188 }, { kind: 'band', from: [186, 70] }] },
  externalRotation: { a: erIn, b: erOut, period: 3, front: true, props: [{ kind: 'wall', x: 12 }, { kind: 'band', from: [14, 92] }] },
  pullApart: { a: paIn, b: paOut, period: 3, front: true },
  scapRetract: { a: scapA, b: scapB, period: 3 },
  proneW: { a: proneA, b: proneB, period: 4 },
  deadBug: { a: deadA, b: deadB, period: 4 },
  plank: { a: plankA, b: plankB, period: 4 },
  plankLeg: { a: plankA, b: plankLeg, period: 4 },
  bodySaw: { a: plankA, b: sawB, period: 3 },
  sidePlank: { a: sideA, b: sideB, period: 5, front: true },
  sidePlankKnee: { a: sideKA, b: sideKB, period: 5, front: true },
  sidePlankLeg: { a: sideB, b: sideLeg, period: 4, front: true },
  pallof: { a: pallofA, b: pallofB, period: 4 },
  birdDog: { a: quadA, b: birdB, period: 4 },
  catCow: { a: catA, b: cowB, period: 5 },
  supineBreath: { a: bridgeDown, b: P(bridgeDown, { p: [105, 174], n: [55, 173] }), period: 5 },
  proneHipExt: { a: proneArmsDown, b: proneLegUp, period: 3 },
  birdDogPause: { a: quadA, b: birdB, period: 7 },
  birdDogHover: { a: hoverA, b: hoverB, period: 5 },
  hamBridgeHold: { a: hamHoldA, b: hamHoldB, period: 4 },
  heelSlide: { a: bridgeUp, b: slideOut, period: 4 },
  heelSlideUni: { a: slideUniIn, b: slideUniOut, period: 5 },
  balance: { a: balA, b: balB, period: 3 },
  balanceHead: { a: balA, b: balHeadB, period: 3 },
  quickFeet: { a: qfA, b: qfB, period: 0.5 },
  shuffle: { a: fGuard, b: shufB, period: 1.6, front: true },
  march: { a: marchA, b: marchB, period: 1.6 },
  marchSlow: { a: marchA, b: marchB, period: 2.4 },
  highKnees: { a: marchA, b: marchB, period: 0.8 },
  guardMove: { a: guard, b: shift(guard, 16), period: 1.4 },
  stepJack: { a: jackA, b: jackB, period: 1.2, front: true },
  hipCircles: { a: hipCircA, b: hipCircB, period: 2, front: true },
  openBook: { a: obA, b: obB, period: 5, front: true },
  hipFlexor: { a: hfA, b: hfB, period: 5 },
  forwardFold: { a: ffA, b: ffB, period: 6 },
  calfWall: { a: calfA, b: calfB, period: 5, props: [{ kind: 'wall', x: 172 }] },
  breathing: { a: breathA, b: breathB, period: 10 },
  deepSquat: { a: squatBottom, b: P(squatBottom, { p: [78, 132] }), period: 5 },
  kneeWall: { a: kwA, b: kwB, period: 4, props: [{ kind: 'wall', x: 158 }] },
};

/** Exercice → animation. Les exercices du kiné n'ont pas d'animation (il te les a montrés). */
export const ANIM_FOR: Record<string, keyof typeof ANIMS> = {
  kb1: 'chairSquat', kb2: 'squat', kb3: 'squat', kb4: 'squat', kb5: 'squat', kb6: 'squat',
  ku1: 'lungeChair', ku2: 'lunge', ku3: 'splitSquat', ku4: 'lunge', ku5: 'bulgarian', ku6: 'bulgarian',
  hb1: 'bridge', hb2: 'bridge', hb3: 'feetElevated', hb4: 'hipThrust', hb5: 'hipThrust', hb6: 'hipThrust',
  hu1: 'singleBridge', hu2: 'singleBridge', hu3: 'singleBridge', hu4: 'singleBridge', hu5: 'singleHipThrust', hu6: 'rdl',
  p1: 'isoWall', p2: 'pushupWall', p3: 'pushupIncline', p4: 'pushupChair', p5: 'pushupKnee', p6: 'pushupFull',
  r1: 'externalRotation', r2: 'row', r3: 'row', r4: 'rowUni', r5: 'rowHighLow', r0: 'proneW',
  s1: 'scapRetract', s2: 'externalRotation', s3: 'pullApart',
  cf1: 'deadBug', cf2: 'deadBug', cf3: 'plank', cf4: 'plank', cf5: 'plankLeg', cf6: 'bodySaw',
  cl1: 'sidePlankKnee', cl2: 'sidePlankKnee', cl3: 'sidePlank', cl4: 'sidePlank', cl5: 'pallof', cl6: 'sidePlankLeg', cl0: 'birdDog',
  cb1: 'proneHipExt', cb2: 'birdDog', cb3: 'birdDogPause', cb4: 'birdDogHover',
  hm1: 'hamBridgeHold', hm2: 'heelSlide', hm3: 'heelSlide', hm4: 'heelSlide', hm5: 'heelSlide', hm6: 'heelSlideUni',
  a1: 'balance', a2: 'balanceHead', a3: 'quickFeet', a4: 'shuffle', a5: 'shuffle', a6: 'quickFeet',
  c1: 'marchSlow', c2: 'march', c3: 'highKnees', c4: 'guardMove', c5: 'stepJack', c6: 'highKnees',
  w1: 'marchSlow', w2: 'hipCircles', w3: 'catCow', w4: 'openBook', w5: 'bridge', w6: 'scapRetract', w7: 'march', w8: 'supineBreath',
  d1: 'hipFlexor', d2: 'forwardFold', d3: 'calfWall', d4: 'breathing', d5: 'deepSquat', d6: 'kneeWall',
  v1: 'marchSlow', v2: 'catCow', v3: 'openBook', v4: 'hipCircles', v5: 'bridge', v6: 'hipFlexor', v7: 'kneeWall', v8: 'breathing',
};

export function animFor(exerciseId: string | undefined): Anim | null {
  if (!exerciseId) return null;
  // copies du retour au calme (ex. d1b6 → d1)
  const key = ANIM_FOR[exerciseId] ?? ANIM_FOR[exerciseId.replace(/b\d+$/, '')];
  return key ? ANIMS[key] : null;
}
