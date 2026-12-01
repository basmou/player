import { getDailyPicks } from '../../lib/engine.js';
import { allLegs } from '../../lib/combos.js';
import Deck from './Deck.js';

export const revalidate = 1800;
export const metadata = { title: 'Explorer · Tribune' };

export default async function Explorer() {
  const data = await getDailyPicks();
  const seen = new Map();
  // Les 2 meilleures sélections de chaque match, des plus fiables aux moins fiables
  const cards = allLegs(data.matches).filter((l) => l.odds >= 1.15 && l.prob >= 0.35 && !l.estimated).sort((a, b) => b.score - a.score)
    .filter((l) => { const n = seen.get(l.matchId) || 0; seen.set(l.matchId, n + 1); return n < 2; }).slice(0, 30);
  return <Deck cards={cards} />;
}
