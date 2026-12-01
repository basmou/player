import Link from 'next/link';
import { getDailyPicks } from '../../lib/engine.js';
import { BOOKS, Notes, PageHead, kickoff, num, pct } from '../ui.js';

export const revalidate = 1800;
export const metadata = { title: 'Comparateur de cotes · Tribune' };

const COLS = [['home', '1'], ['draw', 'N'], ['away', '2'], ['over', '+2,5'], ['under', '-2,5']];

export default async function Cotes() {
  const data = await getDailyPicks();
  const rows = data.matches.map((m) => {
    const best = {};
    for (const [book, r] of Object.entries(m.market?.byBook || {})) {
      for (const [k] of COLS) if (r[k] && (!best[k] || r[k] > best[k].odds)) best[k] = { odds: r[k], book };
    }
    return { m, best };
  });
  // Qui propose le plus souvent la meilleure cote ?
  const wins = {};
  let total = 0;
  for (const { best } of rows) for (const v of Object.values(best)) { wins[v.book] = (wins[v.book] || 0) + 1; total++; }
  const ranking = Object.entries(wins).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHead title="Comparateur de cotes" sub="La meilleure cote de chaque match chez les bookmakers français" />
      <Notes warnings={data.warnings} mode={data.mode} />
      {ranking.length > 0 && (
        <section className="glass card">
          <header className="card-h"><div><h2>Le plus généreux aujourd'hui</h2><p>Nombre de fois où chaque bookmaker propose la meilleure cote</p></div></header>
          <div className="bars">
            {ranking.map(([b, n]) => (
              <div key={b} className="bar-row">
                <span>{BOOKS[b] || b}</span>
                <span className="bar"><i style={{ width: `${(n / ranking[0][1]) * 100}%` }} /></span>
                <b>{pct(n / total)}</b>
              </div>
            ))}
          </div>
          <p className="fine">Parions Sport n'est pas couvert : ses cotes au tabac sont en général un peu plus basses.</p>
        </section>
      )}
      <section className="glass card flush">
        <div className="scroll-x">
          <table className="tbl odds-tbl">
            <thead><tr><th>Match</th>{COLS.map(([, l]) => <th key={l} className="r">{l}</th>)}<th className="r">Marge</th></tr></thead>
            <tbody>
              {rows.map(({ m, best }) => (
                <tr key={m.id}>
                  <td><Link href={`/match/${encodeURIComponent(m.id)}`} className="strong">{m.home} - {m.away}</Link><small className="sub">{m.league} · {kickoff(m.kickoff)}</small></td>
                  {COLS.map(([k]) => (
                    <td key={k} className="r">{best[k] ? <><b>{num(best[k].odds)}</b><small className="sub">{BOOKS[best[k].book] || best[k].book}</small></> : <span className="muted">–</span>}</td>
                  ))}
                  <td className="r muted">{m.market?.h2h?.margin != null ? pct(m.market.h2h.margin, 1) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <div className="empty">Aucun match pour l'instant.</div>}
      </section>
    </>
  );
}
