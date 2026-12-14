import { LIBRARY } from '../engine/exercises';
import { PARAMS } from '../engine/params';
import type { Family, Levels, Profile } from '../engine/types';

export const FAMILY_LABELS: Record<Family, string> = {
  knee: 'Jambes (genou)', hip: 'Hanches et fessiers', push: 'Poussée (haut du corps)', pull: 'Tirage (haut du corps)',
  scap: 'Omoplates et coiffe', coreFront: 'Gainage', coreLat: 'Gainage latéral', coreBack: 'Gainage arrière (lombaires)', hams: 'Ischios', agility: 'Agilité', cardio: 'Cardio',
};

const FAMILIES: Family[] = ['knee', 'hip', 'hams', 'push', 'pull', 'coreFront', 'coreLat', 'coreBack', 'agility', 'cardio'];

function nameAt(f: Family, level: number, p: Profile): string {
  let l = level;
  if (f === 'push') l = Math.min(l, PARAMS.shoulder.pushLevelForTier[p.shoulderTier]);
  if (f === 'pull') l = Math.min(l, PARAMS.shoulder.pullLevelForTier[p.shoulderTier]);
  if (f === 'coreBack') l = Math.min(l, p.shoulderTier >= 3 ? PARAMS.coreBack.maxLevel : PARAMS.coreBack.maxLevelBelowTier3);
  const e = LIBRARY.find((x) => x.family === f && x.level === l && (x.track ?? 'bi') === 'bi' && x.id !== 'r0' && x.id !== 'cl0');
  return e?.name ?? '—';
}

export function LevelsSummary({ profile, levels, onChange }: { profile: Profile; levels: Levels; onChange?: (l: Levels) => void }) {
  return (
    <div class="card">
      <h3>Niveau de départ par famille (1 à 6)</h3>
      <table>
        <tbody>
          {FAMILIES.map((f) => (
            <tr>
              <td><b>{FAMILY_LABELS[f]}</b><br /><small>{nameAt(f, levels[f], profile)}</small></td>
              <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                {onChange && <button class="small" aria-label="Baisser" onClick={() => onChange({ ...levels, [f]: Math.max(1, levels[f] - 1) })}>−</button>}
                {' '}<b>{levels[f]}</b>{' '}
                {onChange && <button class="small" aria-label="Monter" onClick={() => onChange({ ...levels, [f]: Math.min(6, levels[f] + 1) })}>+</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted">La poussée et le tirage sont plafonnés par le palier de l’épaule (actuellement {profile.shoulderTier}). En cas de doute, choisis le niveau inférieur.</p>
    </div>
  );
}
