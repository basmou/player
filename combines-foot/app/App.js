'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { FRONTIER, findCombos } from '../lib/target.js';
import { applyIntent, parseIntent } from '../lib/intent.js';
import { useStore } from './store.js';
import { MatchTable, OddsButton, Until } from './odds.js';
import { Frontier, Ring, Simulator } from './viz.js';
import { Num, Seg } from './fx.js';
import { Grade, Notes, ProbBar, cote, euro, groupLegs, hour, longDate, num, parisDay, pct } from './ui.js';

const EXAMPLES = ['cote 3 premier league sans nul', '2 matchs ce soir', 'cote 2 liga', 'cote 5'];
const EMPTY = { leagues: [], markets: null, noDraw: false, allowEst: false, todayOnly: false, safe: false, chips: [] };
const nearest = (t) => FRONTIER.reduce((b, v, i) => (Math.abs(Math.log(v / t)) < Math.abs(Math.log(FRONTIER[b] / t)) ? i : b), 0);

function AiText({ state }) {
  if (!state) return null;
  return (
    <div className="ai glass-inset">
      <div className="ai-h">Analyse</div>
      {state.loading && <div className="skel"><span /><span /><span /></div>}
      {state.error && <p className="neg">{state.error}</p>}
      {state.text && state.text.split('\n').filter(Boolean).map((t, i) => <p key={i}>{t.replace(/^-\s*/, '')}</p>)}
    </div>
  );
}

const Search = () => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>;

