import { CACHE_SECONDS } from './config.js';

const BASE = 'https://api.the-odds-api.com/v4';

// Récupère les cotes 1N2 et +/-2,5 buts des bookmakers français (région "fr")
// Coût : 2 crédits par championnat (2 marchés x 1 région).
export async function fetchLeagueOdds(oddsKey, window) {
  const params = new URLSearchParams({
    apiKey: process.env.ODDS_API_KEY,
    regions: 'fr',
    markets: 'h2h,totals',
    oddsFormat: 'decimal',
    commenceTimeFrom: window.from,
    commenceTimeTo: window.to,
  });
  const res = await fetch(`${BASE}/sports/${oddsKey}/odds?${params}`, {
    next: { revalidate: CACHE_SECONDS },
  });
  if (res.status === 404 || res.status === 422) return []; // championnat hors saison
  if (!res.ok) throw new Error(`The Odds API ${oddsKey} : HTTP ${res.status}`);
  return res.json();
}

// Transforme un événement The Odds API en cotes exploitables :
// meilleure cote par issue + probabilité implicite "sans marge" moyenne.
export function summarizeOdds(event) {
  const h2h = { home: [], draw: [], away: [] };
  const totals = { over: [], under: [] };

  for (const bk of event.bookmakers || []) {
    for (const m of bk.markets || []) {
      if (m.key === 'h2h') {
        for (const o of m.outcomes) {
          const slot = o.name === event.home_team ? 'home' : o.name === event.away_team ? 'away' : 'draw';
          h2h[slot].push({ price: o.price, book: bk.key });
        }
      } else if (m.key === 'totals') {
        for (const o of m.outcomes) {
          if (o.point !== 2.5) continue;
          totals[o.name === 'Over' ? 'over' : 'under'].push({ price: o.price, book: bk.key });
        }
      }
    }
  }

  return {
    h2h: fairMarket(h2h),
    totals: fairMarket(totals),
    bookmakers: (event.bookmakers || []).map((b) => b.key),
  };
}

function fairMarket(sides) {
  const keys = Object.keys(sides);
  if (keys.some((k) => sides[k].length === 0)) return null;
  const avgInv = {};
  for (const k of keys) {
    avgInv[k] = sides[k].reduce((s, o) => s + 1 / o.price, 0) / sides[k].length;
  }
  const overround = keys.reduce((s, k) => s + avgInv[k], 0);
  const out = {};
  for (const k of keys) {
    const best = sides[k].reduce((a, b) => (b.price > a.price ? b : a));
    out[k] = { fairProb: avgInv[k] / overround, bestOdds: best.price, bestBook: best.book };
  }
  out.margin = overround - 1;
  return out;
}
