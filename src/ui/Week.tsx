import { useState } from 'preact/hooks';
import { addDays, cycleWeek, isIntroWeek, DAY_NAMES, DAY_SHORT, fromISO, mondayOf, today } from '../engine/dates';
import { sportOf } from '../engine/decision';
import { DAY_LABELS } from '../engine/generate';
import { acwr, chronicWeeklyAverage, dayLoad, monotony } from '../engine/load';
import { PARAMS } from '../engine/params';
import { activeDeload, scheduledDeload } from '../engine/deload';
import { formatMinutes, previewDay, weekTime } from '../engine/preview';
import type { AppData, Weekday } from '../engine/types';
import { clubSkipped, setClubSkip } from '../engine/club';
import { clearKineMove, isUsualKineDay, kineMoveFrom, kineMovesTo, kineOn, moveKine } from '../engine/kine';
import type { Update } from './common';
import { Figure } from './anim/Figure';

const SHORT: Record<string, string> = { lower: 'Bas', upper: 'Haut', full: 'Complet', lowerLight: 'Jambes', mobility: 'Mobilité', recovery: 'Récup', rest: 'Repos', none: '—' };
const INTENSITY: Record<string, string> = { normal: 'Normale', intro: 'Introduction', light: 'Allégée', deload: 'Décharge', recovery: 'Récupération' };
const MAX_AHEAD = 8; // semaines visibles à l'avance
const MAX_BACK = 12;

