import type { ComponentChildren } from 'preact';
import type { AppData, Zone } from '../engine/types';
import { ZONE_LABELS } from '../engine/decision';

export type Update = (fn: (d: AppData) => AppData) => void;

export function Choices({ values, value, onChange, labels, cls = '' }: {
  values: number[]; value: number | undefined; onChange: (v: number) => void; labels?: string[]; cls?: string;
}) {
  return (
    <div class={`choices ${cls}`} role="radiogroup">
      {values.map((v, i) => (
        <button type="button" role="radio" aria-checked={value === v} class={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {labels ? labels[i] : v}
        </button>
      ))}
    </div>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ComponentChildren }) {
  return (
    <label class="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      <span>{children}</span>
    </label>
  );
}

export function NumberField({ label, value, onChange, step = 1, min = 0, placeholder }: {
  label: string; value: number | undefined; onChange: (v: number | undefined) => void; step?: number; min?: number; placeholder?: string;
}) {
  return (
    <label>
      {label}
      <input type="number" inputMode="decimal" min={min} step={step} value={value ?? ''} placeholder={placeholder} style={{ marginTop: '4px' }}
        onInput={(e) => { const s = (e.target as HTMLInputElement).value; onChange(s === '' ? undefined : Number(s)); }} />
    </label>
  );
}

export const ZONES: Zone[] = ['epaule_droite', 'epaule_gauche', 'cou', 'poignets', 'dos_lombaires', 'hanche', 'genou', 'cheville', 'autre'];

export function ZonePicker({ value, onChange }: { value?: Zone; onChange: (z: Zone) => void }) {
  return (
    <div class="choices c3">
      {ZONES.map((z) => (
        <button type="button" class={value === z ? 'on' : ''} onClick={() => onChange(z)} style={{ fontSize: '.95rem' }}>{ZONE_LABELS[z]}</button>
      ))}
    </div>
  );
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export const STOP_SIGNALS = [
  'Douleur ou oppression dans la poitrine',
  'Essoufflement anormal, qui ne se calme pas',
  'Malaise',
  'Vertige ou étourdissement',
  'Palpitations, cœur irrégulier',
  'Douleur articulaire vive',
  'Engourdissement ou fourmillements',
];

export function StopAdvice({ signal }: { signal: string }) {
  const urgent = /poitrine|Malaise|Essoufflement|Palpitations/.test(signal);
  return (
    <div class="card danger">
      <h2>Séance arrêtée</h2>
      <p><b>{signal}</b></p>
      {urgent ? (
        <p>Assieds-toi ou allonge-toi. Si ça ne passe pas en quelques minutes, ou si la douleur thoracique est forte, appelle le <b>15</b> (SAMU) ou le <b>112</b>. Ne reprends pas l’entraînement avant un avis médical.</p>
      ) : (
        <p>Arrête-toi et repose-toi. Si le symptôme persiste ou revient, consulte un médecin ou ton kiné avant la prochaine séance.</p>
      )}
      <p class="muted">L’appli ne propose pas de reprendre la séance (règle de sécurité 2).</p>
    </div>
  );
}

let audio: AudioContext | null = null;
/** À appeler au premier tap (iOS exige un geste pour activer le son). */
export function unlockAudio() {
  try {
    const W = window as unknown as { webkitAudioContext?: typeof AudioContext };
    audio = audio ?? new (window.AudioContext || W.webkitAudioContext!)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* son indisponible */ }
  // iOS : la synthèse vocale doit aussi être déclenchée une première fois par un geste
  try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* voix indisponible */ }
}
export function beep(freq = 880, ms = 150, vol = 0.25) {
  if (!audio) return;
  // iOS suspend le son après une mise en arrière-plan : on le relance à chaque bip
  if (audio.state !== 'running') audio.resume().catch(() => {});
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = 'square';
  o.frequency.value = freq;
  const t0 = audio.currentTime;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + ms / 1000);
  o.connect(g).connect(audio.destination);
  o.start(t0);
  o.stop(t0 + ms / 1000);
  try { navigator.vibrate?.(ms); } catch { /* iOS : pas de vibration web */ }
}

let voiceOn = (() => { try { return localStorage.getItem('voice') !== 'off'; } catch { return true; } })();
export function isVoiceOn() { return voiceOn; }
export function setVoiceOn(v: boolean) {
  voiceOn = v;
  try { localStorage.setItem('voice', v ? 'on' : 'off'); } catch { /* sans stockage */ }
  if (!v) try { speechSynthesis.cancel(); } catch { /* */ }
}
/** Annonce vocale en français (synthèse du système, hors ligne sur iPhone). */
export function say(text: string) {
  if (!voiceOn) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = 1.05;
    const fr = speechSynthesis.getVoices().find((v) => v.lang?.startsWith('fr'));
    if (fr) u.voice = fr;
    speechSynthesis.speak(u);
  } catch { /* voix indisponible */ }
}
