import Link from 'next/link';
import { getDailyPicks } from '../../../lib/engine.js';
import { legsForMatch } from '../../../lib/combos.js';
import { OddsButton, Star, Until } from '../../odds.js';
import { BOOKS, Grade, Panel, ProbBar, blended, kickoff, num, pct } from '../../ui.js';

export const revalidate = 1800;

async function load(params) {
  const { id } = await params;
  const data = await getDailyPicks();
  return { data, m: data.matches.find((x) => x.id === decodeURIComponent(id)) };
}

export async function generateMetadata({ params }) {
  const { m } = await load(params);
  return { title: m ? `${m.home} - ${m.away} · Tribune` : 'Match · Tribune' };
}

const COLS = [['home', '1'], ['draw', 'N'], ['away', '2'], ['over', '+2,5'], ['under', '-2,5']];
const ORDER = ['Résultat', 'Double chance', 'Buts', 'Les deux équipes marquent', 'Buts par équipe'];

export default async function MatchPage({ params }) {
  const { m } = await load(params);
  if (!m) {
    return (
      <div className="panel empty">
        Ce match n'est plus dans la liste (il a peut-être déjà commencé). <Link href="/matchs">Voir les matchs</Link>
      </div>
    );
  }

  const legs = legsForMatch(m);
  const groups = ORDER.map((g) => [g, legs.filter((l) => l.market === g).sort((a, b) => b.prob - a.prob)]).filter(([, l]) => l.length);
  const books = Object.entries(m.market?.byBook || {});
  const best = {};
  for (const [, row] of books) for (const [k] of COLS) if (row[k] && (!best[k] || row[k] > best[k])) best[k] = row[k];
  const p = ['home', 'draw', 'away'].map((k) => blended(m, k));
  const d = m.derived;
  const top = [...legs].sort((a, b) => b.score - a.score).slice(0, 3);
  const fav = p[0] >= p[2] ? m.home : m.away;
  const favP = Math.max(p[0], p[2]);

  return (
    <>
      <Link href="/matchs" className="back">← Tous les matchs</Link>

      <section className="panel mhero">
        <div className="mh-meta">{m.league} · {kickoff(m.kickoff)} <Until iso={m.kickoff} /></div>
        <div className="mh-teams">
          <div className="mh-team"><b>{m.home} <Star team={m.home} /></b><span>Domicile</span></div>
          <div className="mh-mid">
            {d && <div className="mh-xg"><b>{num(d.xg.home, 1)}</b><span>buts attendus</span><b>{num(d.xg.away, 1)}</b></div>}
          </div>
          <div className="mh-team r"><b><Star team={m.away} /> {m.away}</b><span>Extérieur</span></div>
        </div>
        <div className="mh-probs">
          <div><span>1</span><b>{pct(p[0])}</b></div>
          <div><span>N</span><b>{pct(p[1])}</b></div>
          <div><span>2</span><b>{pct(p[2])}</b></div>
        </div>
        <div className="split3 big">
          <span className="s1" style={{ width: `${p[0] * 100}%` }} />
          <span className="sn" style={{ width: `${p[1] * 100}%` }} />
          <span className="s2" style={{ width: `${p[2] * 100}%` }} />
        </div>
      </section>

      <div className="grid2">
        <Panel title="Les meilleurs choix sur ce match" flush>
          <table className="tbl">
            <tbody>
              {top.map((l) => (
                <tr key={l.outcome}>
                  <td className="w-pct"><b>{pct(l.prob)}</b><ProbBar p={l.prob} tone="pos" /></td>
                  <td><span className="strong">{l.pick}</span><small className="sub">{l.market} · cote juste {num(l.fair)}</small></td>
                  <td className="c"><Grade g={l.grade} /></td>
                  <td className="r"><OddsButton leg={l} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="En résumé">
          <ul className="facts">
            <li><b>{fav}</b> est favori à {pct(favP)} ; le nul est estimé à {pct(p[1])}.</li>
            {d && <li>Environ <b>{num(d.xg.home + d.xg.away, 1)} buts</b> attendus : {pct(d.probs.over15)} de chances d'en voir au moins 2, {pct(d.probs.bttsYes)} que les deux équipes marquent.</li>}
            {m.market?.h2h?.margin != null && <li>Marge moyenne des bookmakers sur le 1N2 : {pct(m.market.h2h.margin, 1)}.</li>}
            {m.factors.length === 0 && <li className="muted">Statistiques détaillées indisponibles : probabilités issues du consensus des bookmakers.</li>}
          </ul>
        </Panel>
      </div>

      <Panel title="Tous les marchés" right={<span className="muted">Clique sur une cote pour l'ajouter au coupon</span>} flush>
        <table className="tbl mk">
          <thead><tr><th>Sélection</th><th className="r">Proba</th><th className="c">Fiab.</th><th className="r">Cote juste</th><th className="r">Meilleure cote</th></tr></thead>
          {groups.map(([g, list]) => (
            <tbody key={g}>
              <tr className="grp"><td colSpan={5}>{g}</td></tr>
              {list.map((l) => (
                <tr key={l.outcome}>
                  <td>{l.pick}{l.book && <small className="sub">chez {BOOKS[l.book] || l.book}</small>}</td>
                  <td className="r"><b>{pct(l.prob)}</b><ProbBar p={l.prob} /></td>
                  <td className="c"><Grade g={l.grade} /></td>
                  <td className="r muted">{num(l.fair)}</td>
                  <td className="r"><OddsButton leg={l} /></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p className="fine pad">Cote juste = 1 / probabilité. Si la cote proposée au tabac est au-dessus, le pari a une espérance positive. ≈ : cote estimée, absente des bookmakers en ligne suivis.</p>
      </Panel>

      {d && (
        <div className="grid2">
          <Panel title="Scores les plus probables">
            <div className="scores">
              {d.topScores.map((s) => (
                <div key={s.score} className="score"><b>{s.score.replace('-', ' - ')}</b><span>{pct(s.prob, 1)}</span></div>
              ))}
            </div>
          </Panel>
          <Panel title="Nombre total de buts">
            <div className="goals">
              {d.goals.map((g) => {
                const mx = Math.max(...d.goals.map((x) => x.prob));
                return (
                  <div key={g.n} className="gbar">
                    <span className="gbar-v">{pct(g.prob)}</span>
                    <span className="gbar-b" style={{ height: `${(g.prob / mx) * 100}%` }} />
                    <span className="gbar-l">{g.n === 5 ? '5+' : g.n}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      )}

      {books.length > 0 && (
        <Panel title="Comparateur de cotes" right={<span className="muted">en vert : meilleure cote</span>} flush>
          <div className="scroll-x">
            <table className="tbl cmp">
              <thead><tr><th>Bookmaker</th>{COLS.map(([, l]) => <th key={l} className="r">{l}</th>)}</tr></thead>
              <tbody>
                {books.map(([key, row]) => (
                  <tr key={key}>
                    <td className="strong">{BOOKS[key] || key}</td>
                    {COLS.map(([k]) => <td key={k} className={`r ${row[k] && row[k] === best[k] ? 'best' : ''}`}>{row[k] ? num(row[k]) : '–'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {m.factors.length > 0 && (
        <Panel title="Facteurs du modèle">
          <ul className="facts">{m.factors.map((f) => <li key={f.key}><b>{f.label} :</b> {f.text}</li>)}</ul>
        </Panel>
      )}
    </>
  );
}
