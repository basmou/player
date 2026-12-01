'use client';

import { useMemo } from 'react';
import { simulate } from '../lib/sim.js';
import { euro, num, pct } from './ui.js';
import { Num } from './fx.js';

// Courbe « meilleure probabilité possible pour chaque cote »
export function Frontier({ points, idx, onPick }) {
  const W = 640, H = 220, L = 40, R = 14, T = 16, B = 30;
  const xs = (o) => L + (Math.log(o / 1.3) / Math.log(10 / 1.3)) * (W - L - R);
  const ys = (p) => T + (1 - p) * (H - T - B);
  const ok = points.map((p, i) => ({ ...p, i })).filter((p) => p.combo);
  const d = ok.map((p, k) => `${k ? 'L' : 'M'}${xs(p.combo.odds).toFixed(1)},${ys(p.combo.prob).toFixed(1)}`).join(' ');
  const area = ok.length ? `${d} L${xs(ok[ok.length - 1].combo.odds).toFixed(1)},${H - B} L${xs(ok[0].combo.odds).toFixed(1)},${H - B} Z` : '';
  const sel = points[idx]?.combo;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="frontier" role="img" aria-label="Meilleure probabilité possible selon la cote">
      <defs>
        <linearGradient id="fa" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--acc)" stopOpacity=".45" />
          <stop offset="1" stopColor="var(--acc)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={L} x2={W - R} y1={ys(p)} y2={ys(p)} className="fr-grid" />
          <text x={L - 8} y={ys(p) + 4} className="fr-t" textAnchor="end">{p * 100}%</text>
        </g>
      ))}
      {[1.5, 2, 3, 5, 10].map((o) => <text key={o} x={xs(o)} y={H - 10} className="fr-t" textAnchor="middle">{num(o, o % 1 ? 1 : 0)}</text>)}
      {area && <path d={area} fill="url(#fa)" />}
      {d && <path d={d} className="fr-line" />}
      {ok.map((p) => (
        <circle key={p.i} cx={xs(p.combo.odds)} cy={ys(p.combo.prob)} r={p.i === idx ? 0 : 4} className="fr-dot" onClick={() => onPick(p.i)} />
      ))}
      {sel && (
        <g className="fr-sel">
          <line x1={xs(sel.odds)} x2={xs(sel.odds)} y1={ys(sel.prob)} y2={H - B} className="fr-drop" />
          <circle cx={xs(sel.odds)} cy={ys(sel.prob)} r="9" className="fr-halo" />
          <circle cx={xs(sel.odds)} cy={ys(sel.prob)} r="5.5" className="fr-knob" />
        </g>
      )}
      {ok.map((p) => (
        <rect key={`h${p.i}`} x={xs(p.combo.odds) - 14} y={T} width="28" height={H - T - B} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onPick(p.i)} />
      ))}
    </svg>
  );
}

// Anneau de probabilité
export function Ring({ p, size = 132, label = 'de chances' }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7cf5c4" />
            <stop offset="1" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} className="ring-bg" />
        <circle cx="60" cy="60" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
      </svg>
      <div className="ring-in"><b><Num value={p} format={(x) => pct(x)} /></b><span>{label}</span></div>
    </div>
  );
}

// Simulation de N paris identiques, 1 000 fois
export function Simulator({ prob, odds, stake, bankroll, bets }) {
  const s = useMemo(() => simulate({ prob, odds, stake, bankroll, bets, runs: 1000 }), [prob, odds, stake, bankroll, bets]);
  const W = 640, H = 210, L = 46, R = 12, T = 12, B = 24;
  const all = s.bands.flatMap((b) => [b.p10, b.p90]);
  const lo = Math.min(0, ...all), hi = Math.max(bankroll * 1.2, ...all);
  const x = (i) => L + (i / bets) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const band = (a, b) => `${s.bands.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[a]).toFixed(1)}`).join(' ')} ${[...s.bands].reverse().map((p) => `L${x(p.i).toFixed(1)},${y(p[b]).toFixed(1)}`).join(' ')} Z`;
  const med = s.bands.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.p50).toFixed(1)}`).join(' ');
  const ticks = [lo, bankroll, hi].map((v) => Math.round(v));
  return (
    <div className="sim">
      <svg viewBox={`0 0 ${W} ${H}`} className="sim-svg" role="img" aria-label={`Bankroll médiane après ${bets} paris : ${euro(s.median)}`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === Math.round(bankroll) ? 'sim-base' : 'fr-grid'} />
            <text x={L - 6} y={y(v) + 4} className="fr-t" textAnchor="end">{v} €</text>
          </g>
        ))}
        {s.samples.slice(0, 5).map((p, k) => <path key={k} className="sim-path" d={p.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} />)}
        <path d={band('p90', 'p10')} className="sim-b1" />
        <path d={band('p75', 'p25')} className="sim-b2" />
        <path d={med} className="sim-med" />
        <text x={W - R} y={H - 6} className="fr-t" textAnchor="end">{bets} paris</text>
      </svg>
      <div className="sim-stats">
        <div><span>Finit gagnant</span><b className={s.positive >= 0.5 ? 'pos' : 'neg'}>{pct(s.positive)}</b></div>
        <div><span>Bankroll médiane</span><b>{euro(s.median)}</b></div>
        <div><span>Pire série de défaites</span><b>{num(s.worstStreak, 1)}</b></div>
        <div><span>Bankroll à sec</span><b className={s.ruined > 0.1 ? 'neg' : ''}>{pct(s.ruined)}</b></div>
      </div>
    </div>
  );
}
