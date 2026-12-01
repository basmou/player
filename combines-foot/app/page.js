import { getDailyPicks } from '../lib/engine.js';
import { allLegs } from '../lib/combos.js';
import App from './App.js';
import { slimMatch } from './ui.js';

export const revalidate = 1800; // les cotes elles-mêmes sont mises en cache 24 h

export default async function Home() {
  let data;
  try {
    data = await getDailyPicks();
  } catch (err) {
    return <div className="notice warn">Impossible de charger les données : {err.message}</div>;
  }
  return (
    <App
      mode={data.mode}
      date={data.date}
      generatedAt={data.generatedAt}
      warnings={data.warnings}
      legs={allLegs(data.matches)}
      matches={data.matches.map(slimMatch)}
    />
  );
}
