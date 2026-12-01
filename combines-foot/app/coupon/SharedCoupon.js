'use client';

import { useRouter } from 'next/navigation';
import { useStore } from '../store.js';
import { Grade, Panel, hour, num, oddTxt, pct } from '../ui.js';

export default function SharedCoupon({ legs, missing }) {
  const s = useStore();
  const router = useRouter();
  const odds = legs.reduce((a, l) => a * l.odds, 1);
  const prob = legs.reduce((a, l) => a * l.prob, 1);
  return (
    <Panel title={`${legs.length} sélection${legs.length > 1 ? 's' : ''}`} flush>
      {missing > 0 && <div className="notice">{missing} sélection(s) ne sont plus disponibles (match commencé ou terminé).</div>}
      {legs.length === 0 ? <div className="empty">Ce coupon n'est plus valable.</div> : (
        <>
          <table className="tbl">
            <tbody>
              {legs.map((l) => (
                <tr key={l.matchId + l.outcome}>
                  <td><span className="strong">{l.pick}</span><small className="sub">{l.match} · {l.league} · {hour(l.kickoff)}</small></td>
                  <td className="r">{pct(l.prob)}</td>
                  <td className="c"><Grade g={l.grade} /></td>
                  <td className="r strong">{oddTxt(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="gen-foot pad">
            <div className="gen-tot">
              <div><span>Cote totale</span><b>{num(odds)}</b></div>
              <div><span>Probabilité</span><b>{pct(prob)}</b></div>
            </div>
            <button className="btn primary" onClick={() => { s.replace(legs); router.push('/'); }}>Charger dans mon coupon</button>
          </div>
        </>
      )}
    </Panel>
  );
}
