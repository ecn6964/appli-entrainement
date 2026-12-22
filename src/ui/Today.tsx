import { useState } from 'preact/hooks';
import { addDays, DAY_NAMES, diffDays, frDate, today, weekday, cycleWeek } from '../engine/dates';
import { clubReturnAfter, kineCancelledInARow, shoulderProgressPaused } from '../engine/absences';
import { readinessScore, sportOf, stopLockActive, type ReadinessColor } from '../engine/decision';
import { activeDeload, cancelDeload } from '../engine/deload';
import { DAY_LABELS, decideAndGenerate, plannedDay } from '../engine/generate';
import { clubExpected, setClubSkip } from '../engine/club';
import { kineMoveFrom, kineOn } from '../engine/kine';
import { backupReminderDue } from '../engine/backup';
import { canTierUp } from '../engine/pain';
import { PARAMS } from '../engine/params';
import type { AppData, DailyDecision, GeneratedSession, Readiness } from '../engine/types';
import { Check, type Update } from './common';
import { EffortScale } from './EffortScale';

const INTENSITY_LABEL: Record<string, string> = { normal: 'Normale', intro: 'Introduction', light: 'Allégée', deload: 'Décharge', recovery: 'Récupération' };

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return (navigator as unknown as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
}

export function Today({ data, update, go, start }: {
  data: AppData; update: Update; go: (r: string) => void;
  start: (s: GeneratedSession, d: DailyDecision) => void;
}) {
  const [showList, setShowList] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const p = data.profile!;
  const date = today();
  const planned = plannedDay(data, date);
  const clubToday = clubExpected(data, date) && !data.club.some((k) => k.date === date);
  const r: Readiness | undefined = [...data.readiness].reverse().find((x) => x.date === date);
  const doneToday = data.sessions.filter((s) => s.date === date);
  const restedToday = data.rests.some((x) => x.date === date);
  const week = cycleWeek(p.cycleStart, date);

  const banners = [];
  if (isIOS() && !isStandalone())
    banners.push(<div class="card warn"><b>Installe l’appli sur l’écran d’accueil</b><p>Partager → « Sur l’écran d’accueil ». Sinon Safari peut effacer tes données après quelques jours sans visite.</p></div>);
  if (backupReminderDue(data, date))
    banners.push(<div class="card"><p style={{ marginTop: 0 }}>{data.lastExport ? `Dernière sauvegarde le ${data.lastExport}.` : 'Tes données ne sont que sur cet appareil.'} Une copie prend 10 secondes.</p><div class="row"><button class="small" onClick={() => update((d) => ({ ...d, backupReminderAfter: addDays(date, PARAMS.exportSnoozeDays) }))}>Plus tard</button><button class="small" onClick={() => go('history')}>Sauvegarder</button></div></div>);
  if (data.concussion && !(data.concussion.symptomsGone && data.concussion.medicalOk))
    banners.push(<div class="card danger">Coup à la tête signalé le {data.concussion.since} : intensité modérée seulement. Lève cette restriction dans Profil quand les symptômes ont disparu et qu’un médecin a validé la reprise.</div>);
  const lock = data.stopLock;
  const locked = stopLockActive(data);
  if (lock && locked) {
    const joint = /articulaire/.test(lock.signal);
    banners.push(<div class="card danger">
      <b>Séance arrêtée {lock.since === date ? 'aujourd’hui' : `le ${frDate(lock.since)}`} : {lock.signal}</b>
      <p>Pas d’entraînement tant que les symptômes n’ont pas disparu et qu’{joint ? 'un médecin ou ton kiné' : 'un médecin'} n’a pas validé la reprise. Se reposer en attendant, c’est la bonne décision.</p>
      <Check checked={lock.symptomsGone} onChange={(v) => update((d) => ({ ...d, stopLock: { ...lock, symptomsGone: v } }))}>Plus aucun symptôme</Check>
      <Check checked={lock.medicalOk} onChange={(v) => update((d) => ({ ...d, stopLock: { ...lock, medicalOk: v } }))}>{joint ? 'Un médecin ou mon kiné a validé la reprise' : 'Un médecin a validé la reprise'}</Check>
    </div>);
  } else if (lock && !locked) {
    banners.push(<div class="card ok"><div class="spread"><span>Reprise validée après l’arrêt du {frDate(lock.since)}. Reprends en douceur : si le symptôme revient, arrête-toi.</span><button class="small" onClick={() => update((d) => ({ ...d, stopLock: undefined }))}>OK</button></div></div>);
  }
  const deload = activeDeload(data, date);
  if (deload) {
    banners.push(<div class="card warn">
      <b>Décharge anticipée jusqu’au {frDate(deload.end)} inclus</b>
      <p style={{ margin: '6px 0' }}>Ton corps envoie plusieurs signaux de fatigue : {deload.reasons.join(' ; ')}. Pendant 7 jours : volume réduit d’environ 45 %, pas de nouvel exercice. Le repos fait partie de la progression.</p>
      {!confirmCancel
        ? <button class="ghost small" onClick={() => setConfirmCancel(true)}>Annuler la décharge</button>
        : <div><p style={{ margin: '6px 0' }}>Sûr ? Les signaux de fatigue restent là.</p><div class="row"><button class="small" onClick={() => setConfirmCancel(false)}>Garder la décharge</button><button class="small" onClick={() => { update((d) => cancelDeload(d, deload, date)); setConfirmCancel(false); }}>Confirmer l’annulation</button></div></div>}
    </div>);
  }
  const clubGap = clubToday ? clubReturnAfter(data, date) : null;
  if (clubGap)
    banners.push(<div class="card"><b>Reprise de {sportOf(p)} après {clubGap} semaines d’arrêt</b><p style={{ margin: '6px 0 0' }}>Vise un effort de {PARAMS.load.clubReturnMaxRPE}/10 au plus aujourd’hui. Tes séances maison restent allégées si la charge remonte trop vite.</p></div>);
  const kinePaused = shoulderProgressPaused(data, date);
  if (kinePaused)
    banners.push(<div class="card warn"><b>{kineCancelledInARow(data, date)} séances de kiné annulées de suite</b><p style={{ margin: '6px 0 0' }}>Tes exercices d’épaule restent à la même variante jusqu’à la prochaine séance de kiné. Demande à ton kiné quels exercices garder. Si ton suivi est terminé, retire tes jours de kiné dans Profil.</p></div>);
  const upperPains = data.sessions.filter((s) => s.upper).map((s) => ({ date: s.date, pain: s.painZone === 'epaule_droite' || s.painZone === 'epaule_gauche' || s.painZone == null ? s.pain : 0 }));
  if (!kinePaused && canTierUp(p.shoulderTier, upperPains, p.shoulderTierChangedOn ?? p.cycleStart, date, diffDays))
    banners.push(<div class="card ok"><div class="spread"><span>2 semaines sans douleur ≥ 3 à l’épaule : tu peux passer au palier {p.shoulderTier + 1} (montre-le d’abord à ton kiné).</span><button class="small" onClick={() => update((d) => ({ ...d, profile: { ...d.profile!, shoulderTier: d.profile!.shoulderTier + 1, shoulderTierChangedOn: date } }))}>Monter</button></div></div>);

  const header = (
    <>
      <div class="spread">
        <h1>{DAY_NAMES[weekday(date)]}</h1>
        <span class="badge">Semaine {week}</span>
      </div>
      {banners}
    </>
  );

  const stoppedToday = doneToday.find((s) => s.stoppedBySignal);
  if (stoppedToday) {
    return (
      <main>
        {header}
        <div class="card">
          <h2>Séance arrêtée</h2>
          <p>Tu as bien fait de t’arrêter. Repose-toi. Si le symptôme revient ou ne passe pas, appelle le 15 ou le 112.</p>
        </div>
      </main>
    );
  }

  if (doneToday.length > 0 || restedToday) {
    return (
      <main>
        {header}
        <div class="card ok">
          <h2>{restedToday ? 'Repos aujourd’hui ✓' : 'Séance faite ✓'}</h2>
          <p>{restedToday ? 'Le repos compte comme une réussite : c’est pendant la récupération que le corps progresse.' : 'Bien joué. La récupération fait partie de l’entraînement.'}</p>
        </div>
        <button class="big" onClick={() => go('club')}>Saisir une séance de {sportOf(p)}</button>
      </main>
    );
  }

  if (!r) {
    const nothingPlanned = planned.type === 'none' || planned.type === 'rest';
    return (
      <main>
        {header}
        <div class="card">
          <p class="muted">Prévu aujourd’hui</p>
          <h2 style={{ marginTop: 0 }}>{DAY_LABELS[planned.type]}</h2>
          {planned.type === 'rest' && <p>Dimanche : repos complet, non négociable. C’est le seul jour vide de ta semaine.</p>}
          {planned.type === 'none' && <p>{kineOn(data, date) || clubExpected(data, date) ? `Jour de kiné ou de ${sportOf(p)} : pas de séance maison en plus.` : 'Pas de séance maison prévue aujourd’hui. Rien à rattraper.'}</p>}
          {planned.swappedWith && <p>{planned.note}</p>}
          {(kineOn(data, date) || kineMoveFrom(data, date)) && <button class="ghost small" onClick={() => go('week')}>Kiné déplacée ? Voir la semaine</button>}
          {planned.clubSkipped && <p>Pas de {sportOf(p)} aujourd’hui. Rien à rattraper : 20 min de récupération active si tu en as envie, sinon repos. Les deux comptent.</p>}
          {planned.clubSkipped && <button class="ghost small" onClick={() => update((d) => setClubSkip(d, date, false))}>Finalement, la séance a lieu</button>}
        </div>
        {!nothingPlanned && !locked && <button class="primary big" onClick={() => go('questionnaire')}>Commencer (questionnaire 20 s)</button>}
        {!nothingPlanned && locked && <button class="primary big" onClick={() => update((d) => ({ ...d, rests: [...d.rests, { date, reason: 'Repos après un signal d’alerte' }] }))}>Je me repose aujourd’hui</button>}
        {planned.clubSkipped && <><p /><button class="big" onClick={() => update((d) => ({ ...d, rests: [...d.rests, { date, reason: `Pas de ${sportOf(p)}, repos choisi` }] }))}>Je me repose aujourd’hui</button></>}
        {nothingPlanned && (
          <button class="primary big" onClick={() => update((d) => ({ ...d, rests: [...d.rests, { date, reason: 'Jour de repos prévu' }] }))}>Je me repose aujourd’hui</button>
        )}
        <p />
        <button class="big" onClick={() => go('club')}>Saisir une séance de {sportOf(p)}</button>
        {clubToday && <><p /><button class="ghost" onClick={() => update((d) => setClubSkip(d, date, true))}>Pas de {sportOf(p)} aujourd’hui</button></>}
        <p class="muted" style={{ marginTop: '16px' }}>Signaux d’arrêt immédiat : douleur dans la poitrine, essoufflement anormal, malaise, vertige, palpitations, douleur articulaire vive, engourdissement.</p>
      </main>
    );
  }

  const { decision, session } = decideAndGenerate(data, date, r);
  const color: ReadinessColor = readinessScore(r, p.restingHR).color;
  const restNow = () => update((d) => ({ ...d, rests: [...d.rests, { date, reason: decision.reasons[0] ?? 'Repos choisi' }] }));

  return (
    <main>
      {header}
      <div class="spread"><span>Forme du jour</span><span class={`badge ${color}`}>{color === 'green' ? 'Vert' : color === 'orange' ? 'Orange' : 'Rouge'}</span></div>
      {decision.referral && <div class="card danger">{decision.referral}</div>}
      {session ? (
        <div class="card">
          <div class="spread"><h2 style={{ margin: 0 }}>{DAY_LABELS[session.dayType]}</h2><span class="badge">{INTENSITY_LABEL[session.intensity]}</span></div>
          <p style={{ fontSize: '1.3rem', margin: '8px 0' }}><b>{session.estimatedMinutes} min</b> · effort visé {session.plannedRPE}/10</p>
          <details class="effort-more"><summary>Que veut dire {session.plannedRPE}/10 ?</summary><EffortScale value={session.plannedRPE} /></details>
          <button class="primary big" onClick={() => start(session, decision)}>Démarrer</button>
          {session.reasons.length > 0 && (<><p /><b>Pourquoi</b><ul class="reasons">{session.reasons.map((x) => <li>{x}</li>)}</ul></>)}
          <button class="ghost small" onClick={() => setShowList(!showList)}>{showList ? 'Masquer' : 'Voir'} les exercices</button>
          {showList && session.blocks.map((b) => (
            <div><h3>{b.title}{b.rounds > 1 ? ` · ${b.rounds} tours` : ''}</h3>
              <ul class="reasons">{b.items.map((it) => <li>{it.exercise.name} <small>· {it.interval ? `${it.interval.reps} × ${it.interval.work} s` : it.exercise.mode === 'time' ? `${it.target} s` : `${it.target} rép.`}{it.exercise.perSide ? ' par côté' : ''}{it.maxRounds < b.rounds ? ` · ${it.maxRounds} séries` : ''}</small></li>)}</ul>
            </div>
          ))}
        </div>
      ) : (
        <div class="card ok">
          <h2>Repos aujourd’hui</h2>
          <ul class="reasons">{decision.reasons.map((x) => <li>{x}</li>)}</ul>
          {decision.reasons.length === 0 && <p>{DAY_LABELS[planned.type]}.</p>}
          <p>Le repos compte comme une réussite.</p>
        </div>
      )}
      {(decision.offerRest || !session) && <><p /><button class="big" onClick={restNow}>Je me repose aujourd’hui</button></>}
      <p />
      <button class="ghost" onClick={() => update((d) => ({ ...d, readiness: d.readiness.filter((x) => x !== r) }))}>Refaire le questionnaire</button>
    </main>
  );
}
