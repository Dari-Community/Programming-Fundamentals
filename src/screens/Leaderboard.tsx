// Weekly league table from real weekly XP on Supabase. Signed-out learners see a prompt to sign in; no fake rows ever.
import { Fragment, useCallback, useEffect, useState } from "react";
import { useStore, weekXp } from "../store";
import { useT, mascotImg, Loading, Art } from "../components/ui";
import { PullToRefresh } from "../components/PullToRefresh";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { Avatar } from "../components/Avatar";
import { AccountSheet } from "../components/Account";
import { CountUp } from "../components/motion";
import { LEAGUES, LEAGUE_ICONS, zones, moveFor, type League } from "../lib/league";
import { cohortZones, cohortMove } from "../lib/cohorts";
import { CohortNote } from "../components/CohortNote";
import { addDays, daysBetween, fd, today, weekStart } from "../lib/text";
import type { LeagueResult } from "../lib/leaderboard";
import { useNet } from "../lib/net";

const RANK_KEY = "barfi-last-rank";

export default function Leaderboard({ onLearner }: { onLearner?(id: string): void }) {
  const t = useT();
  const user = useCloud((s) => s.user);
  const xp = useStore(weekXp);
  const [res, setRes] = useState<LeagueResult | null>(null);
  const [signIn, setSignIn] = useState(false);
  const [moved, setMoved] = useState(0);
  const online = useNet((n) => n.online);
  // soft: a pull-to-refresh keeps the table on screen while the new one loads.
  const load = useCallback(async (soft = false) => {
    if (!cloudEnabled) return setRes({ status: "nocloud" });
    if (!user) return setRes({ status: "signedout" });
    if (!soft) setRes(null);
    const r = await (await import("../lib/leaderboard")).loadLeague();
    if (r.status === "ok") {
      const key = `${RANK_KEY}:${r.week}`, prev = Number(localStorage.getItem(key)) || 0;
      setMoved(prev && r.myRank < prev ? prev - r.myRank : 0);
      localStorage.setItem(key, String(r.myRank));
    }
    setRes(r);
  }, [user]);
  useEffect(() => { if (online) void load(); }, [load, online]);

  const daysLeft = Math.max(1, daysBetween(today(), addDays(weekStart(today()), 7)));
  const header = (league?: League) => (
    <div className="league-head">
      <div className="league-badges" aria-hidden="true">{LEAGUES.map((l) => <span key={l} className={`lg-badge lg-${l} ${l === league ? "current" : ""} ${league && LEAGUES.indexOf(l) > LEAGUES.indexOf(league) ? "locked" : ""}`}><Art name={LEAGUE_ICONS[l]} /></span>)}</div>
      <h1 className="page-title">{league ? t.leagueTitle(t.leagueNames[league]) : t.league}</h1>
      <p className="page-sub">{t.leagueSub}<br /><b><Art name="hourglass" className="art-lead" />{t.weekEndsIn(fd(daysLeft))}</b></p>
      <p className="week-xp">{t.weekXp}: <b><CountUp value={xp} /></b> XP</p>
    </div>
  );

  if (!online) return (
    <>
      {header()}
      <div className="card empty-state" role="status"><img src={mascotImg("think")} alt="" /><p>{t.leagueOffline}</p></div>
    </>
  );
  if (!res) return <>{header()}<Loading /></>;
  if (res.status !== "ok") {
    const msg = res.status === "nocloud" ? t.leagueNoCloud : res.status === "signedout" ? t.leagueSignIn : res.status === "notready" ? t.leagueNotReady : t.leagueFailed;
    return (
      <>
        {header()}
        <div className="card empty-state">
          <img src={mascotImg(res.status === "signedout" ? "wave" : "think")} alt="" />
          <p>{msg}</p>
          {res.status === "signedout" && <button className="btn primary" onClick={() => setSignIn(true)}><Art name="cloud" className="art-lead" />{t.signInOrUp}</button>}
          {(res.status === "error" || res.status === "notready") && <button className="btn ghost" onClick={() => void load()}>{t.refresh}</button>}
        </div>
        {signIn && !user && <AccountSheet onClose={() => setSignIn(false)} />}
      </>
    );
  }
  const z = res.cohort ? cohortZones(res.rows.length, res.league) : zones(res.rows.length, res.league);
  const moveOf = res.cohort ? cohortMove : moveFor;
  return (
    <PullToRefresh onRefresh={() => load(true)} label={t.refresh}>
      {header(res.league)}
      {moved > 0 && <p className="rank-moved" role="status"><Art name="arrow-up" className="art-lead" />{t.rankMoved(fd(moved))}</p>}
      {res.cohort && <CohortNote size={res.rows.length} />}
      <ol className="card league-table">
        {res.rows.map((r, i) => {
          const move = moveOf(r.rank, res.rows.length, res.league, r.xp);
          return (
            <Fragment key={r.user_id}>
            {i === z.promote && z.promote > 0 && i > 0 && <li className="zone-line up" aria-hidden="true"><span>▲ {t.promoteZone}</span></li>}
            {z.demote > 0 && i === res.rows.length - z.demote && <li className="zone-line down" aria-hidden="true"><span>▼ {t.demoteZone}</span></li>}
            <li className={`lt-row ${r.me ? "me" : ""} move-${move}`} style={{ "--d": `${i * 40}ms` } as React.CSSProperties}>
              <span className={`lt-rank r${r.rank}`}>{r.rank <= 3 ? <Art name={(["medal-gold", "medal-silver", "medal-bronze"] as const)[r.rank - 1]} /> : fd(r.rank)}</span>
              {r.avatar ? <Avatar a={r.avatar} size={40} /> : <span className="lt-avatar-ph" aria-hidden="true"><Art name="paw" /></span>}
              {onLearner && !r.me
                ? <button type="button" className="lt-name lt-open" dir="auto" onClick={() => onLearner(r.user_id)}>{r.name}<small>{t.levelN(fd(r.level))}</small></button>
                : <span className="lt-name" dir="auto">{r.me ? `${r.name} (${t.you})` : r.name}<small>{t.levelN(fd(r.level))}</small></span>}
              <span className="lt-xp">{fd(r.xp)} XP</span>
              {move !== "stay" && <span className={`lt-move ${move}`} aria-label={move === "up" ? t.promoteZone : t.demoteZone}>{move === "up" ? "▲" : "▼"}</span>}
            </li>
            </Fragment>
          );
        })}
      </ol>
      {res.rows.length <= 1 && <p className="hint-line">{t.leagueAlone}</p>}
      <button className="btn ghost small ptr-fallback" onClick={() => void load()}>{t.refresh}</button>
    </PullToRefresh>
  );
}
