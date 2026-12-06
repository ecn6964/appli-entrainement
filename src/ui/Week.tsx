import { addDays, DAY_SHORT, mondayOf, today } from '../engine/dates';
import { DAY_LABELS, plannedDayType } from '../engine/generate';
import { acwr, chronicWeeklyAverage, dayLoad, monotony } from '../engine/load';
import { PARAMS } from '../engine/params';
import { sportOf } from '../engine/decision';
import type { AppData } from '../engine/types';

const SHORT: Record<string, string> = { lower: 'Bas', upper: 'Haut', full: 'Complet', lowerLight: 'Jambes légères', recovery: 'Récup', rest: 'Repos', none: '—' };

export function Week({ data }: { data: AppData }) {
  const p = data.profile!;
  const t = today();
  const mon = mondayOf(t);
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const sun = addDays(mon, 6);
  const total = days.reduce((a, d) => a + dayLoad(data, d).total, 0);
  const chronic = chronicWeeklyAverage(data, t);
  const ratio = acwr(data, t);
  const mono = monotony(data, t);
  return (
    <main>
      <h1>Ma semaine</h1>
      <div class="week">
        {days.map((d, i) => {
          const ses = data.sessions.filter((s) => s.date === d);
          const kr = data.club.filter((k) => k.date === d);
          const rest = data.rests.some((x) => x.date === d);
          const planned = plannedDayType(p, d).type;
          return (
            <div class={`day ${d === t ? 'today' : ''}`}>
              <b>{DAY_SHORT[i]}</b>
              <small class="muted">{SHORT[planned]}</small>
              {p.kineDays.includes(i as never) && <span class="pill">Kiné</span>}
              {p.clubDays.includes(i as never) && kr.length === 0 && <span class="pill club" style={{ opacity: 0.6 }}>{sportOf(p)} ?</span>}
              {ses.map((s) => <span class="pill home">{s.actualMinutes}′ · {s.rpe}</span>)}
              {kr.map((k) => <span class="pill club">{sportOf(p)} {k.minutes}′ · {k.rpe}</span>)}
              {rest && <span class="pill rest">Repos ✓</span>}
            </div>
          );
        })}
      </div>
      <div class="card">
        <table>
          <tbody>
            <tr><td>Charge de la semaine (effort × minutes, sport en club compris)</td><td><b>{Math.round(total)}</b></td></tr>
            <tr><td>Moyenne des 4 semaines précédentes</td><td>{chronic ? Math.round(chronic) : 'pas encore assez de données'}</td></tr>
            <tr><td>Limite de progression (+{Math.round(PARAMS.load.weeklyIncreaseMax * 100)} %)</td><td>{chronic ? Math.round(chronic * (1 + PARAMS.load.weeklyIncreaseMax)) : '—'}</td></tr>
            <tr><td>Séances haut du corps</td><td>{data.sessions.filter((x) => x.upper && x.date >= mon && x.date <= sun).length} / {PARAMS.shoulder.maxUpperSessionsPerWeek}</td></tr>
            <tr><td>Ratio aigu/chronique <small>(indicateur seulement, fiabilité contestée)</small></td><td>{ratio ? ratio.toFixed(2) : '—'}</td></tr>
            <tr><td>Monotonie <small>(plus c’est haut, plus la semaine se ressemble)</small></td><td>{mono ? mono.toFixed(1) : '—'}</td></tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3>Plan type</h3>
        <ul class="reasons">{days.map((d, i) => <li>{DAY_SHORT[i]} : {DAY_LABELS[plannedDayType(p, d).type]}</li>)}</ul>
      </div>
    </main>
  );
}
