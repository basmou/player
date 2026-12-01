'use client';

import { useEffect, useState } from 'react';
import { couponTotals, suggestedStake, useStore } from './store.js';
import { Grade, book, euro, hour, num, pct } from './ui.js';
import { gradeOf } from '../lib/target.js';

function AiBox({ state }) {
  if (!state) return null;
  return (
    <div className="ai glass-inset">
      <div className="ai-h">{state.source === 'ia' ? 'Analyse IA' : 'Analyse automatique'}</div>
      {state.loading && <div className="skel"><span /><span /><span /></div>}
      {state.error && <p className="neg">{state.error}</p>}
      {state.text && state.text.split('\n').filter(Boolean).map((t, i) => <p key={i}>{t.replace(/^-\s*/, '')}</p>)}
    </div>
  );
}

export default function Coupon() {
  const s = useStore();
  const [ai, setAi] = useState(null);
  const [shared, setShared] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const sig = s.items.map((i) => i.key).join('|');
  useEffect(() => setAi(null), [sig]);

  const t = couponTotals(s.items, s.stake);
  const started = s.items.filter((i) => Date.parse(i.kickoff) <= now);
  const weakest = [...s.items].sort((a, b) => a.prob - b.prob)[0];
  const estimated = s.items.filter((i) => i.estimated && !i.myOdds).length;
  const sug = suggestedStake(t.prob, t.odds, s.settings.bankroll);

  async function analyse() {
    setAi({ loading: true });
    try {
      const res = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ legs: s.items.map((i) => ({ matchId: i.matchId, outcome: i.outcome })) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Analyse indisponible');
      setAi(json);
    } catch (e) {
      setAi({ error: e.message });
    }
  }

  async function share() {
    const url = `${location.origin}/coupon?c=${encodeURIComponent(s.items.map((i) => i.key).join(','))}`;
    const text = [`Mon combiné, cote ${num(t.odds)} (${pct(t.prob)} estimés)`, ...s.items.map((i) => `• ${i.match} : ${i.pick} @ ${num(i.myOdds || i.odds)}`), url].join('\n');
    try {
      if (navigator.share) await navigator.share({ title: 'Mon combiné', text });
      else await navigator.clipboard.writeText(text);
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } catch { /* partage annulé */ }
  }

  function save() {
    s.saveBet({
      stake: s.stake,
      odds: t.odds,
      prob: t.prob,
      legs: s.items.map((i) => ({ match: i.match, pick: i.pick, odds: i.myOdds || i.odds, kickoff: i.kickoff, matchId: i.matchId, outcome: i.outcome })),
    });
    s.notify('Pari enregistré dans « Mes paris »');
  }

  const body = (
    <div className="slip">
      <header className="slip-h">
        <h2>Mon coupon {t.n > 0 && <span className="count">{t.n}</span>}</h2>
        {t.n > 0 && <button className="link" onClick={s.clear}>Vider</button>}
        <button className="slip-close" onClick={() => s.setOpen(false)} aria-label="Fermer">×</button>
      </header>

      {t.n === 0 ? (
        <div className="slip-empty">
          <p><strong>Ton coupon est vide.</strong></p>
          <p>Clique sur une cote pour l'ajouter, ou sur « Mettre au coupon » dans le générateur de combinés.</p>
        </div>
      ) : (
        <>
          <ul className="slip-list">
            {s.items.map((i) => (
              <li key={i.key} className={Date.parse(i.kickoff) <= now ? 'late' : ''}>
                <div className="sl-top">
                  <span className="sl-pick">{i.pick}</span>
                  <button className="sl-x" onClick={() => s.remove(i.key)} aria-label="Retirer">×</button>
                </div>
                <div className="sl-match">{i.match}</div>
                <div className="sl-meta">
                  <span>{i.league} · {hour(i.kickoff)}</span>
                  <span>{pct(i.prob)} <Grade g={i.grade} /></span>
                </div>
                <label className="sl-odds" title="Remplace par la cote affichée au tabac ou chez ton bookmaker">
                  <span>{i.myOdds ? 'Ma cote' : i.estimated ? 'Cote estimée' : book(i.book)}</span>
                  <input
                    type="number" step="0.01" min="1.01" inputMode="decimal"
                    value={i.myOdds ?? i.odds}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      s.setMyOdds(i.key, v > 1 && v !== i.odds ? v : null);
                    }}
                  />
                </label>
              </li>
            ))}
          </ul>

          {started.length > 0 && <p className="slip-warn">{started.length} match(s) déjà commencé(s) : retire-les.</p>}
          {estimated > 0 && <p className="slip-note">≈ {estimated} cote(s) estimée(s) : remplace-les par la cote réelle du tabac.</p>}

          <div className="slip-sum">
            <div><span>Cote totale</span><b>{num(t.odds)}</b></div>
            <div><span>Probabilité estimée</span><b>{pct(t.prob)} <Grade g={gradeOf(t.prob)} /></b></div>
            <div><span>Espérance</span><b className={t.ev >= 0 ? 'pos' : 'neg'}>{t.ev >= 0 ? '+' : ''}{pct(t.ev)}</b></div>
            {weakest && t.n > 1 && <div><span>Maillon faible</span><b className="ellip">{weakest.pick} ({pct(weakest.prob)})</b></div>}
          </div>

          <div className="slip-stake">
            <label>
              Mise
              <input type="number" min="0" step="1" inputMode="decimal" value={s.stake} onChange={(e) => s.setStake(Math.max(0, Number(e.target.value) || 0))} />
              €
            </label>
            <div className="quick">
              {[2, 5, 10, 20].map((v) => <button key={v} className={s.stake === v ? 'on' : ''} onClick={() => s.setStake(v)}>{v} €</button>)}
            </div>
            {sug.kind !== 'none' && (
              <div className="kelly">
                <span>Mise conseillée <b>{euro(sug.stake)}</b><small>{sug.kind === 'value' ? 'quart de Kelly, cote au-dessus de sa valeur' : `espérance négative : 1 % de ta cagnotte (${euro(s.settings.bankroll)}) max`}</small></span>
                {s.stake !== sug.stake && <button className="link" onClick={() => s.setStake(sug.stake)}>Appliquer</button>}
              </div>
            )}
            <div className="gain"><span>Gain potentiel</span><b>{euro(t.gain)}</b></div>
          </div>

          <div className="slip-actions">
            <button className="btn primary" onClick={save}>Enregistrer dans Mes paris</button>
            <div className="row2">
              <button className="btn" onClick={() => window.print()}>Imprimer le ticket</button>
              <button className="btn" onClick={share}>{shared ? 'Copié' : 'Partager'}</button>
            </div>
            <button className="btn ghost" onClick={analyse} disabled={ai?.loading}>{ai?.loading ? 'Analyse…' : 'Analyse IA du coupon'}</button>
          </div>
          <AiBox state={ai} />
          <p className="slip-legal">Probabilités estimées, aucun gain garanti. Ce site ne prend aucun pari.</p>
        </>
      )}

      {/* Version imprimable, pour recopier au tabac */}
      <div className="print-ticket" aria-hidden="true">
        <h1 suppressHydrationWarning>Mon coupon · {new Date().toLocaleDateString('fr-FR')}</h1>
        <table>
          <thead><tr><th>#</th><th>Match</th><th>Heure</th><th>Pari</th><th>Cote</th></tr></thead>
          <tbody>
            {s.items.map((i, n) => (
              <tr key={i.key}><td>{n + 1}</td><td>{i.match}<br /><small>{i.league}</small></td><td>{hour(i.kickoff)}</td><td>{i.pick}</td><td>{num(i.myOdds || i.odds)}</td></tr>
            ))}
          </tbody>
        </table>
        <p>Cote totale <b>{num(t.odds)}</b> · Mise {euro(s.stake)} · Gain potentiel <b>{euro(t.gain)}</b> · Probabilité estimée {pct(t.prob)}</p>
        <p><small>Vérifie les cotes au comptoir : elles peuvent différer. Aucun pari n'est sûr. Joueurs Info Service : 09 74 75 13 13.</small></p>
      </div>
    </div>
  );

  return (
    <>
      <aside className={`side glass ${s.open ? 'open' : ''}`}>{body}</aside>
      {s.open && <div className="scrim" onClick={() => s.setOpen(false)} />}
      {s.flash && <div className="toast" role="status">{s.flash.text}</div>}
    </>
  );
}
