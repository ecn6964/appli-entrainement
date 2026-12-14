import type { AppData, Profile, Readiness } from '../src/engine/types';

export const MONDAY = '2027-01-04'; // un lundi

export function profile(over: Partial<Profile> = {}): Profile {
  return {
    createdAt: '2027-01-01', age: 50, kineDays: [0, 2, 4], clubDays: [2], sportName: 'boxe',
    equipment: { bands: true, anchor: true, step: true, mat: true },
    neighborsBelow: false, slipperyFloor: false, spaceM2: 9, planMode: '3+1', cycleStart: MONDAY,
    shoulderTier: 5, overheadAllowed: false, cardiacCheckDone: false, kineExercises: [], injuriesNote: '',
    ...over,
  };
}

export function data(over: Partial<AppData> = {}, p: Partial<Profile> = {}): AppData {
  return {
    schemaVersion: 1, profile: profile(p), tests: [], readiness: [], sessions: [], club: [], clubSkips: [], kineMoves: [], pains: [], rests: [],
    levels: { knee: 3, hip: 3, push: 6, pull: 3, scap: 2, coreFront: 3, coreLat: 2, coreBack: 2, hams: 2, agility: 4, cardio: 3 },
    screening: { date: '2027-01-01', answers: [false], anyYes: false, medicalClearance: false },
    ...over,
  };
}

export function ready(date: string, over: Partial<Readiness> = {}): Readiness {
  return { date, time: '18:00', sleep: 2, fatigue: 2, soreness: 2, stress: 2, pain: 1, illness: 'none', ...over };
}
