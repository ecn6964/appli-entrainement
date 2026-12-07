import { useEffect, useRef, useState } from 'preact/hooks';
import type { Exercise } from '../../engine/types';
import { animFor, type Anim, type Pose, type Pt } from './poses';

function lerp(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function interpolate(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Record<string, Pt>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const pa = (a as unknown as Record<string, Pt>)[k] ?? mid(a);
    const pb = (b as unknown as Record<string, Pt>)[k] ?? mid(b);
    out[k] = lerp(pa, pb, t);
  }
  return out as unknown as Pose;
}

function mid(p: Pose): Pt {
  return [(p.n[0] + p.p[0]) / 2, (p.n[1] + p.p[1]) / 2];
}

function Stick({ pose, anim }: { pose: Pose; anim: Anim }) {
  const m = pose.m ?? mid(pose);
  const line = (a: Pt, b: Pt, far = false) => (
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={far ? '#6f8a7f' : 'var(--accent)'} stroke-width={far ? 7 : 8} stroke-linecap="round" />
  );
  const foot = (a: Pt, far = false) => (anim.front ? null : line(a, [a[0] + 9, a[1]], far));
  return (
    <g>
      {line(pose.e2, pose.w2, true)}{line(pose.n, pose.e2, true)}
      {line(pose.p, pose.k2, true)}{line(pose.k2, pose.a2, true)}{foot(pose.a2, true)}
      <polyline points={`${pose.n[0]},${pose.n[1]} ${m[0]},${m[1]} ${pose.p[0]},${pose.p[1]}`} fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
      {line(pose.p, pose.k1)}{line(pose.k1, pose.a1)}{foot(pose.a1)}
      {line(pose.n, pose.e1)}{line(pose.e1, pose.w1)}
      <circle cx={pose.h[0]} cy={pose.h[1]} r="10" fill="var(--accent)" />
    </g>
  );
}

/** Personnage animé qui montre le mouvement de l'exercice. Respecte « réduire les animations ». */
export function Figure({ exercise, size = 200, paused = false, still }: { exercise?: Exercise; size?: number | string; paused?: boolean; still?: 'a' | 'b' }) {
  const anim = animFor(exercise?.id);
  const [t, setT] = useState(0);
  const start = useRef(performance.now());
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const period = exercise?.mode === 'reps' && exercise.secPerRep ? Math.max(1.5, exercise.secPerRep) : anim?.period ?? 3;
  useEffect(() => {
    if (!anim || paused || reduce || still) return;
    let raf = 0;
    const loop = (now: number) => {
      const phase = (((now - start.current) / 1000) % period) / period;
      setT((1 - Math.cos(phase * 2 * Math.PI)) / 2);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [anim, paused, period, reduce]);
  if (!anim) return null;
  const pose = still ? anim[still] : reduce ? anim.b : interpolate(anim.a, anim.b, t);
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Animation : ${exercise?.name ?? ''}`} style={{ display: 'block' }}>
      <line x1="0" y1="181" x2="200" y2="181" stroke="#3a434e" stroke-width="3" />
      {anim.props?.map((pr) => {
        if (pr.kind === 'wall') return <rect x={pr.x} y="20" width="8" height="161" fill="#3a434e" />;
        if (pr.kind === 'box') return <rect x={pr.x} y={pr.y} width={pr.w} height={pr.h} rx="3" fill="#2a3440" />;
        if (pr.kind === 'chair') return <g fill="#2a3440"><rect x={pr.x} y={pr.y} width={pr.w} height="6" /><rect x={pr.x} y={pr.y} width="4" height={181 - pr.y} /><rect x={pr.x + pr.w - 4} y={pr.y} width="4" height={181 - pr.y} /></g>;
        return null;
      })}
      <Stick pose={pose} anim={anim} />
      {anim.props?.map((pr) => (pr.kind === 'band' ? <line x1={pr.from[0]} y1={pr.from[1]} x2={pose.w1[0]} y2={pose.w1[1]} stroke="var(--warn)" stroke-width="3" /> : null))}
    </svg>
  );
}
