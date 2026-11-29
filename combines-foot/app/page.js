import { getDailyPicks } from '../lib/engine.js';
import { formatKickoff } from '../lib/dates.js';
import { BOOKMAKER_LABELS } from '../lib/config.js';

export const revalidate = 3600; // page régénérée au plus une fois par heure

const pct = (p) => (p == null ? '–' : `${Math.round(p * 100)} %`);
const odd = (o) => o.toFixed(2).replace('.', ',');
const book = (k) => BOOKMAKER_LABELS[k] || k;

export default async function Home() {
  let data;
  try {
    data = await getDailyPicks();
  } catch (err) {
    return (
      <main className="wrap">
        <h1>Combinés du jour</h1>
        <p className="alert">Impossible de charger les données : {err.message}</p>
      </main>
    );
  }

  const dateLabel = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'Europe/Paris' })
    .format(new Date(`${data.date}T12:00:00Z`));

  return (
    <main className="wrap">
      <header className="head">
        <div>
          <p className="eyebrow">Aide à la décision · football</p>
          <h1>Combinés du jour</h1>
          <p className="muted">{dateLabel} · {data.matches.length} matchs analysés</p>
        </div>
        <span className={`badge ${data.mode}`}>
          {data.mode === 'demo' ? 'Données de démo' : data.mode === 'live' ? 'Données réelles' : 'Cotes réelles, sans stats'}
        </span>
      </header>

      <p className="disclaimer">
        Ce site ne parie pas à ta place et <strong>aucune analyse ne garantit un gain</strong>. Les probabilités
        affichées sont des estimations : un combiné à 40 % perd 6 fois sur 10. Ne mise que ce que tu peux perdre.
        Jeu interdit aux mineurs. Besoin d'aide : Joueurs Info Service, 09 74 75 13 13 (appel non surtaxé).
      </p>

      {data.mode === 'demo' && (
        <p className="alert">
          Mode démo : les équipes, cotes et statistiques ci-dessous sont <strong>fictives</strong>. Ajoute
          ODDS_API_KEY et API_FOOTBALL_KEY dans les variables d'environnement pour passer aux vraies données.
        </p>
      )}
      {data.warnings.map((w) => <p key={w} className="alert">{w}</p>)}

      <section>
        <h2>Combinés proposés</h2>
        {data.combos.length === 0 && <p className="muted">Pas assez de matchs éligibles aujourd'hui.</p>}
        <div className="grid">
          {data.combos.map((c) => (
            <article key={c.name} className="card">
              <div className="card-head">
                <h3>{c.name}</h3>
                <span className="odds-big">{odd(c.odds)}</span>
              </div>
              <p className="muted small">{c.description}</p>
              <ul className="legs">
                {c.legs.map((l) => (
                  <li key={l.matchId + l.outcome}>
                    <div>
                      <strong>{l.pick}</strong>
                      <span className="muted small">{l.match} · {l.league} · {formatKickoff(l.kickoff)}</span>
                    </div>
                    <div className="right">
                      <span>{odd(l.odds)}</span>
                      <span className="muted small">{book(l.book)}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <dl className="stats">
                <div><dt>Probabilité estimée</dt><dd>{pct(c.prob)}</dd></div>
                <div><dt>Espérance</dt><dd className={c.ev >= 0 ? 'pos' : 'neg'}>{c.ev >= 0 ? '+' : ''}{Math.round(c.ev * 100)} %</dd></div>
              </dl>
            </article>
          ))}
        </div>
        {data.combos.length > 0 && !data.combos.some((c) => c.name === 'Value') && (
          <p className="small muted">
            Pas de combiné « Value » aujourd'hui : aucune cote n'est supérieure à notre estimation de la probabilité.
            C'est fréquent, les bookmakers prennent une marge.
          </p>
        )}
      </section>

      <section>
        <h2>Analyse match par match</h2>
        <div className="matches">
          {data.matches.map((m) => (
            <details key={m.id} className="match">
              <summary>
                <span className="small muted">{formatKickoff(m.kickoff)} · {m.league}</span>
                <span className="teams">{m.home} – {m.away}</span>
                <span className="probs">
                  {['home', 'draw', 'away'].map((k, i) => {
                    const side = m.market?.h2h?.[k];
                    return (
                      <span key={k} className="prob">
                        <em>{['1', 'N', '2'][i]}</em> {side ? odd(side.bestOdds) : '–'}
                      </span>
                    );
                  })}
                </span>
              </summary>
              <table>
                <thead>
                  <tr><th>Issue</th><th>Cote max</th><th>Marché</th><th>Modèle</th></tr>
                </thead>
                <tbody>
                  {[
                    ['1', 'h2h', 'home'], ['N', 'h2h', 'draw'], ['2', 'h2h', 'away'],
                    ['+2,5', 'totals', 'over'], ['-2,5', 'totals', 'under'],
                  ].map(([lbl, mk, k]) => {
                    const side = m.market?.[mk]?.[k];
                    return (
                      <tr key={k}>
                        <td>{lbl}</td>
                        <td>{side ? `${odd(side.bestOdds)} (${book(side.bestBook)})` : '–'}</td>
                        <td>{pct(side?.fairProb)}</td>
                        <td>{pct(m.model?.[k])}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {m.expectedGoals && (
                <p className="small muted">
                  Buts attendus : {m.expectedGoals.home.toFixed(2).replace('.', ',')} – {m.expectedGoals.away.toFixed(2).replace('.', ',')}
                </p>
              )}
              {m.factors.length > 0 ? (
                <ul className="factors">
                  {m.factors.map((f) => <li key={f.key}><strong>{f.label} :</strong> {f.text}</li>)}
                </ul>
              ) : (
                <p className="small muted">Pas de statistiques pour ce match : seules les cotes sont utilisées.</p>
              )}
            </details>
          ))}
        </div>
      </section>

      <footer className="small muted">
        Méthode : probabilité finale = 65 % cotes du marché (sans marge) + 35 % modèle de Poisson
        (attaque/défense domicile-extérieur, forme sur 5 matchs, absences, confrontations directes).
        Les sélections d'un combiné sont supposées indépendantes. Mis à jour le{' '}
        {new Date(data.generatedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}.
      </footer>
    </main>
  );
}
