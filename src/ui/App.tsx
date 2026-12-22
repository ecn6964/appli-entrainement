import { useEffect, useState } from 'preact/hooks';
import { today } from '../engine/dates';
import { addClubLog, deleteClubLog, updateClubLog } from '../engine/club';
import { applySession, previewChanges } from '../engine/outcome';
import { applyMorningChecks } from '../engine/nextday';
import { maybeTriggerDeload } from '../engine/deload';
import type { AppData, DailyDecision, GeneratedSession } from '../engine/types';
import { loadData, requestPersistence, saveData } from '../store/db';
import { StopAdvice, uid, unlockAudio } from './common';
import { Debrief } from './Debrief';
import { History } from './History';
import { Library } from './Library';
import { ClubForm } from './ClubForm';
import { Onboarding } from './Onboarding';
import { Player, type PlayerResult } from './Player';
import { ProfileScreen } from './ProfileScreen';
import { Questionnaire } from './Questionnaire';
import { Today } from './Today';
import { Week } from './Week';

type Route = 'today' | 'week' | 'history' | 'profile' | 'questionnaire' | 'club' | 'player' | 'debrief' | 'stopped' | 'library';

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<Route>('today');
  const [live, setLive] = useState<{ session: GeneratedSession; decision: DailyDecision } | null>(null);
  const [result, setResult] = useState<PlayerResult | null>(null);
  // Séance de club en cours de correction, et écran où revenir ensuite
  const [clubEdit, setClubEdit] = useState<string | null>(null);
  const [clubBack, setClubBack] = useState<Route>('today');
  const [notice, setNotice] = useState<string | null>(null);

  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => {
    const on = () => setUpdateReady(true);
    window.addEventListener('app-update-ready', on);
    return () => window.removeEventListener('app-update-ready', on);
  }, []);

  useEffect(() => {
    loadData().then(setData).catch((e) => setError(String(e)));
    requestPersistence();
  }, []);

  const update = (fn: (d: AppData) => AppData) => {
    setData((prev) => {
      const next = fn(prev!);
      saveData(next).catch((e) => setError('Enregistrement impossible : ' + e));
      return next;
    });
  };
  const replaceAll = (d: AppData) => update(() => d);
  const go = (r: string) => {
    if (r === 'club' && route !== 'club') { setClubEdit(null); setClubBack(route); }
    setNotice(null);
    setRoute(r as Route); window.scrollTo(0, 0);
  };
  const editClub = (id: string) => { setClubEdit(id); setClubBack(route); setRoute('club'); window.scrollTo(0, 0); };

  if (error) return <main><div class="card danger">{error}</div></main>;
  if (!data) return <main><p class="muted">Chargement…</p></main>;
  const updateBanner = updateReady && route !== 'player' && (
    <div class="card ok update-banner"><div class="spread"><span>Nouvelle version de l’appli prête.</span><button class="small" onClick={() => location.reload()}>Recharger</button></div></div>
  );
  if (!data.profile?.cycleStart) return <>{updateBanner}<Onboarding data={data} update={update} replaceAll={replaceAll} /></>;

  let screen;
  switch (route) {
    case 'questionnaire':
      screen = <Questionnaire data={data} onCancel={() => go('today')} onDone={(r) => {
        update((d) => {
          const checked = applyMorningChecks(d, r).data;
          return maybeTriggerDeload({ ...checked, readiness: [...checked.readiness, r] }, r.date);
        });
        go('today');
      }} />;
      break;
    case 'club': {
      const editing = clubEdit ? data.club.find((k) => k.id === clubEdit) : undefined;
      const back = (msg?: string) => { setClubEdit(null); go(clubBack); if (msg) setNotice(msg); };
      const recalc = 'La charge de la semaine est recalculée ; les séances encore à faire peuvent s’adapter.';
      screen = <ClubForm key={editing?.id ?? 'new'} data={data} editing={editing} onCancel={() => back()}
        onEditOther={(id) => setClubEdit(id)}
        onSave={(k, answer) => {
          update((d) => (editing ? updateClubLog(d, k.id, k, today(), answer) : addClubLog(d, k)));
          back(editing ? `Séance corrigée. ${recalc}` : undefined);
        }}
        onDelete={editing && ((opts) => { update((d) => deleteClubLog(d, editing.id, opts)); back(`Séance supprimée. ${recalc}`); })} />;
      break;
    }
    case 'player':
      return <Player session={live!.session} data={data} decision={live!.decision} onFinish={(r) => {
        setResult(r);
        if (r.stoppedBySignal) {
          update((d) => applySession(d, live!.session, { ...r, rpe: 0, pain: 0 }, uid(), today()));
          go('stopped');
        } else go('debrief');
      }} />;
    case 'debrief':
      screen = <Debrief minutes={result!.actualMinutes} strength={live!.session.blocks.some((b) => b.key === 'A' || b.key === 'B')} changesFor={(b) => previewChanges(data, live!.session, { ...result!, ...b }, today())} onDone={(b) => {
        update((d) => applySession(d, live!.session, { ...result!, ...b }, uid(), today()));
        setLive(null); setResult(null); go('today');
      }} />;
      break;
    case 'stopped':
      screen = <main><StopAdvice signal={result?.stoppedBySignal ?? ''} /><button class="big" onClick={() => { setLive(null); setResult(null); go('today'); }}>Retour</button></main>;
      break;
    case 'week': screen = <Week data={data} update={update} onEditClub={editClub} />; break;
    case 'history': screen = <History data={data} update={update} replaceAll={replaceAll} onEditClub={editClub} />; break;
    case 'profile': screen = <ProfileScreen data={data} update={update} onLibrary={() => go('library')} />; break;
    case 'library': screen = <Library onBack={() => go('profile')} />; break;
    default:
      screen = <Today data={data} update={update} go={go} start={(session, decision) => { unlockAudio(); setLive({ session, decision }); go('player'); }} />;
  }
  const tabs: [Route, string][] = [['today', 'Aujourd’hui'], ['week', 'Semaine'], ['history', 'Historique'], ['profile', 'Profil']];
  const hideTabs = route === 'debrief' || route === 'stopped';
  return (
    <>
      {updateBanner}
      {notice && route !== 'club' && <div class="card ok" style={{ margin: '12px' }}><div class="spread"><span>{notice}</span><button class="ghost small" onClick={() => setNotice(null)} aria-label="Fermer">✕</button></div></div>}
      {screen}
      {!hideTabs && <nav class="tabs">{tabs.map(([r, l]) => <button class={route === r ? 'on' : ''} onClick={() => go(r)}>{l}</button>)}</nav>}
    </>
  );
}
