import Link from 'next/link';
import { getDailyPicks } from '../../../lib/engine.js';
import { legsForMatch } from '../../../lib/combos.js';
import { Badge, BOOKS, book, kickoff, num, pct } from '../../ui.js';

export const revalidate = 1800;

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await getDailyPicks();
  const m = data.matches.find((x) => x.id === decodeURIComponent(id));
  return { title: m ? `${m.home} – ${m.away} · Combinés du jour` : 'Match' };
}

const COLS = [
  ['home', '1'], ['draw', 'N'], ['away', '2'], ['over', '+2,5'], ['under', '-2,5'],
];

export default async function MatchPage({ params }) {
  const { id } = await params;
  const data = await getDailyPicks();
  const m = data.matches.find((x) => x.id === decodeURIComponent(id));
  if (!m) {
    return (
      <main className="panel empty">
        Ce match n'est plus dans la liste (il a peut-être déjà commencé). <Link href="/matchs">Voir les matchs</Link>
      </main>
    );
  }

  const legs = legsForMatch(m).sort((a, b) => b.prob - a.prob);
  const books = Object.entries(m.market?.byBook || {});
  const best = {};
  for (const [, row] of books) for (const [k] of COLS) if (row[k] && (!best[k] || row[k] > best[k])) best[k] = row[k];

  return (
    <main>
      <Link href="/matchs" className="back">← Tous les matchs</Link>

      <section className="panel hero-match">
        <span className="meta">{m.league} · {kickoff(m.kickoff)}</span>
        <div className="vs">
          <div className="side"><Badge name={m.home} size="xl" /><strong>{m.home}</strong><small>Domicile</small></div>
          <span className="vs-mid">VS</span>
          <div className="side"><Badge name={m.away} size="xl" /><strong>{m.away}</strong><small>Extérieur</small></div>
        </div>
        {m.expectedGoals && (
          <p className="xg center">Buts attendus <strong>{num(m.expectedGoals.home)}</strong> – <strong>{num(m.expectedGoals.away)}</strong></p>
        )}
      </section>

      <section className="panel">
        <h2>Toutes les sélections, de la plus probable à la moins probable</h2>
        <ul className="safe">
          {legs.map((l) => (
            <li key={l.outcome}>
              <div className="row-static">
                <span className="safe-pct">{pct(l.prob)}</span>
                <span className="safe-main">
                  <strong>{l.pick}</strong>
                  <small>Bookmakers {pct(l.marketProb)}{l.modelProb != null ? ` · modèle ${pct(l.modelProb)}` : ''}</small>
                  <span className="pbar"><span style={{ width: `${l.prob * 100}%` }} /></span>
                </span>
                <span className="safe-odd">{l.estimated ? '≈ ' : ''}{num(l.odds)}<small>{book(l.book)}</small></span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {books.length > 0 && (
        <section className="panel">
          <h2>Comparateur de cotes</h2>
          <div className="table-wrap">
            <table className="cmp">
              <thead>
                <tr><th>Bookmaker</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}</tr>
              </thead>
              <tbody>
                {books.map(([key, row]) => (
                  <tr key={key}>
                    <td>{BOOKS[key] || key}</td>
                    {COLS.map(([k]) => (
                      <td key={k} className={row[k] && row[k] === best[k] ? 'best' : ''}>{row[k] ? num(row[k]) : '–'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">En vert : la meilleure cote pour chaque issue.</p>
        </section>
      )}

      <section className="panel">
        <h2>Analyse</h2>
        {m.factors.length ? (
          <ul className="factors">{m.factors.map((f) => <li key={f.key}><strong>{f.label}</strong>{f.text}</li>)}</ul>
        ) : (
          <p className="muted">
            Statistiques détaillées indisponibles pour ce match. Les probabilités viennent du consensus des bookmakers
            {m.market?.h2h ? ` (marge moyenne ${pct(m.market.h2h.margin)})` : ''}.
          </p>
        )}
      </section>
    </main>
  );
}
