'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { findCombos, TARGETS } from '../lib/target.js';
import { useStore } from './store.js';
import { MatchTable, OddsButton } from './odds.js';
import { Grade, Notes, PageHead, Panel, ProbBar, cote, euro, groupLegs, hour, longDate, num, oddTxt, parisDay, pct } from './ui.js';

const LEGS_MAX = [2, 3, 4, 5];

function Kpi({ label, value, sub, tone }) {
  return (
    <div className="kpi">
      <span className="kpi-l">{label}</span>
      <b className={`kpi-v ${tone || ''}`}>{value}</b>
      {sub && <span className="kpi-s">{sub}</span>}
    </div>
  );
}

function AiText({ state }) {
  if (!state) return null;
  return (
    <div className="ai">
      <div className="ai-h">{state.source === 'ia' ? 'Analyse IA' : 'Analyse automatique'}</div>
      {state.loading && <div className="skel"><span /><span /><span /></div>}
      {state.error && <p className="neg">{state.error}</p>}
      {state.text && state.text.split('\n').filter(Boolean).map((t, i) => <p key={i}>{t.replace(/^-\s*/, '')}</p>)}
    </div>
  );
}

export default function App({ mode, date, generatedAt, warnings, legs, matches }) {
  const store = useStore();
  const [target, setTarget] = useState(2);
  const [maxLegs, setMaxLegs] = useState(4);
  const [todayOnly, setTodayOnly] = useState(false);
  const [allowEst, setAllowEst] = useState(true);
  const [leagues, setLeagues] = useState([]); // vide = toutes
  const [opt, setOpt] = useState(0);
  const [ai, setAi] = useState({});

  const allLeagues = useMemo(() => [...new Set(matches.map((m) => m.league))], [matches]);
  const hasToday = matches.some((m) => parisDay(m.kickoff) === date);

  const pool = useMemo(() => legs.filter((l) =>
    (allowEst || !l.estimated)
    && (!leagues.length || leagues.includes(l.league))
    && (!todayOnly || parisDay(l.kickoff) === date)), [legs, allowEst, leagues, todayOnly, date]);

  const combos = useMemo(() => findCombos(pool, target, { maxLegs }), [pool, target, maxLegs]);
  const combo = combos[Math.min(opt, combos.length - 1)];
  const sig = combo ? combo.legs.map((l) => l.matchId + l.outcome).join('|') : '';

  const safest = useMemo(() => {
    const seen = new Set();
    return [...legs].filter((l) => l.odds >= 1.2).sort((a, b) => b.score - a.score)
      .filter((l) => (seen.has(l.matchId) ? false : seen.add(l.matchId))).slice(0, 8);
  }, [legs]);
  const values = useMemo(() => legs.filter((l) => !l.estimated && l.edge > 0.01 && l.prob >= 0.3).sort((a, b) => b.edge - a.edge).slice(0, 8), [legs]);
  const legsByMatch = useMemo(() => groupLegs(legs), [legs]);
  const next = matches.slice(0, 12);

  function pick(fn) { setOpt(0); fn(); }

  async function runAi() {
    setAi((s) => ({ ...s, [sig]: { loading: true } }));
    try {
      const res = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ legs: combo.legs.map((l) => ({ matchId: l.matchId, outcome: l.outcome })) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Analyse indisponible');
      setAi((s) => ({ ...s, [sig]: json }));
    } catch (e) {
      setAi((s) => ({ ...s, [sig]: { error: e.message } }));
    }
  }

  const updated = new Date(generatedAt).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <PageHead title="Tableau de bord" sub={`${longDate(date)} · ${matches.length} matchs analysés · ${allLeagues.length} compétitions`}>
        <span className={`live ${mode}`}>{mode === 'demo' ? 'Démo' : 'Données réelles'}</span>
        <span className="muted">Mis à jour à {updated}</span>
      </PageHead>
      <Notes warnings={warnings} mode={mode} />

      <div className="kpis">
        <Kpi label="Matchs analysés" value={matches.length} sub={hasToday ? `dont ${matches.filter((m) => parisDay(m.kickoff) === date).length} aujourd'hui` : 'prochains jours'} />
        <Kpi label="Sélection la plus sûre" value={safest[0] ? pct(safest[0].prob) : '–'} sub={safest[0] ? `${safest[0].short} · ${safest[0].match}` : ''} tone="pos" />
        <Kpi label="Value bets détectés" value={values.length} sub="cote supérieure à la cote juste" />
        <Kpi label="Prochain coup d'envoi" value={matches[0] ? hour(matches[0].kickoff) : '–'} sub={matches[0] ? `${matches[0].home} - ${matches[0].away}` : ''} />
      </div>

      <Panel title="Générateur de combinés" right={<span className="muted">Le combiné le plus probable pour ta cote</span>} className="gen">
        <div className="gen-ctrl">
          <div className="ctrl">
            <span className="ctrl-l">Cote visée</span>
            <div className="seg">
              {TARGETS.map((t) => <button key={t} className={t === target ? 'on' : ''} onClick={() => pick(() => setTarget(t))}>{cote(t)}</button>)}
            </div>
          </div>
          <div className="ctrl">
            <span className="ctrl-l">Sélections max</span>
            <div className="seg">
              {LEGS_MAX.map((n) => <button key={n} className={n === maxLegs ? 'on' : ''} onClick={() => pick(() => setMaxLegs(n))}>{n}</button>)}
            </div>
          </div>
          <div className="ctrl">
            <span className="ctrl-l">Options</span>
            <div className="checks">
              <label><input type="checkbox" checked={todayOnly} disabled={!hasToday} onChange={(e) => pick(() => setTodayOnly(e.target.checked))} /> Aujourd'hui seulement</label>
              <label><input type="checkbox" checked={allowEst} onChange={(e) => pick(() => setAllowEst(e.target.checked))} /> Cotes estimées (≈)</label>
            </div>
          </div>
        </div>
        <div className="chips">
          <button className={!leagues.length ? 'on' : ''} onClick={() => pick(() => setLeagues([]))}>Toutes</button>
          {allLeagues.map((lg) => (
            <button key={lg} className={leagues.includes(lg) ? 'on' : ''}
              onClick={() => pick(() => setLeagues((x) => (x.includes(lg) ? x.filter((y) => y !== lg) : [...x, lg])))}>{lg}</button>
          ))}
        </div>

        {!combo ? (
          <div className="empty">Aucun combiné possible avec ces filtres. Élargis les compétitions ou autorise plus de sélections.</div>
        ) : (
          <>
            <div className="opts" role="tablist">
              {combos.map((c, i) => (
                <button key={i} role="tab" aria-selected={i === opt} className={`opt ${i === opt ? 'on' : ''}`} onClick={() => setOpt(i)}>
                  <span className="opt-n">Option {i + 1}{i === 0 && <em>Recommandée</em>}</span>
                  <span className="opt-v"><b>{c.estimated ? '≈' : ''}{num(c.odds)}</b><span>{pct(c.prob)}</span><Grade g={c.grade} /></span>
                  <span className="opt-s">{c.legs.length} sélection{c.legs.length > 1 ? 's' : ''}</span>
                </button>
              ))}
            </div>

            {!combo.exact && <div className="notice">Aucun combiné ne tombe pile sur {cote(target)} avec ces filtres : voici le plus proche.</div>}

            <table className="tbl legs-tbl">
              <thead>
                <tr><th>Match</th><th>Sélection</th><th className="r">Proba</th><th className="c">Fiab.</th><th className="r">Cote juste</th><th className="r">Cote</th></tr>
              </thead>
              <tbody>
                {combo.legs.map((l) => (
                  <tr key={l.matchId + l.outcome}>
                    <td>
                      <Link href={`/match/${encodeURIComponent(l.matchId)}`} className="strong">{l.match}</Link>
                      <small className="sub">{l.league} · {hour(l.kickoff)}</small>
                    </td>
                    <td>{l.pick}<small className="sub">{l.market}</small></td>
                    <td className="r"><b>{pct(l.prob)}</b><ProbBar p={l.prob} /></td>
                    <td className="c"><Grade g={l.grade} /></td>
                    <td className="r muted">{num(l.fair)}</td>
                    <td className="r"><OddsButton leg={l} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="gen-foot">
              <div className="gen-tot">
                <div><span>Cote totale</span><b>{combo.estimated ? '≈' : ''}{num(combo.odds)}</b></div>
                <div><span>Probabilité</span><b>{pct(combo.prob)}</b></div>
                <div><span>Pour 10 €</span><b>{euro(10 * combo.odds)}</b></div>
                <div><span>Perd environ</span><b className="neg">{Math.round((1 - combo.prob) * 10)} fois sur 10</b></div>
              </div>
              <div className="gen-act">
                <button className="btn" onClick={runAi} disabled={ai[sig]?.loading}>{ai[sig]?.loading ? 'Analyse…' : 'Analyse IA'}</button>
                <button className="btn primary" onClick={() => store.replace(combo.legs)}>Mettre au coupon</button>
              </div>
            </div>
            {combo.estimated && <p className="fine">≈ Cote estimée à partir des autres marchés : vérifie la vraie cote au tabac et corrige-la dans le coupon.</p>}
            <AiText state={ai[sig]} />
          </>
        )}
      </Panel>

      <div className="grid2">
        <Panel title="Les plus sûres du jour" right={<span className="muted">une par match</span>} flush>
          <table className="tbl">
            <tbody>
              {safest.map((l) => (
                <tr key={l.matchId + l.outcome}>
                  <td className="w-pct"><b>{pct(l.prob)}</b><ProbBar p={l.prob} tone="pos" /></td>
                  <td><span className="strong">{l.pick}</span><small className="sub">{l.match} · {hour(l.kickoff)}</small></td>
                  <td className="c"><Grade g={l.grade} /></td>
                  <td className="r"><OddsButton leg={l} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Value bets" right={<Link href="/value" className="more">Tout voir</Link>} flush>
          {values.length === 0 ? <div className="empty">Aucune cote au-dessus de sa valeur juste pour l'instant.</div> : (
            <table className="tbl">
              <tbody>
                {values.map((l) => (
                  <tr key={l.matchId + l.outcome}>
                    <td className="w-pct"><b className="pos">+{pct(l.edge, 1)}</b><small className="sub">espérance</small></td>
                    <td><span className="strong">{l.pick}</span><small className="sub">{l.match} · {pct(l.prob)} · juste {num(l.fair)}</small></td>
                    <td className="r"><OddsButton leg={l} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      <Panel title="Programme" right={<Link href="/matchs" className="more">Tous les matchs ({matches.length})</Link>} flush>
        <MatchTable matches={next} legsByMatch={legsByMatch} showDay={!hasToday || matches.some((m) => parisDay(m.kickoff) !== date)} />
      </Panel>

      <p className="fine">
        Méthode : consensus des bookmakers français sans leur marge (65 %) + modèle statistique (35 %) quand il est disponible.
        Les marchés ≈ sont déduits d'une loi de Poisson ajustée sur les cotes. <Link href="/methode">En savoir plus</Link>
      </p>
    </>
  );
}
