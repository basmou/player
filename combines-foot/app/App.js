'use client';

import { useMemo, useState } from 'react';
import { findCombo, confidence, TARGETS } from '../lib/target.js';

const BOOKS = { betclic_fr: 'Betclic', unibet_fr: 'Unibet', winamax_fr: 'Winamax', pmu_fr: 'PMU', netbet_fr: 'NetBet' };
const book = (k) => BOOKS[k] || k;
const pct = (p) => (p == null ? '–' : `${Math.round(p * 100)} %`);
const num = (x, d = 2) => x.toFixed(d).replace('.', ',');
const euros = (x) => `${num(x)} €`;

function kickoff(iso) {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

function hue(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function Badge({ name }) {
  const initials = name.replace(/[^A-Za-zÀ-ÿ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span className="badge-team" style={{ '--h': hue(name) }} aria-hidden="true">{initials || '?'}</span>;
}

function Ring({ value, tone }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className={`ring ${tone}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="ring-bg" />
        <circle cx="60" cy="60" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - value)} />
      </svg>
      <div className="ring-label">
        <strong>{pct(value)}</strong>
        <span>de chances</span>
      </div>
    </div>
  );
}

function Bar1N2({ m }) {
  const src = m.market?.h2h;
  if (!src) return null;
  const p = ['home', 'draw', 'away'].map((k) => {
    const market = src[k].fairProb;
    const model = m.model?.[k];
    return model == null ? market : 0.65 * market + 0.35 * model;
  });
  return (
    <div className="bar3" aria-label={`1 ${pct(p[0])}, nul ${pct(p[1])}, 2 ${pct(p[2])}`}>
      <span style={{ width: `${p[0] * 100}%` }} className="b-home">{p[0] > 0.12 ? pct(p[0]) : ''}</span>
      <span style={{ width: `${p[1] * 100}%` }} className="b-draw">{p[1] > 0.12 ? pct(p[1]) : ''}</span>
      <span style={{ width: `${p[2] * 100}%` }} className="b-away">{p[2] > 0.12 ? pct(p[2]) : ''}</span>
    </div>
  );
}

export default function App({ mode, date, generatedAt, warnings, legs, matches, aiEnabled }) {
  const [target, setTarget] = useState(2);
  const [stake, setStake] = useState(10);
  const [ai, setAi] = useState({}); // cote -> { loading, text, source, error }
  const [copied, setCopied] = useState(false);

  const combo = useMemo(() => findCombo(legs, target), [legs, target]);
  const conf = combo ? confidence(combo.prob) : null;
  const dateLabel = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'Europe/Paris' }).format(new Date(`${date}T12:00:00Z`));
  const aiState = ai[target] || {};

  async function runAi() {
    setAi((s) => ({ ...s, [target]: { loading: true } }));
    try {
      const res = await fetch(`/api/analyse?cote=${target}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erreur');
      setAi((s) => ({ ...s, [target]: json }));
    } catch (e) {
      setAi((s) => ({ ...s, [target]: { error: e.message } }));
    }
  }

  async function copyTicket() {
    if (!combo) return;
    const text = [
      `Combiné cote ${num(combo.odds)} (${pct(combo.prob)} estimés)`,
      ...combo.legs.map((l) => `• ${l.match} : ${l.pick} @ ${num(l.odds)}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* presse-papiers indisponible */ }
  }

  return (
    <main className="wrap">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path d="M12 7l4 3-1.5 4.5h-5L8 10z" /></svg>
          </span>
          <div>
            <h1 className="title">Combinés du jour</h1>
            <p className="sub">{dateLabel} · {matches.length} matchs analysés</p>
          </div>
        </div>
        <span className={`pill mode-${mode}`}>
          {mode === 'demo' ? 'Démo' : mode === 'live' ? 'En direct' : 'Cotes seules'}
        </span>
      </header>

      {mode === 'demo' && (
        <p className="alert">Mode démo : équipes, cotes et statistiques <strong>fictives</strong>. Ajoute les clés API dans Vercel pour les vraies données.</p>
      )}
      {warnings.map((w) => <p key={w} className="alert">{w}</p>)}

      <section className="panel picker">
        <h2>Quelle cote veux-tu ?</h2>
        <div className="chips" role="radiogroup" aria-label="Cote visée">
          {TARGETS.map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={t === target}
              className={`chip ${t === target ? 'on' : ''}`}
              onClick={() => setTarget(t)}
            >
              <small>cote</small>{num(t, t % 1 ? 1 : 0)}
            </button>
          ))}
        </div>
      </section>

      {!combo ? (
        <section className="panel empty">Pas assez de matchs aujourd'hui pour construire un combiné.</section>
      ) : (
        <section className="panel ticket">
          <div className="ticket-head">
            <Ring value={combo.prob} tone={conf.tone} />
            <div className="ticket-sum">
              <span className="label">Cote totale</span>
              <span className="big-odds">{num(combo.odds)}</span>
              <span className={`conf ${conf.tone}`}>{conf.label}</span>
              <label className="stake">
                Mise
                <input
                  type="number" min="1" step="1" inputMode="decimal" value={stake}
                  onChange={(e) => setStake(Math.max(0, Number(e.target.value) || 0))}
                />
                €
                <span className="gain">→ gain possible <strong>{euros(stake * combo.odds)}</strong></span>
              </label>
            </div>
          </div>
          {!combo.exact && (
            <p className="note">Aucun combiné ne tombe pile sur {num(target, 1)} aujourd'hui : voici le plus proche.</p>
          )}

          <ol className="legs">
            {combo.legs.map((l) => (
              <li key={l.matchId + l.outcome} className="leg">
                <div className="leg-teams">
                  <Badge name={l.match.split(' - ')[0]} />
                  <Badge name={l.match.split(' - ')[1] || '?'} />
                </div>
                <div className="leg-main">
                  <span className="meta">{l.league} · {kickoff(l.kickoff)}</span>
                  <span className="match">{l.match}</span>
                  <span className="pick">{l.pick}</span>
                  <span className="pbar"><span style={{ width: `${l.prob * 100}%` }} /></span>
                </div>
                <div className="leg-odds">
                  <strong>{num(l.odds)}</strong>
                  <span>{pct(l.prob)}</span>
                  <small>{book(l.book)}</small>
                </div>
              </li>
            ))}
          </ol>

          <div className="actions">
            <button className="btn primary" onClick={runAi} disabled={aiState.loading}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.3L20 10l-5.8 1.7L12 18l-2.2-6.3L4 10l5.8-1.7z" /></svg>
              {aiState.loading ? 'Analyse en cours…' : 'Analyse IA du combiné'}
            </button>
            <button className="btn ghost" onClick={copyTicket}>{copied ? 'Copié !' : 'Copier le ticket'}</button>
          </div>

          {(aiState.text || aiState.error || aiState.loading) && (
            <div className="ai">
              <span className="ai-tag">{aiState.source === 'ia' ? 'Analyse IA (Claude)' : 'Analyse automatique'}</span>
              {aiState.loading && <div className="shimmer"><span /><span /><span /></div>}
              {aiState.error && <p className="err">{aiState.error}</p>}
              {aiState.text && <div className="ai-text">{aiState.text.split('\n').map((t, i) => <p key={i}>{t.replace(/^-\s*/, '')}</p>)}</div>}
              {!aiEnabled && aiState.text && (
                <small className="muted">Ajoute ANTHROPIC_API_KEY dans Vercel pour une analyse rédigée par l'IA.</small>
              )}
            </div>
          )}
        </section>
      )}

      <section>
        <h2 className="h2">Tous les matchs</h2>
        <div className="match-grid">
          {matches.map((m) => (
            <details key={m.id} className="panel mcard">
              <summary>
                <span className="meta">{m.league} · {kickoff(m.kickoff)}</span>
                <span className="mteams">
                  <Badge name={m.home} /> {m.home}
                  <em>vs</em>
                  {m.away} <Badge name={m.away} />
                </span>
                <Bar1N2 m={m} />
                <span className="odds3">
                  {['home', 'draw', 'away'].map((k, i) => (
                    <span key={k}><em>{['1', 'N', '2'][i]}</em>{m.market?.h2h?.[k] ? num(m.market.h2h[k].bestOdds) : '–'}</span>
                  ))}
                </span>
              </summary>
              <div className="mdetail">
                {m.expectedGoals && (
                  <p className="xg">Buts attendus <strong>{num(m.expectedGoals.home)}</strong> – <strong>{num(m.expectedGoals.away)}</strong>
                    {m.market?.totals && <> · +2,5 buts : {pct(m.market.totals.over.fairProb)}</>}
                  </p>
                )}
                {m.factors.length ? (
                  <ul>{m.factors.map((f) => <li key={f.key}><strong>{f.label}</strong> {f.text}</li>)}</ul>
                ) : <p className="muted">Pas de statistiques pour ce match : seules les cotes sont utilisées.</p>}
              </div>
            </details>
          ))}
        </div>
      </section>

      <footer className="foot">
        <p><strong>Aucune analyse ne garantit un gain.</strong> Les pourcentages sont des estimations : un combiné à 40 % perd 6 fois sur 10. Ne mise que ce que tu peux perdre. Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13.</p>
        <p className="muted">Méthode : 65 % cotes des bookmakers (sans marge) + 35 % modèle statistique (domicile/extérieur, forme, absences, confrontations). Mis à jour le {new Date(generatedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}.</p>
      </footer>
    </main>
  );
}
