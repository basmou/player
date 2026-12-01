import { historyEnabled, readHistory, summarize } from '../../lib/history.js';
import { PageHead, Panel, cote, euro, longDate, num, pct } from '../ui.js';

export const revalidate = 600;
export const metadata = { title: 'Historique · Tribune' };

const STATUS = {
  won: { label: 'Gagné', cls: 'won' },
  lost: { label: 'Perdu', cls: 'lost' },
  pending: { label: 'En cours', cls: 'pending' },
  void: { label: 'Annulé', cls: 'pending' },
};

function Setup() {
  return (
    <Panel title="Active l'historique automatique">
      <p>Chaque matin à 10 h, le site enregistre le combiné proposé pour chaque cote (1,5 à 5), puis le valide tout seul avec les scores. Tu verras ainsi le vrai taux de réussite du site, sans tricher.</p>
      <ol className="steps">
        <li>Dans la console Firebase, crée une base <b>Firestore</b> (mode production, région europe-west1).</li>
        <li>Paramètres du projet &gt; Comptes de service &gt; <b>Générer une nouvelle clé privée</b>.</li>
        <li>Dans Vercel &gt; Settings &gt; Environment Variables, ajoute <code>FIREBASE_PROJECT_ID</code>, <code>FIREBASE_CLIENT_EMAIL</code>, <code>FIREBASE_PRIVATE_KEY</code> (valeurs du fichier téléchargé) et <code>CRON_SECRET</code> (un mot de passe au hasard), puis redéploie.</li>
      </ol>
    </Panel>
  );
}

export default async function Historique() {
  const head = <PageHead title="Historique" sub="Le bilan réel des combinés proposés par le site, validés avec les scores" />;
  if (!historyEnabled()) return <>{head}<Setup /></>;

  let items;
  try {
    items = await readHistory();
  } catch (err) {
    return <>{head}<div className="notice warn">Historique indisponible : {err.message}</div></>;
  }
  const { all, byTarget } = summarize(items);

  return (
    <>
      {head}
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Taux de réussite</span><b className="kpi-v">{all.played ? pct(all.won / all.played) : '–'}</b><span className="kpi-s">{all.won} / {all.played} combinés</span></div>
        <div className="kpi"><span className="kpi-l">Bilan à 10 € par combiné</span><b className={`kpi-v ${all.profit >= 0 ? 'pos' : 'neg'}`}>{all.played ? euro(all.profit, true) : '–'}</b><span className="kpi-s">toutes cotes</span></div>
        <div className="kpi"><span className="kpi-l">En attente</span><b className="kpi-v">{items.filter((i) => i.status === 'pending').length}</b><span className="kpi-s">validés le lendemain</span></div>
      </div>
      <Panel title="Par cote visée" flush>
        <table className="tbl">
          <thead><tr><th>Cote</th><th className="r">Joués</th><th className="r">Gagnés</th><th className="r">Réussite</th><th className="r">Bilan (10 €)</th></tr></thead>
          <tbody>
            {byTarget.map((s) => (
              <tr key={s.target}>
                <td className="strong">{cote(s.target)}</td>
                <td className="r">{s.played}</td>
                <td className="r">{s.won}</td>
                <td className="r">{s.played ? pct(s.won / s.played) : '–'}</td>
                <td className={`r ${s.profit > 0 ? 'pos' : s.profit < 0 ? 'neg' : ''}`}>{s.played ? euro(s.profit, true) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Panel title="Derniers combinés" flush>
        {items.length === 0 ? <div className="empty">Pas encore de combiné enregistré. Le premier arrivera demain matin.</div> : (
          <table className="tbl">
            <thead><tr><th>Date</th><th>Sélections</th><th className="r">Cote</th><th className="r">Proba</th><th>Statut</th></tr></thead>
            <tbody>
              {items.slice(0, 60).map((it) => (
                <tr key={it.id}>
                  <td className="nowrap">{longDate(it.date).split(' ').slice(0, 3).join(' ')}<small className="sub">cote visée {cote(it.target)}</small></td>
                  <td>{it.legs.map((l) => (
                    <div key={l.eventId + l.outcome} className={`bet-leg ${l.result || ''}`}><b>{l.pick}</b> <span className="muted">{l.match}{l.score ? ` · ${l.score}` : ''}</span></div>
                  ))}</td>
                  <td className="r strong">{num(it.finalOdds || it.odds)}</td>
                  <td className="r">{pct(it.prob)}</td>
                  <td><span className={`status ${STATUS[it.status]?.cls}`}>{STATUS[it.status]?.label || it.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
