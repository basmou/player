import { getDailyPicks } from '../../lib/engine.js';
import { MatchCard, Notes, longDate } from '../ui.js';

export const revalidate = 1800;
export const metadata = { title: 'Matchs · Combinés du jour' };

export default async function Matchs() {
  const data = await getDailyPicks();
  // Regroupement par jour puis par championnat
  const byDay = new Map();
  for (const m of data.matches) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(m.kickoff));
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(m);
  }
  return (
    <main>
      <div className="subbar"><span>{data.matches.length} matchs analysés</span></div>
      <Notes warnings={data.warnings} mode={data.mode} />
      {data.matches.length === 0 && <p className="panel empty">Aucun match à venir pour le moment.</p>}
      {[...byDay].map(([day, list]) => (
        <section key={day}>
          <h2 className="h2">{longDate(day)}</h2>
          <div className="match-grid">
            {list.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        </section>
      ))}
    </main>
  );
}