export default function App({ mode, date, generatedAt, warnings, legs, matches }) {
  const store = useStore();
  const [q, setQ] = useState('');
  const [f, setF] = useState(EMPTY);
  const [maxLegs, setMaxLegs] = useState(4);
  const [idx, setIdx] = useState(3); // cote 2
  const [opt, setOpt] = useState(0);
  const [points, setPoints] = useState([]);
  const [ai, setAi] = useState({});
  const [bets, setBets] = useState(50);
  const [ph, setPh] = useState(0);
  const input = useRef(null);
  const [guide, setGuide] = useState(false);
  useEffect(() => { try { setGuide(!localStorage.getItem('tribune.guide')); } catch { /* rien */ } }, []);
  const closeGuide = () => { setGuide(false); try { localStorage.setItem('tribune.guide', '1'); } catch { /* rien */ } };

  const allLeagues = useMemo(() => [...new Set(matches.map((m) => m.league))], [matches]);
  const hasToday = matches.some((m) => parisDay(m.kickoff) === date);
  const pool = useMemo(() => applyIntent(legs, f, { today: date, dayOf: parisDay }), [legs, f, date]);

  useEffect(() => {
    const t = setInterval(() => setPh((x) => (x + 1) % EXAMPLES.length), 3200);
    return () => clearInterval(t);
  }, []);

  // Calcul progressif de la courbe (un point toutes les quelques ms pour ne pas figer la page)
  useEffect(() => {
    let alive = true;
    const out = FRONTIER.map((target) => ({ target, combo: undefined }));
    setPoints(out.map((p) => ({ ...p })));
    let i = 0;
    const step = () => {
      if (!alive || i >= FRONTIER.length) return;
      const c = findCombos(pool, FRONTIER[i], { maxLegs }, 1)[0] || null;
      out[i] = { target: FRONTIER[i], combo: c && (c.exact || Math.abs(Math.log(c.odds / FRONTIER[i])) < 0.2) ? c : null };
      i++;
      setPoints(out.map((p) => ({ ...p })));
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
    return () => { alive = false; };
  }, [pool, maxLegs]);

  const target = FRONTIER[idx];
  const alts = useMemo(() => (points[idx]?.combo ? findCombos(pool, target, { maxLegs }, 3) : []), [points, idx, pool, target, maxLegs]);
  const combo = alts[Math.min(opt, alts.length - 1)];
  const sig = combo ? combo.legs.map((l) => l.matchId + l.outcome).join('|') : '';
  const loading = points.some((p) => p.combo === undefined);

  const safest = useMemo(() => {
    const seen = new Set();
    return [...legs].filter((l) => l.odds >= 1.2 && !l.estimated).sort((a, b) => b.score - a.score)
      .filter((l) => (seen.has(l.matchId) ? false : seen.add(l.matchId))).slice(0, 6);
  }, [legs]);
  const values = useMemo(() => legs.filter((l) => !l.estimated && l.edge > 0.01 && l.prob >= 0.3).sort((a, b) => b.edge - a.edge).slice(0, 6), [legs]);
  const legsByMatch = useMemo(() => groupLegs(legs), [legs]);

  function run(text) {
    const it = parseIntent(text, allLeagues);
    setF({ ...EMPTY, ...it, allowEst: Boolean(f.allowEst && it.allowEst !== false) });
    if (it.maxLegs) setMaxLegs(it.maxLegs);
    if (it.target) setIdx(nearest(it.target));
    setOpt(0);
  }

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
      <div className="hello">
        <div>
          <span className="eyebrow">{longDate(date)}</span>
          <h1>Combinés du jour</h1>
          <p>{matches.length} matchs · {allLeagues.length} compétitions · cotes relevées à {updated}</p>
        </div>
      </div>
      <Notes warnings={warnings} mode={mode} />

      {guide && (
        <section className="glass guide">
          <ol>
            <li><b>Choisis ta cote</b><span>avec les raccourcis, le curseur, ou en l'écrivant</span></li>
            <li><b>Mets au coupon</b><span>ou ajoute toi-même des cotes en cliquant dessus</span></li>
            <li><b>Joue au tabac</b><span>imprime ou recopie le ticket, corrige les cotes si besoin</span></li>
          </ol>
          <button className="btn" onClick={closeGuide}>Compris</button>
        </section>
      )}

      <section className="glass studio">
        <form className="cmd" onSubmit={(e) => { e.preventDefault(); run(q); }}>
          <Search />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Ex. : ${EXAMPLES[ph]}`} aria-label="Décris le combiné que tu veux" />
          {q && <button type="button" className="cmd-x" onClick={() => { setQ(''); setF(EMPTY); }} aria-label="Effacer">×</button>}
          <button type="submit" className="cmd-go">Générer</button>
        </form>
        <div className="cmd-chips">
          {f.chips.length ? f.chips.map((c) => <span key={c} className="tag on">{c}</span>)
            : EXAMPLES.slice(0, 4).map((e) => <button key={e} className="tag" onClick={() => { setQ(e); run(e); }}>{e}</button>)}
        </div>

        <div className="presets">
          {[['Sûr', 1.5], ['Équilibré', 2.5], ['Audacieux', 5]].map(([name, tg]) => {
            const k = FRONTIER.indexOf(tg);
            const c = points[k]?.combo;
            return (
              <button key={name} className={`preset ${idx === k ? 'on' : ''}`} onClick={() => { setIdx(k); setOpt(0); }} disabled={!c}>
                <span>{name}</span>
                <b>{c === undefined ? '…' : c ? num(c.odds) : '–'}</b>
                <small>{c ? `${pct(c.prob)} · ${c.legs.length} sél.` : c === undefined ? 'calcul' : 'indisponible'}</small>
              </button>
            );
          })}
        </div>

        <div className="studio-grid">
          <div className="studio-l">
            <div className="row-h">
              <h2>Meilleure chance possible pour chaque cote</h2>
              <Seg label="Sélections max" value={maxLegs} onChange={(n) => { setMaxLegs(n); setOpt(0); }} options={[2, 3, 4, 5].map((n) => ({ value: n, label: `${n} max` }))} />
            </div>
            <Frontier points={points} idx={idx} onPick={(i) => { setIdx(i); setOpt(0); }} />
            <div className="slider">
              <input type="range" min="0" max={FRONTIER.length - 1} step="1" value={idx} onChange={(e) => { setIdx(Number(e.target.value)); setOpt(0); }} aria-label="Cote visée" style={{ '--p': `${(idx / (FRONTIER.length - 1)) * 100}%` }} />
              <div className="slider-l"><span>Prudent</span><b>Cote visée {cote(target)}</b><span>Audacieux</span></div>
            </div>
            <div className="toggles">
              <label className="switch"><input type="checkbox" checked={f.todayOnly} disabled={!hasToday} onChange={(e) => setF({ ...f, todayOnly: e.target.checked })} /><i />Aujourd'hui seulement</label>
              <label className="switch"><input type="checkbox" checked={f.allowEst} onChange={(e) => setF({ ...f, allowEst: e.target.checked })} /><i />Autres paris (cotes ≈)</label>
              <label className="switch"><input type="checkbox" checked={f.noDraw} onChange={(e) => setF({ ...f, noDraw: e.target.checked })} /><i />Sans nul</label>
            </div>
          </div>

          <div className="studio-r">
            {!combo ? (
              <div className="empty">{loading ? 'Calcul en cours…' : 'Aucun combiné possible ici. Change la cote ou élargis les filtres.'}</div>
            ) : (
              <>
                <div className="verdict">
                  <Ring p={combo.prob} />
                  <div className="verdict-n">
                    <span className="lbl">Cote totale</span>
                    <b className="big">{combo.estimated ? '≈' : ''}<Num value={combo.odds} format={(x) => num(x)} /></b>
                    <span className="sub2"><Grade g={combo.grade} /> {combo.legs.length} sélection{combo.legs.length > 1 ? 's' : ''}</span>
                    <span className="sub2">{euro(store.stake)} → <b><Num value={store.stake * combo.odds} format={(x) => euro(x)} /></b></span>
                  </div>
                </div>
                {alts.length > 1 && (
                  <Seg className="full" label="Variantes" value={Math.min(opt, alts.length - 1)} onChange={setOpt} options={alts.map((c, i) => ({ value: i, label: `${i === 0 ? 'Meilleur' : `Alt. ${i}`} ${pct(c.prob)}` }))} />
                )}
                <div className="act">
                  <button className="btn glass-btn" onClick={runAi} disabled={ai[sig]?.loading}>{ai[sig]?.loading ? 'Analyse…' : 'Analyser'}</button>
                  <button className="btn primary" onClick={() => store.replace(combo.legs)}>Mettre au coupon</button>
                </div>
              </>
            )}
          </div>
        </div>

        {combo && (
          <>
            <ul className="legs">
              {combo.legs.map((l, i) => (
                <li key={l.matchId + l.outcome} className="leg glass-inset" style={{ '--d': `${i * 60}ms` }}>
                  <span className="leg-n">{i + 1}</span>
                  <div className="leg-main">
                    <Link href={`/match/${encodeURIComponent(l.matchId)}`} className="leg-m">{l.match}</Link>
                    <span className="leg-p">{l.pick}</span>
                    <span className="leg-meta">{l.league} · {hour(l.kickoff)} <Until iso={l.kickoff} /> · cote juste {num(l.fair)}</span>
                    <span className="why">{l.why?.map((w) => <i key={w} className={w === 'Cote à vérifier' ? 'warn' : ''}>{w}</i>)}</span>
                  </div>
                  <div className="leg-pr"><b>{pct(l.prob)}</b><ProbBar p={l.prob} tone="pos" /></div>
                  <Grade g={l.grade} />
                  <OddsButton leg={l} />
                </li>
              ))}
            </ul>
            {!combo.exact && <p className="fine">Aucun combiné ne tombe pile sur {cote(target)} : voici le plus proche.</p>}
            {combo.estimated && <p className="fine">≈ cote estimée, à vérifier au tabac.</p>}
            <AiText state={ai[sig]} />
          </>
        )}
      </section>

      {combo && (
        <section className="glass card">
          <header className="card-h">
            <div><h2>Simulateur</h2><p>Ce combiné joué {bets} fois à {euro(store.stake)}, cagnotte de départ {euro(store.settings.bankroll)}</p></div>
            <Seg label="Nombre de paris" value={bets} onChange={setBets} options={[20, 50, 100].map((n) => ({ value: n, label: `${n} paris` }))} />
          </header>
          <Simulator prob={combo.prob} odds={combo.odds} stake={Math.max(1, store.stake)} bankroll={Math.max(store.stake, store.settings.bankroll)} bets={bets} />
          <p className="fine">Ligne verte : cas médian. Zone claire : 8 cas sur 10.</p>
        </section>
      )}

      <div className="grid2">
        <section className="glass card">
          <header className="card-h"><div><h2>Les plus sûres</h2><p>une par match, classées par fiabilité</p></div><Link href="/explorer" className="more">Explorer →</Link></header>
          <ul className="picks">
            {safest.map((l) => (
              <li key={l.matchId + l.outcome}>
                <div className="pk-p"><b>{pct(l.prob)}</b><ProbBar p={l.prob} tone="pos" /></div>
                <div className="pk-m"><b>{l.pick}</b><span>{l.match} · {hour(l.kickoff)}</span></div>
                <Grade g={l.grade} />
                <OddsButton leg={l} />
              </li>
            ))}
          </ul>
        </section>
        <section className="glass card">
          <header className="card-h"><div><h2>Value bets</h2><p>cotes payées plus qu'elles ne valent</p></div><Link href="/value" className="more">Tout voir →</Link></header>
          {values.length === 0 ? <div className="empty">Aucune cote au-dessus de sa valeur juste pour l'instant.</div> : (
            <ul className="picks">
              {values.map((l) => (
                <li key={l.matchId + l.outcome}>
                  <div className="pk-p"><b className="pos">+{pct(l.edge, 1)}</b><span className="tiny">espérance</span></div>
                  <div className="pk-m"><b>{l.pick}</b><span>{l.match} · juste {num(l.fair)}</span></div>
                  <Grade g={l.grade} />
                  <OddsButton leg={l} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="glass card flush">
        <header className="card-h"><div><h2>Programme</h2><p>clique sur une cote pour l'ajouter au coupon</p></div><Link href="/matchs" className="more">Tous les matchs ({matches.length}) →</Link></header>
        <MatchTable matches={matches.slice(0, 10)} legsByMatch={legsByMatch} showDay />
      </section>
    </>
  );
}
