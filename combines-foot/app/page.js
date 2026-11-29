import { getDailyPicks } from '../lib/engine.js';
import { allLegs } from '../lib/combos.js';
import App from './App.js';

export const revalidate = 3600; // page régénérée au plus une fois par heure

export default async function Home() {
  let data;
  try {
    data = await getDailyPicks();
  } catch (err) {
    return (
      <main className="wrap">
        <h1 className="title">Combinés du jour</h1>
        <p className="alert">Impossible de charger les données : {err.message}</p>
      </main>
    );
  }

  // On n'envoie au navigateur que ce dont l'interface a besoin
  const matches = data.matches.map((m) => ({
    id: m.id, league: m.league, kickoff: m.kickoff, home: m.home, away: m.away,
    market: m.market, model: m.model, factors: m.factors, expectedGoals: m.expectedGoals || null,
  }));

  return (
    <App
      mode={data.mode}
      date={data.date}
      generatedAt={data.generatedAt}
      warnings={data.warnings}
      legs={allLegs(data.matches)}
      matches={matches}
      aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)}
    />
  );
}
