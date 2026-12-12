// Décharge anticipée (programme.md §9) : déclenchée si 2 critères ou plus sont présents sur 7 jours.
// La décharge dure 7 jours, elle est enregistrée (elle ne disparaît pas dès que les critères retombent),
// et ne s'annule qu'avec une confirmation explicite (spec.md §4, parcours 5).

import { addDays, cycleWeek, diffDays } from './dates';
import { readinessScore } from './decision';
import { LIBRARY } from './exercises';
import { PARAMS } from './params';
import type { AppData, Deload, Family, ISODate, Readiness, Zone } from './types';

export function activeDeload(data: AppData, date: ISODate): Deload | undefined {
  return (data.deloads ?? []).find((d) => !d.cancelledOn && d.start <= date && date <= d.end);
}

/** Dernier questionnaire de chaque jour de la fenêtre [date − 6, date]. */
function lastReadinessByDay(data: AppData, date: ISODate): Readiness[] {
  const from = addDays(date, -(PARAMS.earlyDeload.days - 1));
  const map = new Map<string, Readiness>();
  for (const r of data.readiness) if (r.date >= from && r.date <= date) map.set(r.date, r);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Critères de programme.md §9 présents sur les 7 derniers jours (date incluse). */
export function deloadCriteria(data: AppData, date: ISODate): string[] {
  const P = PARAMS.earlyDeload;
  const ref = data.profile?.restingHR;
  const days = lastReadinessByDay(data, date);
  const from = addDays(date, -(P.days - 1));
  const out: string[] = [];

  // Le sommeil a son propre critère : il est neutralisé ici pour ne pas compter deux fois la même mauvaise nuit.
  const notGreen = days.filter((r) => readinessScore({ ...r, sleep: Math.min(r.sleep, 2) }, ref).color !== 'green').length;
  if (notGreen >= P.orangeDays) out.push(`forme à l’orange ou au rouge ${notGreen} jours sur 7`);

  // Baisse de performance : « trop dur » sur la même famille deux séances de suite
  const sessions = data.sessions.filter((s) => s.date >= from && s.date <= date && s.dayType !== 'recovery').sort((a, b) => a.date.localeCompare(b.date));
  const fam = (ids: string[]) => new Set(ids.map((id) => LIBRARY.find((e) => e.id === id)?.family).filter(Boolean) as Family[]);
  for (let i = 1; i < sessions.length; i++) {
    const a = fam(sessions[i - 1].tooHard), b = fam(sessions[i].tooHard);
    if ([...b].some((f) => a.has(f))) { out.push('« trop dur » sur le même mouvement deux séances de suite'); break; }
  }

  if (ref != null) {
    const high = days.filter((r) => r.restingHR != null && r.restingHR > ref + P.restingHRDelta).length;
    if (high >= P.restingHRDays) out.push(`FC de repos à plus de ${P.restingHRDelta} bpm au-dessus de ta référence ${high} jours`);
  }

  const badSleep = days.filter((r) => r.sleep >= 4).length;
  if (badSleep >= P.badSleepDays) out.push(`sommeil noté 4 ou 5 pendant ${badSleep} nuits`);

  // Douleur ≥ 3 qui revient au même endroit (au moins 2 jours différents)
  const painDays = new Map<Zone, Set<string>>();
  const add = (z: Zone, d: string) => { if (!painDays.has(z)) painDays.set(z, new Set()); painDays.get(z)!.add(d); };
  for (const p of data.pains) if (p.date >= from && p.date <= date && p.intensity >= P.painMin10) add(p.zone, p.date);
  for (const r of days) if (r.painZone && r.pain >= 3) add(r.painZone, r.date);
  for (const [, set] of painDays) if (set.size >= P.painDays) { out.push('douleur de 3 ou plus qui revient au même endroit'); break; }

  // Envie nulle 3 jours de suite
  let run = 0, best = 0;
  for (let i = P.days - 1; i >= 0; i--) {
    const d = addDays(date, -i);
    const r = days.find((x) => x.date === d);
    run = r?.noMotivation ? run + 1 : 0;
    best = Math.max(best, run);
  }
  if (best >= P.noMotivationDays) out.push('aucune envie de t’entraîner 3 jours de suite');

  return out;
}

/** À appeler après chaque questionnaire : déclenche la décharge si les critères sont réunis. */
export function maybeTriggerDeload(data: AppData, date: ISODate): AppData {
  if (activeDeload(data, date)) return data;
  const week = cycleWeek(data.profile?.cycleStart, date, PARAMS.cycle.lengthWeeks);
  if (PARAMS.cycle.deloadWeeks.includes(week)) return data; // déjà en décharge programmée
  // Annulée avec confirmation il y a moins de 7 jours : on ne la reproposera pas tout de suite.
  if ((data.deloads ?? []).some((d) => d.cancelledOn && diffDays(date, d.cancelledOn) < PARAMS.earlyDeload.days)) return data;
  const reasons = deloadCriteria(data, date);
  if (reasons.length < PARAMS.earlyDeload.minCriteria) return data;
  const prev = (data.deloads ?? []).filter((d) => !d.cancelledOn).sort((a, b) => b.end.localeCompare(a.end))[0];
  const chained = !!prev && diffDays(date, prev.end) <= 1;
  const deload: Deload = { start: date, end: addDays(date, PARAMS.earlyDeload.days - 1), reasons };
  if (chained) deload.reasons = [...reasons, 'deuxième décharge d’affilée : si la fatigue persiste, parles-en à ton médecin'];
  return { ...data, deloads: [...(data.deloads ?? []), deload] };
}

export function cancelDeload(data: AppData, d: Deload, date: ISODate): AppData {
  return { ...data, deloads: (data.deloads ?? []).map((x) => (x === d || (x.start === d.start && x.end === d.end) ? { ...x, cancelledOn: date } : x)) };
}
