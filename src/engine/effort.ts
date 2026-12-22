// Échelle d'effort perçu (0 à 10) : repères affichés partout où l'effort se note.
// 5-6 = modéré et 7-8 = intense avec le test de la parole : CDC, « How to Measure Physical Activity Intensity » (2025-12-04).
// Repères de parole des autres lignes : extrapolation [H].
// Les mots gardent l'ancrage d'origine de l'appli (5 moyen, 7 difficile) : les notes déjà saisies gardent leur sens.
// Attention : l'échelle de Foster met d'autres mots sur les mêmes chiffres (5 = dur, 7 = très dur).

export interface EffortBand { from: number; to: number; label: string; talk: string }

export const EFFORT_BANDS: EffortBand[] = [
  { from: 0, to: 0, label: 'Repos', talk: 'aucun effort' },
  { from: 1, to: 2, label: 'Très facile', talk: 'tu peux chanter' },
  { from: 3, to: 4, label: 'Facile', talk: 'tu parles sans gêne' },
  { from: 5, to: 6, label: 'Moyen', talk: 'tu parles, sans pouvoir chanter' },
  { from: 7, to: 8, label: 'Difficile', talk: 'tu dis quelques mots' },
  { from: 9, to: 10, label: 'Maximal', talk: 'tu ne peux plus parler' },
];

/** Effort d'une SÉRIE selon les répétitions en réserve (Helms et al., 2016). Ne donne pas à lui seul la note de la séance. */
export const RESERVE_TO_EFFORT: { reserve: string; effort: string }[] = [
  { reserve: '4 à 6', effort: '5 à 6' },
  { reserve: '3', effort: '7' },
  { reserve: '2', effort: '8' },
  { reserve: '1', effort: '9' },
  { reserve: '0', effort: '10' },
];

export function effortBand(rpe: number): EffortBand | undefined {
  return EFFORT_BANDS.find((b) => rpe >= b.from && rpe <= b.to);
}
