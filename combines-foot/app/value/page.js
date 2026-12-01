import Link from 'next/link';
import { getDailyPicks } from '../../lib/engine.js';
import { allLegs } from '../../lib/combos.js';
import { OddsButton } from '../odds.js';
import { BOOKS, Grade, Notes, PageHead, Panel, kickoff, num, pct } from '../ui.js';

export const revalidate = 1800;
export const metadata = { title: 'Value bets · Tribune' };

export default async function Value() {
  const data = await getDailyPicks();
  const list = allLegs(data.matches).filter((l) => !l.estimated && l.edge > 0 && l.prob >= 0.25).sort((a, b) => b.edge - a.edge);
  return (
    <>
      <PageHead title="Value bets" sub="Les cotes proposées au-dessus de leur valeur juste (probabilité estimée × cote > 1)" />
      <Notes warnings={data.warnings} mode={data.mode} />
      <Panel title={`${list.length} cote${list.length > 1 ? 's' : ''} intéressante${list.length > 1 ? 's' : ''}`} flush>
        {list.length === 0 ? <div className="empty">Aucune value bet en ce moment. Les cotes sont alignées sur les probabilités.</div> : (
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>Match</th><th>Sélection</th><th className="r">Proba</th><th className="r">Cote juste</th><th className="r">Espérance</th><th className="c">Fiab.</th><th className="r">Cote</th></tr></thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.matchId + l.outcome}>
                    <td><Link href={`/match/${encodeURIComponent(l.matchId)}`} className="strong">{l.match}</Link><small className="sub">{l.league} · {kickoff(l.kickoff)}</small></td>
                    <td>{l.pick}<small className="sub">chez {BOOKS[l.book] || l.book}</small></td>
                    <td className="r">{pct(l.prob)}</td>
                    <td className="r muted">{num(l.fair)}</td>
                    <td className="r"><b className="pos">+{pct(l.edge, 1)}</b></td>
                    <td className="c"><Grade g={l.grade} /></td>
                    <td className="r"><OddsButton leg={l} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="Comment l'utiliser">
        <ul className="facts">
          <li>Une value bet n'est pas un pari sûr : c'est un pari <b>mieux payé</b> que ce qu'il devrait. Sur la durée, ce sont eux qui rapportent.</li>
          <li>La value dépend de la cote. Au tabac (Parions Sport), les cotes sont souvent plus basses qu'en ligne : compare-les à la <b>cote juste</b>. En dessous, la value disparaît.</li>
          <li>Préfère les fiabilités A et B et des mises petites et régulières.</li>
        </ul>
      </Panel>
    </>
  );
}