function dateLabel(d: string) {
  return fromISO(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

/** Faits d'abord, puis ce qui reste prévu. Pas de « sur », pas de jauge : rien à « remplir » (règle 9). */
export function weekTimeLines(wt: { home: number; club: number; ahead: number }, sport: string): string[] {
  const parts: string[] = [];
  if (wt.home > 0 || (wt.club === 0 && wt.ahead === 0)) parts.push(`${formatMinutes(wt.home)} à la maison`);
  if (wt.club > 0) parts.push(`${formatMinutes(wt.club)} de ${sport}`);
  const out: string[] = [];
  if (parts.length) out.push(`Fait : ${parts.join(' + ')}`);
  if (wt.ahead > 0) out.push(`Encore prévu : ≈ ${formatMinutes(wt.ahead)}`);
  return out;
}

export function Week({ data, update, onEditClub }: { data: AppData; update: Update; onEditClub: (id: string) => void }) {
  const p = data.profile!;
  const t = today();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string>(t);
  const [openEx, setOpenEx] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const mon = addDays(mondayOf(t), offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const sun = addDays(mon, 6);
  const cw = cycleWeek(p.cycleStart, mon);
  const phase = scheduledDeload(data, mon).on ? 'Décharge'
    : Array.from({ length: 7 }, (_, i) => addDays(mon, i)).some((d) => activeDeload(data, d)) ? 'Décharge anticipée'
    : isIntroWeek(p.cycleStart, mon, PARAMS.cycle.introWeeks) ? 'Introduction' : null;
  const sel = days.includes(selected) ? selected : days[0];
  const pv = previewDay(data, sel, t);
  const ses = data.sessions.filter((s) => s.date === sel);
  const kr = data.club.filter((k) => k.date === sel);
  const rested = data.rests.some((x) => x.date === sel);
  const wd = days.indexOf(sel) as Weekday;
  const endOfWeek = offset === 0 ? t : sun;
  const total = days.filter((d) => d <= t).reduce((a, d) => a + dayLoad(data, d).total, 0);
  const chronic = chronicWeeklyAverage(data, endOfWeek);
  const wt = weekTime(data, mon, t);

  const go = (o: number) => { setOffset(o); setSelected(o === 0 ? t : addDays(mondayOf(t), o * 7)); setOpenEx(null); setMoving(false); };
  const dayName = (d: string) => `${DAY_NAMES[days.indexOf(d)].toLowerCase()} ${fromISO(d).getDate()}`;
  const moveFrom = kineMoveFrom(data, sel);
  const arrived = kineMovesTo(data, sel);

  return (
    <main>
      <div class="spread">
        <button class="small" disabled={offset <= -MAX_BACK} onClick={() => go(offset - 1)} aria-label="Semaine précédente">‹</button>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <b>{offset === 0 ? 'Cette semaine' : offset === 1 ? 'Semaine prochaine' : `Semaine du ${dateLabel(mon)}`}</b><br />
          <small class="muted">Semaine {cw} du cycle{phase ? ` · ${phase}` : ''}</small>
        </div>
        <button class="small" disabled={offset >= MAX_AHEAD} onClick={() => go(offset + 1)} aria-label="Semaine suivante">›</button>
      </div>
      {offset !== 0 && <p style={{ textAlign: 'center' }}><button class="ghost small" onClick={() => go(0)}>Revenir à aujourd’hui</button></p>}

      <div class="week" role="tablist">
        {days.map((d, i) => {
          const done = data.sessions.filter((s) => s.date === d);
          const k = data.club.filter((x) => x.date === d);
          const rest = data.rests.some((x) => x.date === d);
          const planned = previewDay(data, d, t).planned;
          return (
            <button type="button" role="tab" aria-selected={d === sel} class={`day ${d === t ? 'today' : ''} ${d === sel ? 'sel' : ''}`} onClick={() => { setSelected(d); setOpenEx(null); setMoving(false); }}>
              <b>{DAY_SHORT[i]}</b>
              <small class="muted">{fromISO(d).getDate()}</small>
              <span class="pill">{SHORT[planned]}</span>
              {kineOn(data, d) && <span class="pill">Kiné</span>}
              {kineMoveFrom(data, d) && <span class="pill" style={{ textDecoration: 'line-through', opacity: 0.6 }}>Kiné</span>}
              {p.clubDays.includes(i as Weekday) && k.length === 0 && (clubSkipped(data, d)
                ? <span class="pill" style={{ textDecoration: 'line-through', opacity: 0.6 }}>Club</span>
                : <span class="pill club" style={{ opacity: 0.6 }}>Club</span>)}
              {done.map((s) => <span class="pill home">✓ {s.actualMinutes}′</span>)}
              {k.map(() => <span class="pill club">Club ✓</span>)}
              {rest && <span class="pill rest">Repos ✓</span>}
            </button>
          );
        })}
      </div>

      <section style={{ textAlign: 'center', margin: '10px 0' }} aria-label="Temps d’exercice de la semaine">
        <small class="muted">Temps d’exercice</small>
        {weekTimeLines(wt, sportOf(p)).map((l) => <div>{l}</div>)}
      </section>

      <div class="card">
        <h2 style={{ marginTop: 0 }}>{DAY_NAMES[wd]} {dateLabel(sel)}</h2>
        {isUsualKineDay(p, sel) && (moveFrom ? (
          <div class="card">
            <p style={{ marginTop: 0 }}>{moveFrom.to ? `Kiné déplacée au ${dayName(moveFrom.to)}.` : 'Pas de kiné ce jour-là cette semaine. Rien à rattraper.'}{moveFrom.swap ? ` Les séances maison des deux jours sont échangées.` : ''}</p>
            <button class="small" onClick={() => update((d) => clearKineMove(d, sel))}>Remettre la kiné ce jour-là</button>
          </div>
        ) : moving ? (
          <div class="card">
            <p style={{ marginTop: 0 }}>Déplacer la kiné de ce {DAY_NAMES[wd].toLowerCase()} à :</p>
            <div class="row">
              {days.filter((d) => d !== sel && !kineOn(data, d)).map((d) => (
                <button class="small" onClick={() => { update((x) => moveKine(x, sel, d, t)); setMoving(false); }}>{DAY_SHORT[days.indexOf(d)]} {fromISO(d).getDate()}</button>
              ))}
            </div>
            <p />
            <div class="row">
              <button class="small" onClick={() => { update((x) => moveKine(x, sel, null, t)); setMoving(false); }}>Pas de kiné cette semaine</button>
              <button class="ghost small" onClick={() => setMoving(false)}>Annuler</button>
            </div>
            <p class="muted">Jamais de haut du corps un jour de kiné. Si la kiné tombe sur une séance avec haut du corps, l’appli l’échange avec la séance de ce jour-ci quand c’est sûr ; sinon la séance perd simplement son haut du corps. Rien n’est rattrapé.</p>
          </div>
        ) : (
          <div class="row" style={{ alignItems: 'center' }}>
            <p class="muted" style={{ margin: 0, flex: 1 }}>Kiné ce jour-là : pas de bloc haut du corps.</p>
            <button class="small" onClick={() => setMoving(true)}>Déplacer la kiné</button>
          </div>
        ))}
        {arrived.map((m) => (
          <div class="card">
            <p style={{ marginTop: 0 }}>Kiné déplacée du {dayName(m.date)} : pas de bloc haut du corps ce jour-là.{m.swap ? ' Séance maison échangée avec celle de ce jour-là.' : ''}</p>
            <button class="small" onClick={() => update((d) => clearKineMove(d, m.date))}>Remettre la kiné le {dayName(m.date)}</button>
          </div>
        ))}
        {p.clubDays.includes(wd) && kr.length === 0 && (clubSkipped(data, sel) ? (
          <div class="card">
            <p style={{ marginTop: 0 }}>Pas de {sportOf(p)} ce jour-là. Rien à rattraper : le reste de la semaine ne s’alourdit pas. Jusqu’à {PARAMS.load.clubMissedWeeksExcludedMax} semaines annulées sur {PARAMS.load.chronicLookbackWeeks}, tes séances restent normales au retour ; au-delà, la reprise est progressive. {sel >= t ? 'Récupération active facultative ce jour-là, ou repos.' : ''}</p>
            <button class="small" onClick={() => update((d) => setClubSkip(d, sel, false))}>Finalement, la séance a lieu</button>
          </div>
        ) : (
          <div class="row" style={{ alignItems: 'center' }}>
            <p class="muted" style={{ margin: 0, flex: 1 }}>{sportOf(p)} prévu : pas de séance maison en plus.</p>
            <button class="small" onClick={() => update((d) => setClubSkip(d, sel, true))}>Pas de {sportOf(p)} ce jour-là</button>
          </div>
        ))}

        {kr.map((k) => (
          <div class="row" style={{ alignItems: 'center' }}>
            <p style={{ margin: 0, flex: 1 }}>✓ {sportOf(p)} · {k.minutes} min · effort {k.rpe}/10{k.sparring ? ' · sparring' : ''}{k.headKnock ? ' · coup à la tête' : ''}{k.editedOn ? <small class="muted"> · corrigée le {fromISO(k.editedOn).toLocaleDateString('fr-FR')}</small> : null}</p>
            <button class="small" onClick={() => onEditClub(k.id)}>Modifier</button>
          </div>
        ))}
        {sel < t && (
          <>
            {ses.map((s) => <p>✓ {DAY_LABELS[s.dayType]} · {s.actualMinutes} min · effort {s.rpe}/10{s.pain ? ` · douleur ${s.pain}/10` : ''}</p>)}
            {rested && <p>✓ Repos</p>}
            {ses.length + kr.length === 0 && !rested && <p class="muted">Rien d’enregistré. Prévu : {DAY_LABELS[pv.planned]}.</p>}
          </>
        )}

        {sel >= t && ses.length > 0 && <p>✓ Séance faite : {ses[0].actualMinutes} min, effort {ses[0].rpe}/10.</p>}
        {sel >= t && ses.length === 0 && (pv.session ? (
          <>
            <div class="spread"><b>{DAY_LABELS[pv.session.dayType]}</b><span class="badge">{INTENSITY[pv.session.intensity]}</span></div>
            <p style={{ margin: '6px 0' }}><b>≈ {pv.session.estimatedMinutes} min</b> · effort visé {pv.session.plannedRPE}/10</p>
            {pv.provisional && <p class="muted">Provisoire : la séance réelle est recalculée le jour même avec ton questionnaire, ton {sportOf(p)} de la veille et ta charge. Elle peut devenir plus légère ou se transformer en repos.</p>}
            {pv.session.blocks.filter((b) => b.key !== 'recup').map((b) => (
              <div>
                <h3>{b.title}{b.rounds > 1 ? ` · ${b.rounds} tours` : ''}</h3>
                {b.items.map((it) => (
                  <div class="row" style={{ flexWrap: 'nowrap', alignItems: 'center', cursor: 'pointer', margin: '4px 0' }} onClick={() => setOpenEx(openEx === it.exercise.id ? null : it.exercise.id)}>
                    <div style={{ flex: 'none', width: openEx === it.exercise.id ? '160px' : '52px' }}>
                      <Figure exercise={it.exercise} size="100%" still={openEx === it.exercise.id ? undefined : 'b'} />
                    </div>
                    <div>
                      {it.exercise.name}
                      <small class="muted"> · {it.interval ? `${it.interval.reps} × ${it.interval.work} s` : it.exercise.mode === 'time' ? `${it.target} s` : `${it.target} rép.`}{it.exercise.perSide ? ' par côté' : ''}{it.maxRounds < b.rounds ? ` · ${it.maxRounds} séries` : ''}</small>
                      {openEx === it.exercise.id && <p class="muted" style={{ margin: '4px 0 0' }}>{it.exercise.cue}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </>
        ) : (
          <p>{pv.planned === 'rest' ? 'Repos complet. Le repos compte comme une réussite.' : pv.planned === 'none' ? 'Pas de séance maison prévue.' : 'Repos ou séance adaptée selon ta forme.'}</p>
        ))}
      </div>

      <div class="card">
        <table>
          <tbody>
            <tr><td>Charge de la semaine (effort × minutes, sport en club compris)</td><td><b>{Math.round(total)}</b></td></tr>
            <tr><td>Moyenne des 4 semaines précédentes</td><td>{chronic ? Math.round(chronic) : 'pas encore assez de données'}</td></tr>
            <tr><td>Limite de progression (+{Math.round(PARAMS.load.weeklyIncreaseMax * 100)} %)</td><td>{chronic ? Math.round(chronic * (1 + PARAMS.load.weeklyIncreaseMax)) : '—'}</td></tr>
            <tr><td>Séances haut du corps</td><td>{data.sessions.filter((x) => x.upper && x.date >= mon && x.date <= sun).length} / {PARAMS.shoulder.maxUpperSessionsPerWeek}</td></tr>
            {offset === 0 && <tr><td>Ratio aigu/chronique <small>(indicateur seulement, fiabilité contestée)</small></td><td>{acwr(data, t)?.toFixed(2) ?? '—'}</td></tr>}
            {offset === 0 && <tr><td>Monotonie <small>(plus c’est haut, plus la semaine se ressemble)</small></td><td>{monotony(data, t)?.toFixed(1) ?? '—'}</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}
