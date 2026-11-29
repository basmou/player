import { historyEnabled, readHistory, summarize } from '../../lib/history.js';
import { longDate, num, pct } from '../ui.js';

export const revalidate = 600;
export const metadata = { title: 'Historique · Combinés du jour' };

const STATUS = {
  won: { label: 'Gagné', cls: 'won' },
  lost: { label: 'Perdu', cls: 'lost' },
  pending: { label: 'En cours', cls: 'pending' },
  void: { label: 'Annulé', cls: 'pending' },
};
const euro = (x) => `${x >= 0 ? '+' : ''}${num(x)} €`;

function Setup() {
  return (
    <section className="panel">
      <h2>Active l'historique</h2>
      <p>Chaque matin à 10 h, le site enregistre le combiné proposé pour chaque cote, puis le valide tout seul avec les scores. Tu vois ainsi le vrai taux de réussite.</p>
      <ol className="steps">
        <li>Dans la console Firebase, crée une base <strong>Firestore</strong> (mode production).</li>
        <li>Paramètres du projet &gt; Comptes de service &gt; <strong>Générer une nouvelle clé privée</strong>.</li>
        <li>Dans Vercel, ajoute <code>FIREBASE_PROJECT_ID</code>, <code>FIREBASE_CLIENT_EMAIL</code> et <code>FIREBASE_PRIVATE_KEY</code> (valeurs du fichier téléchargé), puis <code>CRON_SECRET</code> (un mot de passe au hasard).</li>
      </ol>
    </section>
  );
}

export default async function Historique() {
  if (!historyEnabled()) return <main><Setup /></main>;

  let items;
  try {
    items = await readHistory();
  } catch (err) {
    return <main><p className="alert">Historique indisponible : {err.message}</p></main>;
  }
  const { all, byTarget } = summarize(items);

  return (
    <main>
      <section className="panel">
        <h2>Bilan des combinés proposés</h2>
        {all.played === 0 ? (
          <p className="muted">Pas encore de résultat. Les premiers combinés seront validés le lendemain de leur enregistrement.</p>
        ) : (
          <div className="kpis">
            <div className="kpi"><span>Taux de réussite</span><strong>{pct(all.won / all.played)}</strong><small>{all.won} / {all.played} combinés</small></div>
            <div className="kpi"><span>Bilan pour 10 € par combiné</span><strong className={all.profit >= 0 ? 'pos' : 'neg'}>{euro(all.profit)}</strong><small>toutes cotes confondues</small></div>
          </div>
        )}
        <div className="table-wrap">
          <table className="cmp">
            <thead><tr><th>Cote</th><th>Joués</th><th>Gagnés</th><th>Réussite</th><th>Bilan (10 €)</th></tr></thead>
            <tbody>
              {byTarget.map((s) => (
                <tr key={s.target}>
                  <td>{num(s.target, s.target % 1 ? 1 : 0)}</td>
                  <td>{s.played}</td>
                  <td>{s.won}</td>
                  <td>{s.played ? pct(s.won / s.played) : '–'}</td>
                  <td className={s.profit > 0 ? 'pos' : s.profit < 0 ? 'neg' : ''}>{s.played ? euro(s.profit) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="h2">Derniers combinés</h2>
        <div className="hist">
          {items.slice(0, 40).map((it) => (
            <article key={it.id} className="panel hist-item">
              <div className="hist-head">
                <span className="meta">{longDate(it.date)} · cote visée {num(it.target, it.target % 1 ? 1 : 0)}</span>
                <span className={`status ${STATUS[it.status]?.cls}`}>{STATUS[it.status]?.label || it.status}</span>
              </div>
              <ul>
                {it.legs.map((l) => (
                  <li key={l.eventId + l.outcome} className={l.result || ''}>
                    <span>{l.pick}<small>{l.match}{l.score ? ` · ${l.score}` : ''}</small></span>
                    <span>{num(l.odds)}</span>
                  </li>
                ))}
              </ul>
              <div className="hist-foot">Cote {num(it.finalOdds || it.odds)} · {pct(it.prob)} estimés</div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
