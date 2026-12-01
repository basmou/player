'use client';

import { useMemo, useState } from 'react';
import { Seg } from '../fx.js';
import { euro, num, pct } from '../ui.js';

const toNum = (v) => Number(String(v).replace(',', '.'));

function combos(arr, k, start = 0, cur = [], out = []) {
  if (cur.length === k) { out.push([...cur]); return out; }
  for (let i = start; i < arr.length; i++) { cur.push(arr[i]); combos(arr, k, i + 1, cur, out); cur.pop(); }
  return out;
}

function Calculator() {
  const [odds, setOdds] = useState(['1,50', '1,80', '2,10']);
  const [stake, setStake] = useState('10');
  const [k, setK] = useState(0); // 0 = combiné simple
  const vals = odds.map(toNum).filter((x) => x > 1);
  const st = toNum(stake) || 0;
  const n = vals.length;
  const sys = k >= 1 && k < n;

  const res = useMemo(() => {
    if (!n) return null;
    if (!sys) {
      const total = vals.reduce((a, b) => a * b, 1);
      return { bets: 1, cost: st, total, rows: [{ w: n, min: st * total, max: st * total }] };
    }
    const idx = vals.map((_, i) => i);
    const all = combos(idx, k);
    const rows = [];
    for (let w = k; w <= n; w++) {
      let min = Infinity, max = 0;
      for (const win of combos(idx, w)) {
        const set = new Set(win);
        const g = all.filter((c) => c.every((i) => set.has(i))).reduce((a, c) => a + st * c.reduce((p, i) => p * vals[i], 1), 0);
        min = Math.min(min, g); max = Math.max(max, g);
      }
      rows.push({ w, min, max });
    }
    return { bets: all.length, cost: st * all.length, rows };
  }, [vals.join('|'), st, k, n, sys]);

  return (
    <section className="glass card">
      <header className="card-h"><div><h2>Calculateur de ticket</h2><p>Recopie les cotes de ton ticket : combiné ou système</p></div></header>
      <div className="calc">
        <div className="calc-odds">
          {odds.map((o, i) => (
            <div key={i} className="calc-in">
              <span>{i + 1}</span>
              <input inputMode="decimal" value={o} onChange={(e) => setOdds(odds.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Cote ${i + 1}`} />
              {odds.length > 1 && <button className="sl-x" onClick={() => setOdds(odds.filter((_, j) => j !== i))} aria-label="Retirer">×</button>}
            </div>
          ))}
          {odds.length < 8 && <button className="btn" onClick={() => setOdds([...odds, ''])}>+ Ajouter une cote</button>}
        </div>
        <div className="calc-side">
          <label className="field">Mise par pari (€)<input inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} /></label>
          {n >= 3 && (
            <div className="field">Type de ticket
              <Seg label="Type" value={sys ? k : 0} onChange={setK} options={[{ value: 0, label: 'Combiné' }, ...Array.from({ length: n - 2 }, (_, i) => ({ value: i + 2, label: `${i + 2}/${n}` }))]} />
            </div>
          )}
          {res && (
            <div className="calc-res">
              {!sys && <div><span>Cote totale</span><b>{num(res.total)}</b></div>}
              {!sys && <div><span>Chance implicite</span><b>{pct(1 / res.total, 1)}</b></div>}
              <div><span>Paris</span><b>{res.bets}</b></div>
              <div><span>Mise totale</span><b>{euro(res.cost)}</b></div>
            </div>
          )}
        </div>
      </div>
      {res && (
        <table className="tbl small-tbl">
          <thead><tr><th>Sélections gagnantes</th><th className="r">Gain mini</th><th className="r">Gain maxi</th></tr></thead>
          <tbody>
            {res.rows.map((r) => (
              <tr key={r.w}><td>{r.w} sur {n}</td><td className="r">{euro(r.min)}</td><td className="r strong">{euro(r.max)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Converter() {
  const [o, setO] = useState('2,00');
  const [p, setP] = useState('50');
  const ov = toNum(o), pv = toNum(p);
  return (
    <section className="glass card">
      <header className="card-h"><div><h2>Cote ↔ probabilité</h2><p>Une cote de 2,00 = 50 % de chances selon le bookmaker</p></div></header>
      <div className="conv">
        <label className="field">Cote<input inputMode="decimal" value={o} onChange={(e) => setO(e.target.value)} /></label>
        <span className="conv-eq">=</span>
        <div className="conv-out"><b>{ov > 1 ? pct(1 / ov, 1) : '–'}</b><span>de chances</span></div>
      </div>
      <div className="conv">
        <label className="field">Probabilité (%)<input inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
        <span className="conv-eq">=</span>
        <div className="conv-out"><b>{pv > 0 && pv < 100 ? num(100 / pv) : '–'}</b><span>cote juste</span></div>
      </div>
    </section>
  );
}

function Margin() {
  const [v, setV] = useState(['1,80', '3,60', '4,50']);
  const vals = v.map(toNum);
  const ok = vals.every((x) => x > 1);
  const inv = ok ? vals.reduce((a, b) => a + 1 / b, 0) : 0;
  return (
    <section className="glass card">
      <header className="card-h"><div><h2>Marge du bookmaker</h2><p>Entre les cotes 1, N et 2 d'un match</p></div></header>
      <div className="conv three">
        {['1', 'N', '2'].map((l, i) => (
          <label key={l} className="field">{l}<input inputMode="decimal" value={v[i]} onChange={(e) => setV(v.map((x, j) => (j === i ? e.target.value : x)))} /></label>
        ))}
      </div>
      {ok && (
        <div className="calc-res">
          <div><span>Marge</span><b className={inv - 1 > 0.08 ? 'neg' : ''}>{pct(inv - 1, 1)}</b></div>
          {vals.map((x, i) => <div key={i}><span>Cote juste {['1', 'N', '2'][i]}</span><b>{num(x * inv)}</b></div>)}
        </div>
      )}
      <p className="fine">Plus la marge est basse, mieux tu es payé. En ligne : 4 à 7 %. Au tabac : souvent 10 % ou plus.</p>
    </section>
  );
}

export default function Tools() {
  return (
    <>
      <Calculator />
      <div className="grid2">
        <Converter />
        <Margin />
      </div>
    </>
  );
}
