import { useState } from 'preact/hooks';
import { COOLDOWN, LIBRARY, RECOVERY, WARMUP } from '../engine/exercises';
import type { Exercise } from '../engine/types';
import { Figure } from './anim/Figure';
import { FAMILY_LABELS } from './LevelsSummary';

const GROUPS: [string, Exercise[]][] = [
  ...(['knee', 'hip', 'push', 'pull', 'scap', 'coreFront', 'coreLat', 'coreBack', 'hams', 'agility', 'cardio'] as const).map((f) => [FAMILY_LABELS[f], LIBRARY.filter((e) => e.family === f)] as [string, Exercise[]]),
  ['Échauffement', WARMUP], ['Retour au calme', COOLDOWN], ['Récupération active', RECOVERY],
];

/** Bibliothèque : chaque exercice avec son animation, pour le découvrir avant la séance. */
export function Library({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <main>
      <div class="spread"><h1>Exercices</h1><button class="small" onClick={onBack}>Retour</button></div>
      <p class="muted">Touche un exercice pour voir le mouvement. Les animations sont schématiques : la consigne écrite fait foi. En cas de doute, demande à ton kiné.</p>
      {GROUPS.map(([title, list]) => (
        <div>
          <h2>{title}</h2>
          {list.map((e) => (
            <div class="card" style={{ padding: '10px', cursor: 'pointer' }} onClick={() => setOpen(open === e.id ? null : e.id)}>
              <div class="row" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
                <div style={{ flex: 'none', width: open === e.id ? '220px' : '84px' }}>
                  {open === e.id ? <Figure exercise={e} size="100%" /> : <Figure exercise={e} size="100%" still="b" />}
                </div>
                <div>
                  <b>{e.name}</b>{e.family !== 'warmup' && e.family !== 'cooldown' && e.family !== 'recovery' ? <small class="muted"> · niveau {e.level}</small> : null}
                  <p class="muted" style={{ margin: '4px 0 0' }}>{e.cue}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </main>
  );
}
