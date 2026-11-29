import { MODEL } from './config.js';

const OUTCOMES = [
  { key: 'home', market: 'h2h', label: (m) => `Victoire ${m.home}` },
  { key: 'draw', market: 'h2h', label: () => 'Match nul' },
  { key: 'away', market: 'h2h', label: (m) => `Victoire ${m.away}` },
  { key: 'over', market: 'totals', label: () => 'Plus de 2,5 buts' },
  { key: 'under', market: 'totals', label: () => 'Moins de 2,5 buts' },
];

// Mélange la probabilité "marché" (cotes sans marge) et celle du modèle.
export function blend(marketProb, modelProb) {
  if (modelProb == null) return marketProb;
  if (marketProb == null) return modelProb;
  return MODEL.marketWeight * marketProb + (1 - MODEL.marketWeight) * modelProb;
}

export function legsForMatch(m) {
  const legs = [];
  for (const o of OUTCOMES) {
    const side = m.market?.[o.market]?.[o.key];
    if (!side) continue;
    const prob = blend(side.fairProb, m.model?.[o.key]);
    const odds = side.bestOdds;
    legs.push({
      matchId: m.id,
      match: `${m.home} - ${m.away}`,
      league: m.league,
      kickoff: m.kickoff,
      pick: o.label(m),
      outcome: o.key,
      prob,
      marketProb: side.fairProb,
      modelProb: m.model?.[o.key] ?? null,
      odds,
      book: side.bestBook,
      edge: prob * odds - 1,
    });
  }
  return legs;
}

function pickDistinct(sorted, n) {
  const used = new Set();
  const out = [];
  for (const l of sorted) {
    if (used.has(l.matchId)) continue;
    used.add(l.matchId);
    out.push(l);
    if (out.length === n) break;
  }
  return out;
}

function combo(name, description, legs) {
  if (legs.length < 2) return null;
  const odds = legs.reduce((s, l) => s * l.odds, 1);
  const prob = legs.reduce((s, l) => s * l.prob, 1);
  return { name, description, legs, odds, prob, ev: prob * odds - 1 };
}

// Toutes les sélections jouables du jour (une liste par issue de chaque match)
export function allLegs(matches) {
  return matches.flatMap(legsForMatch).filter((l) => l.odds >= 1.1 && l.odds <= 6);
}

export function buildCombos(matches) {
  const all = matches.flatMap(legsForMatch)
    .filter((l) => l.odds >= MODEL.minOdds && l.odds <= MODEL.maxOdds);

  const solid = all.filter((l) => l.prob >= MODEL.minLegProb);

  const prudent = pickDistinct([...solid].sort((a, b) => b.prob - a.prob), 2);
  const equilibre = pickDistinct([...solid].sort((a, b) => (b.prob + b.edge) - (a.prob + a.edge)), 3);
  const value = pickDistinct(
    all.filter((l) => l.edge > 0 && l.prob >= 0.45).sort((a, b) => b.edge - a.edge), 3,
  );

  return {
    combos: [
      combo('Prudent', 'Les 2 sélections les plus probables du jour.', prudent),
      combo('Équilibré', '3 sélections qui combinent probabilité et cote correcte.', equilibre),
      combo('Value', '3 sélections où notre estimation dépasse la probabilité implicite de la cote.', value),
    ].filter(Boolean),
    singles: [...all].sort((a, b) => b.prob - a.prob).slice(0, 10),
  };
}
