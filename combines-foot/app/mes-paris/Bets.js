'use client';

import { useMemo, useState } from 'react';
import { useStore } from '../store.js';
import { Panel, euro, num, pct } from '../ui.js';

const STATUS = { pending: 'En cours', won: 'Gagné', lost: 'Perdu', void: 'Remboursé' };

function payout(b) {
  if (b.status === 'won') return b.stake * b.odds;
  if (b.status === 'void') return b.stake;
  return 0;
}

function Chart({ points }) {
  if (points.length < 2) return <div className="empty small">La courbe apparaîtra après 2 paris terminés.</div>;
  const W = 600, H = 160, P = 8;
  const ys = points.map((p) => p.v);
  const min = Math.min(0, ...ys), max = Math.max(0, ...ys);
  const x = (i) => P + (i / (points.length - 1)) * (W - 2 * P);
  const y = (v) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const last = ys[ys.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Bénéfice cumulé : ${euro(last, true)}`}>
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} className="chart-zero" />
      <path d={d} className={`chart-line ${last >= 0 ? 'pos' : 'neg'}`} />
      <circle cx={x(points.length - 1)} cy={y(last)} r="4" className={`chart-dot ${last >= 0 ? 'pos' : 'neg'}`} />
    </svg>
  );
}

export default function Bets() {
  const s = useStore();
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ label: '', odds: '', stake: '' });

  const stats = useMemo(() => {
    const done = s.bets.filter((b) => b.status !== 'pending');
    const staked = done.reduce((a, b) => a + b.stake, 0);
    const back = done.reduce((a, b) => a + payout(b), 0);
    const won = done.filter((b) => b.status === 'won').length;
    const decided = done.filter((b) => b.status !== 'void').length;
    const pending = s.bets.filter((b) => b.status === 'pending');
    const month = new Date().toISOString().slice(0, 7);
    const monthStake = s.bets.filter((b) => b.createdAt.slice(0, 7) === month).reduce((a, b) => a + b.stake, 0);
    let cum = 0;
    const points = [...done].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((b) => ({ v: (cum += payout(b) - b.stake) }));
    const expected = done.reduce((a, b) => a + (b.prob || 0), 0);
    return { staked, profit: back - staked, roi: staked ? (back - staked) / staked : 0, won, decided, pending, monthStake, points: [{ v: 0 }, ...points], expected };
  }, [s.bets]);

  const bankroll = s.settings.bankroll + stats.profit;
  const over = s.settings.monthlyLimit > 0 && stats.monthStake > s.settings.monthlyLimit;
  const list = s.bets.filter((b) => filter === 'all' || b.status === filter);

  function addManual(e) {
    e.preventDefault();
    const odds = Number(form.odds), stake = Number(form.stake);
    if (!form.label.trim() || !(odds > 1) || !(stake > 0)) return;
    s.saveBet({ stake, odds, prob: null, legs: [{ match: form.label.trim(), pick: 'Pari manuel', odds }] });
    setForm({ label: '', odds: '', stake: '' });
  }

  function exportCsv() {
    const rows = [['date', 'selections', 'cote', 'mise', 'statut', 'retour']]
      .concat(s.bets.map((b) => [b.createdAt.slice(0, 10), b.legs.map((l) => `${l.match} ${l.pick}`).join(' + '), num(b.odds), num(b.stake), STATUS[b.status], num(payout(b))]));
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
    a.download = 'mes-paris.csv';
    a.click();
  }

  if (!s.ready) return <div className="panel empty">Chargement…</div>;

  return (
    <>
      {over && <div className="notice warn"><b>Limite mensuelle dépassée :</b> {euro(stats.monthStake)} misés ce mois pour une limite de {euro(s.settings.monthlyLimit)}. Fais une pause.</div>}

      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Bankroll actuelle</span><b className="kpi-v">{euro(bankroll)}</b><span className="kpi-s">départ {euro(s.settings.bankroll)}</span></div>
        <div className="kpi"><span className="kpi-l">Bénéfice</span><b className={`kpi-v ${stats.profit >= 0 ? 'pos' : 'neg'}`}>{euro(stats.profit, true)}</b><span className="kpi-s">ROI {stats.roi >= 0 ? '+' : ''}{pct(stats.roi, 1)}</span></div>
        <div className="kpi"><span className="kpi-l">Réussite</span><b className="kpi-v">{stats.decided ? pct(stats.won / stats.decided) : '–'}</b><span className="kpi-s">{stats.won} / {stats.decided} paris{stats.expected ? ` · ${num(stats.expected, 1)} attendus` : ''}</span></div>
        <div className="kpi"><span className="kpi-l">Misé ce mois</span><b className={`kpi-v ${over ? 'neg' : ''}`}>{euro(stats.monthStake)}</b><span className="kpi-s">{stats.pending.length} pari(s) en cours</span></div>
      </div>

      <div className="grid2 g-wide">
        <Panel title="Évolution du bénéfice">
          <Chart points={stats.points} />
        </Panel>
        <Panel title="Réglages">
          <div className="form">
            <label>Bankroll de départ (€)<input type="number" min="0" value={s.settings.bankroll} onChange={(e) => s.setSettings((x) => ({ ...x, bankroll: Number(e.target.value) || 0 }))} /></label>
            <label>Limite de mise par mois (€)<input type="number" min="0" value={s.settings.monthlyLimit} onChange={(e) => s.setSettings((x) => ({ ...x, monthlyLimit: Number(e.target.value) || 0 }))} /></label>
            <p className="fine">Conseil : ne mise pas plus de 2 à 5 % de ta bankroll sur un pari, soit {euro(bankroll * 0.02)} à {euro(bankroll * 0.05)}.</p>
          </div>
        </Panel>
      </div>

      <Panel title="Ajouter un pari joué au tabac">
        <form className="inline-form" onSubmit={addManual}>
          <input placeholder="Description (ex. PSG + Lens, 2 matchs)" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          <input type="number" step="0.01" min="1.01" placeholder="Cote" value={form.odds} onChange={(e) => setForm({ ...form, odds: e.target.value })} />
          <input type="number" step="0.5" min="0.5" placeholder="Mise €" value={form.stake} onChange={(e) => setForm({ ...form, stake: e.target.value })} />
          <button className="btn primary" type="submit">Ajouter</button>
        </form>
      </Panel>

      <Panel
        title="Historique de mes paris"
        right={(
          <div className="seg small">
            {[['all', 'Tous'], ['pending', 'En cours'], ['won', 'Gagnés'], ['lost', 'Perdus']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
            <button onClick={exportCsv} disabled={!s.bets.length}>Export CSV</button>
          </div>
        )}
        flush
      >
        {list.length === 0 ? (
          <div className="empty">Aucun pari. Compose un coupon et clique sur « Enregistrer dans Mes paris », ou ajoute un pari joué au tabac.</div>
        ) : (
          <div className="scroll-x">
            <table className="tbl bets">
              <thead><tr><th>Date</th><th>Sélections</th><th className="r">Cote</th><th className="r">Mise</th><th className="r">Retour</th><th>Statut</th><th /></tr></thead>
              <tbody>
                {list.map((b) => (
                  <tr key={b.id}>
                    <td className="nowrap">{new Date(b.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</td>
                    <td>{b.legs.map((l, i) => <div key={i} className="bet-leg"><b>{l.pick}</b> <span className="muted">{l.match}</span></div>)}</td>
                    <td className="r strong">{num(b.odds)}</td>
                    <td className="r">{euro(b.stake)}</td>
                    <td className={`r ${b.status === 'won' ? 'pos' : b.status === 'lost' ? 'neg' : ''}`}>{b.status === 'pending' ? `(${euro(b.stake * b.odds)})` : euro(payout(b))}</td>
                    <td>
                      <select className={`st st-${b.status}`} value={b.status} onChange={(e) => s.updateBet(b.id, { status: e.target.value })} aria-label="Statut">
                        {Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </td>
                    <td><button className="link neg" onClick={() => s.deleteBet(b.id)} aria-label="Supprimer">Suppr.</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
