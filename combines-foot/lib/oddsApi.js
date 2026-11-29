import { ODDS_CACHE_SECONDS } from './config.js';

const BASE = 'https://api.the-odds-api.com/v4';

// Liste des matchs d'un championnat : GRATUIT (ne consomme aucun crédit).
// Sert à n'appeler les cotes que pour les championnats qui jouent.
export async function fetchLeagueEvents(oddsKey, window) {
  const params = new URLSearchParams({
    apiKey: process.env.ODDS_API_KEY,
    commenceTimeFrom: window.from,
    commenceTimeTo: window.to,
  });
  const res = await fetch(`${BASE}/sports/${oddsKey}/events?${params}`, {
    next: { revalidate: ODDS_CACHE_SECONDS },
  });
  if (res.status === 404 || res.status === 422) return [];
  if (!res.ok) throw new Error(`The Odds API ${oddsKey} : HTTP ${res.status}`);
  return res.json();
}

// Cotes 1N2 et +/-2,5 buts des bookmakers français (région "fr").
// Coût : 2 crédits par championnat. La fenêtre ne dépend que de la date,
// donc l'URL (et le cache) ne change qu'une fois par jour.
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
    next: { revalidate: ODDS_CACHE_SECONDS },
  });
  if (res.status === 404 || res.status === 422) return [];
  if (res.status === 401) throw new Error('quota');
  if (!res.ok) throw new Error(`The Odds API ${oddsKey} : HTTP ${res.status}`);
  return res.json();
}

// Scores des 3 derniers jours (2 crédits). Utilisé une fois par jour pour
// valider les combinés de l'historique.
export async function fetchScores(oddsKey) {
  const params = new URLSearchParams({ apiKey: process.env.ODDS_API_KEY, daysFrom: '3' });
  const res = await fetch(`${BASE}/sports/${oddsKey}/scores?${params}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`The Odds API scores ${oddsKey} : HTTP ${res.status}`);
  return res.json();
}

// Transforme un événement The Odds API en cotes exploitables :
// meilleure cote par issue, probabilité "sans marge" moyenne, et le
// détail par bookmaker pour le comparateur.
export function summarizeOdds(event) {
  const h2h = { home: [], draw: [], away: [] };
  const totals = { over: [], under: [] };
  const byBook = {};

  for (const bk of event.bookmakers || []) {
    const row = (byBook[bk.key] = byBook[bk.key] || {});
    for (const m of bk.markets || []) {
      if (m.key === 'h2h') {
        for (const o of m.outcomes) {
          const slot = o.name === event.home_team ? 'home' : o.name === event.away_team ? 'away' : 'draw';
          h2h[slot].push({ price: o.price, book: bk.key });
          row[slot] = o.price;
        }
      } else if (m.key === 'totals') {
        for (const o of m.outcomes) {
          if (o.point !== 2.5) continue;
          const slot = o.name === 'Over' ? 'over' : 'under';
          totals[slot].push({ price: o.price, book: bk.key });
          row[slot] = o.price;
        }
      }
    }
  }

  return {
    h2h: fairMarket(h2h),
    totals: fairMarket(totals),
    byBook,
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
