// Données de démonstration : équipes et cotes FICTIVES, générées à partir
// de la date pour que la page change chaque jour. Utilisé tant qu'aucune
// clé ODDS_API_KEY n'est configurée.
import { analyzeMatch, outcomeProbs } from './model.js';

const TEAMS = [
  ['Ligue 1', ['Paris', 'Marseille', 'Lyon', 'Monaco', 'Lille', 'Lens', 'Nice', 'Rennes']],
  ['Premier League', ['Arsenal', 'Liverpool', 'Chelsea', 'Newcastle', 'Aston Villa', 'Brighton']],
  ['LaLiga', ['Barcelone', 'Real Madrid', 'Atlético', 'Villarreal', 'Bilbao', 'Betis']],
  ['Serie A', ['Inter', 'Naples', 'Juventus', 'Milan', 'Atalanta', 'Rome']],
];

function rng(seed) {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function fakeRow(r, id, name) {
  const played = 7;
  const res = 'WDL';
  const form = Array.from({ length: 5 }, () => res[Math.floor(r() ** 1.3 * 3)]).join('');
  const g = () => Math.round((0.6 + r() * 1.8) * played);
  return {
    team: { id, name },
    form,
    home: { played, goals: { for: g(), against: g() } },
    away: { played, goals: { for: g(), against: g() } },
  };
}

function fakeOdds(r, probs, keys) {
  const margin = 1.06;
  const out = {};
  for (const k of keys) {
    const noisy = probs[k] * (0.9 + r() * 0.2);
    const price = Math.max(1.05, Math.round((1 / (noisy * margin)) * 100) / 100);
    out[k] = { fairProb: noisy, bestOdds: price, bestBook: ['betclic_fr', 'winamax_fr', 'unibet_fr'][Math.floor(r() * 3)] };
  }
  const sum = keys.reduce((s, k) => s + out[k].fairProb, 0);
  for (const k of keys) out[k].fairProb /= sum;
  return out;
}

export function demoMatches(ymd, now = new Date()) {
  const r = rng(ymd);
  const matches = [];
  let id = 1;
  for (const [league, teams] of TEAMS) {
    const pool = [...teams].sort(() => r() - 0.5);
    for (let i = 0; i + 1 < pool.length && i < 4; i += 2) {
      const home = fakeRow(r, id++, pool[i]);
      const away = fakeRow(r, id++, pool[i + 1]);
      const h2h = Array.from({ length: 4 }, () => ({
        teams: { home: { id: home.team.id }, away: { id: away.team.id } },
        goals: { home: Math.floor(r() * 4), away: Math.floor(r() * 3) },
      }));
      const res = analyzeMatch({
        home, away, avg: { home: 1.55, away: 1.2 },
        homeAbsent: Math.floor(r() * 4), awayAbsent: Math.floor(r() * 4), h2h,
      });
      const startsIn = 1 + Math.floor(r() * 8); // heures
      const truth = outcomeProbs(res.lambdaHome * (0.85 + r() * 0.3), res.lambdaAway * (0.85 + r() * 0.3));
      matches.push({
        id: `demo-${id}`,
        league,
        kickoff: new Date(Math.ceil(now.getTime() / 3600000 + startsIn) * 3600000).toISOString(),
        home: home.team.name,
        away: away.team.name,
        sportKey: 'demo',
        market: (() => {
          const h2h = fakeOdds(r, truth, ['home', 'draw', 'away']);
          const totals = fakeOdds(r, truth, ['over', 'under']);
          const byBook = {};
          for (const b of ['betclic_fr', 'winamax_fr', 'unibet_fr', 'pmu_fr']) {
            byBook[b] = {};
            for (const [k, v] of Object.entries({ ...h2h, ...totals })) {
              byBook[b][k] = Math.round(v.bestOdds * (0.94 + r() * 0.06) * 100) / 100;
            }
          }
          return { h2h, totals, byBook };
        })(),
        model: res.probs,
        factors: res.factors,
        expectedGoals: { home: res.lambdaHome, away: res.lambdaAway },
      });
    }
  }
  return matches.sort((a, b) => a.kickoff.localeCompare(b.kickoff));
}
