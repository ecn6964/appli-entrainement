// Règle de sécurité 6, 2e partie : « la douleur doit revenir au niveau de base le lendemain, sinon la charge baisse ».
// Étendue à toutes les zones le 2026-12-13 (decisions.md). Avant, seule l'épaule était revérifiée.
//
// Le lendemain d'une séance où une douleur a été notée (pendant un exercice ou au bilan), le questionnaire
// demande, pour chaque zone : « comme avant la séance » ou « plus douloureuse ».
// Plus douloureuse → la zone est ménagée aujourd'hui (decision.ts) et l'exercice en cause redescend d'une variante
// (ou l'épaule en reprise d'un palier). Appliqué une seule fois par jour, même si le questionnaire est refait.

import { addDays } from './dates';
import { byId } from './exercises';
import { PARAMS } from './params';
import { familyLabel, resetAfterRegression } from './progress';
import type { AppData, Family, ISODate, Levels, Readiness, Zone } from './types';

const SHOULDERS: Zone[] = ['epaule_droite', 'epaule_gauche'];

/** La question « tes épaules après la séance haut du corps d'hier » est posée (séance avec haut du corps la veille). */
export function shoulderCheckNeeded(data: AppData, date: ISODate): boolean {
  const y = addDays(date, -1);
  return data.sessions.some((s) => s.date === y && s.upper);
}

/** Zones à revérifier ce matin : douleur notée la veille, hors épaules déjà couvertes par la question épaule. */
export function zonesToCheck(data: AppData, date: ISODate): Zone[] {
  const y = addDays(date, -1);
  const zones: Zone[] = [];
  for (const p of data.pains) if (p.date === y && p.intensity >= PARAMS.pain.nextDayCheckMin && !zones.includes(p.zone)) zones.push(p.zone);
  return shoulderCheckNeeded(data, date) ? zones.filter((z) => !SHOULDERS.includes(z)) : zones;
}

/** Zones déclarées « plus douloureuses » ce matin. */
export function worseZones(r: Readiness): Zone[] {
  return Object.entries(r.zonesBackToBaseline ?? {}).filter(([, ok]) => ok === false).map(([z]) => z as Zone);
}

/** Familles des exercices qui ont déclenché la douleur de la veille dans cette zone (hors haut du corps, géré par le palier). */
function culpritFamilies(data: AppData, date: ISODate, zone: Zone): Family[] {
  const y = addDays(date, -1);
  const out: Family[] = [];
  for (const p of data.pains) {
    if (p.date !== y || p.zone !== zone || !p.exerciseId) continue;
    const e = byId(p.exerciseId);
    if (!e || e.upper || !(e.family in PARAMS.defaultLevels)) continue;
    if (!out.includes(e.family as Family)) out.push(e.family as Family);
  }
  return out;
}

/**
 * À appeler à l'enregistrement du questionnaire, avant de l'ajouter aux données.
 * Baisse la charge si une douleur n'est pas revenue à son niveau habituel : palier épaule −1, variante −1.
 * Ne s'applique qu'une fois par jour et par zone (un questionnaire refait ne baisse pas deux fois).
 */
export function applyMorningChecks(data: AppData, r: Readiness): { data: AppData; changes: string[] } {
  const earlier = data.readiness.filter((x) => x.date === r.date);
  const already = (z: Zone) => earlier.some((x) => x.zonesBackToBaseline?.[z] === false);
  const changes: string[] = [];
  let profile = data.profile!;

  // Épaule en reprise : question épaule, ou zone de l'épaule en reprise déclarée plus douloureuse
  const rehab = profile.rehabShoulder;
  const shoulderWorse = r.shoulderBackToBaseline === false || (!!rehab && r.zonesBackToBaseline?.[rehab] === false);
  const shoulderAlready = earlier.some((x) => x.shoulderBackToBaseline === false || (!!rehab && x.zonesBackToBaseline?.[rehab] === false));
  if (shoulderWorse && !shoulderAlready && profile.shoulderTier > 1) {
    changes.push(`Épaule : palier ${profile.shoulderTier} → ${profile.shoulderTier - 1}.`);
    profile = { ...profile, shoulderTier: profile.shoulderTier - 1, shoulderTierChangedOn: r.date };
  }

  const before = data.levels ?? (PARAMS.defaultLevels as Levels);
  const levels = { ...before };
  for (const z of worseZones(r)) {
    if (already(z)) continue;
    for (const f of culpritFamilies(data, r.date, z)) {
      if (levels[f] < before[f] || levels[f] <= 1) continue;
      levels[f] -= 1;
      changes.push(`${familyLabel(f)} : douleur pas revenue à la normale, niveau ${before[f]} → ${levels[f]}.`);
    }
  }
  const lowered = (Object.keys(levels) as Family[]).some((f) => levels[f] < before[f]);
  const progress = lowered ? resetAfterRegression(data.progress ?? {}, before, levels, r.date) : data.progress;
  return { data: { ...data, profile, levels: lowered ? levels : data.levels, progress }, changes };
}
