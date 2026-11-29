'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { findCombo, confidence, TARGETS } from '../lib/target.js';
import { Badge, MatchCard, Notes, book, kickoff, longDate, num, pct } from './ui.js';

const euros = (x) => `${num(x)} €`;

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

const odd = (l) => `${l.estimated ? '≈ ' : ''}${num(l.odds)}`;

export default function App({ mode, date, generatedAt, warnings, legs, matches, aiEnabled }) {
  const [target, setTarget] = useState(2);
  const [stake, setStake] = useState(10);
  const [ai, setAi] = useState({});
  const [copied, setCopied] = useState(false);

  const combo = useMemo(() => findCombo(legs, target), [legs, target]);
  const conf = combo ? confidence(combo.prob) : null;
  const aiState = ai[target] || {};
  const safest = useMemo(() => {
    const seen = new Set();
    return [...legs].filter((l) => !l.estimated && l.odds >= 1.25).sort((a, b) => b.prob - a.prob)
      .filter((l) => (seen.has(l.matchId) ? false : seen.add(l.matchId))).slice(0, 5);
  }, [legs]);
  const days = [...new Set(matches.map((m) => m.kickoff.slice(0, 10)))].length;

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
      `Combiné cote ${combo.estimated ? '≈ ' : ''}${num(combo.odds)} (${pct(combo.prob)} estimés)`,
      ...combo.legs.map((l) => `• ${l.match} : ${l.pick} @ ${odd(l)}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* presse-papiers indisponible */ }
  }

  return (
    <main>
      <div className="subbar">
        <span>{longDate(date)} · {matches.length} matchs{days > 1 ? ' (aujourd\'hui et prochains jours)' : ''}</span>
        <span className={`pill mode-${mode}`}>{mode === 'demo' ? 'Démo' : 'En direct'}</span>
      </div>
      <Notes warnings={warnings} mode={mode} />

      <section className="panel picker">
        <h2>Quelle cote veux-tu ?</h2>
        <div className="chips" role="radiogroup" aria-label="Cote visée">
          {TARGETS.map((t) => (
            <button key={t} role="radio" aria-checked={t === target} className={`chip ${t === target ? 'on' : ''}`} onClick={() => setTarget(t)}>
              <small>cote</small>{num(t, t % 1 ? 1 : 0)}
            </button>
          ))}
        </div>
      </section>

      {!combo ? (
        <section className="panel empty">Pas assez de matchs à venir pour construire un combiné. Reviens un peu plus tard.</section>
      ) : (
        <section className="panel ticket">
          <div className="ticket-head">
            <Ring value={combo.prob} tone={conf.tone} />
            <div className="ticket-sum">
              <span className="label">Cote totale</span>
              <span className="big-odds">{combo.estimated ? '≈' : ''}{num(combo.odds)}</span>
              <span className={`conf ${conf.tone}`}>{conf.label}</span>
              <label className="stake">
                Mise
                <input type="number" min="1" step="1" inputMode="decimal" value={stake}
                  onChange={(e) => setStake(Math.max(0, Number(e.target.value) || 0))} />
                €
                <span className="gain">→ gain possible <strong>{euros(stake * combo.odds)}</strong></span>
              </label>
            </div>
          </div>
          {!combo.exact && <p className="note">Aucun combiné ne tombe pile sur {num(target, target % 1 ? 1 : 0)} : voici le plus proche.</p>}
          {combo.estimated && <p className="note soft">≈ : la cote double chance est estimée à partir du 1N2. Vérifie-la chez ton bookmaker.</p>}

          <ol className="legs">
            {combo.legs.map((l) => (
              <li key={l.matchId + l.outcome}>
                <Link href={`/match/${encodeURIComponent(l.matchId)}`} className="leg">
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
                    <strong>{odd(l)}</strong>
                    <span>{pct(l.prob)}</span>
                    <small>{book(l.book)}</small>
                  </div>
                </Link>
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
              {aiState.text && <div className="ai-text">{aiState.text.split('\n').filter(Boolean).map((t, i) => <p key={i}>{t.replace(/^-\s*/, '')}</p>)}</div>}
              {!aiEnabled && aiState.text && <small className="muted">Ajoute ANTHROPIC_API_KEY dans Vercel pour une analyse rédigée par l'IA.</small>}
            </div>
          )}
        </section>
      )}

      {safest.length > 0 && (
        <section className="panel">
          <h2>Les sélections les plus probables</h2>
          <ul className="safe">
            {safest.map((l) => (
              <li key={l.matchId + l.outcome}>
                <Link href={`/match/${encodeURIComponent(l.matchId)}`}>
                  <span className="safe-pct">{pct(l.prob)}</span>
                  <span className="safe-main"><strong>{l.pick}</strong><small>{l.match} · {kickoff(l.kickoff)}</small></span>
                  <span className="safe-odd">{num(l.odds)}<small>{book(l.book)}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="sec-head">
          <h2 className="h2">Prochains matchs</h2>
          <Link href="/matchs" className="more">Tout voir →</Link>
        </div>
        <div className="match-grid">
          {matches.slice(0, 6).map((m) => <MatchCard key={m.id} m={m} />)}
        </div>
      </section>

      <p className="muted small method">
        Méthode : 65 % consensus des bookmakers (marge retirée) + 35 % modèle statistique quand les statistiques sont disponibles.
        Mis à jour le {new Date(generatedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}.
      </p>
    </main>
  );
}
