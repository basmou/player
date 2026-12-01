import { MODEL, MIN_MATCHES, activeLeagues, currentSeason, hasKeys } from './config.js';
import { parisDate, parisDayWindow } from './dates.js';
import { fetchLeagueEvents, fetchLeagueOdds, summarizeOdds } from './oddsApi.js';
import * as af from './apiFootball.js';
import { analyzeMatch, leagueAverages } from './model.js';
import { findFixture, sameTeam } from './match.js';
import { buildCombos } from './combos.js';
import { demoMatches } from './demo.js';
import { deriveMarkets } from './markets.js';

const NOTES = {
  season: "Statistiques d'équipe de la saison indisponibles : les probabilités viennent des cotes des bookmakers.",
  noFootball: "Statistiques détaillées désactivées (pas de clé API-Football). Les probabilités viennent du consensus des bookmakers.",
  quota: "Le quota The Odds API est épuisé ou la clé est invalide : certaines cotes manquent. Vérifie ton compte sur the-odds-api.com.",
};

export async function getDailyPicks(now = new Date()) {
  const keys = hasKeys();
  const today = parisDate(now);
  const notes = new Set();
  let matches;
  let mode;

  if (keys.forcedDemo) {
    // Uniquement pour les tests en local (DEMO_MODE=true) : jamais en production
    mode = 'demo';
    matches = demoMatches(today, now);
  } else if (!keys.odds) {
    mode = 'nokey';
    matches = [];
    notes.add('Clé ODDS_API_KEY absente : ajoute-la dans Vercel pour afficher les matchs.');
  } else {
    mode = 'live';
    matches = await liveMatches(now, today, notes);
    if (!keys.football) notes.add(NOTES.noFootball);
    else if (matches.length) await enrichWithStats(matches, notes).catch(() => notes.add(NOTES.season));
  }

  for (const m of matches) m.derived = deriveMarkets(m);
  const { combos, singles } = buildCombos(matches);
  return { mode, date: today, generatedAt: now.toISOString(), matches, combos, singles, warnings: [...notes] };
}

async function liveMatches(now, today, notes) {
  // Fenêtre fixe sur 3 jours (aujourd'hui + 2) : l'URL ne change qu'une fois
  // par jour, donc les cotes ne sont payées qu'une fois par jour.
  const window = parisDayWindow(today, 2);
  const leagues = activeLeagues();

  // 1) Liste gratuite des matchs, pour savoir quels championnats jouent
  const withEvents = (await Promise.all(leagues.map(async (lg) => {
    const ev = await fetchLeagueEvents(lg.oddsKey, window).catch(() => []);
    return ev.some((e) => Date.parse(e.commence_time) > now.getTime()) ? lg : null;
  }))).filter(Boolean);

  // 2) Cotes uniquement pour ces championnats
  const perLeague = await Promise.all(withEvents.map(async (lg) => {
    try {
      return (await fetchLeagueOdds(lg.oddsKey, window)).map((e) => ({ lg, e }));
    } catch (err) {
      notes.add(err.message === 'quota' ? NOTES.quota : `Cotes indisponibles pour ${lg.name}.`);
      return [];
    }
  }));

  const upcoming = perLeague.flat()
    .filter(({ e }) => Date.parse(e.commence_time) > now.getTime() && e.bookmakers?.length)
    .sort((a, b) => a.e.commence_time.localeCompare(b.e.commence_time));

  // 3) Aujourd'hui d'abord ; si trop peu de matchs, on ajoute les jours suivants
  const days = [...new Set(upcoming.map(({ e }) => parisDate(new Date(e.commence_time))))];
  let kept = [];
  for (const d of days) {
    kept = kept.concat(upcoming.filter(({ e }) => parisDate(new Date(e.commence_time)) === d));
    if (kept.length >= MIN_MATCHES) break;
  }

  return kept.map(({ lg, e }) => ({
    id: e.id,
    sportKey: lg.oddsKey,
    league: lg.name,
    leagueId: lg.apiFootballId,
    kickoff: e.commence_time,
    home: e.home_team,
    away: e.away_team,
    market: summarizeOdds(e),
    model: null,
    factors: [],
  }));
}

async function enrichWithStats(matches, notes) {
  const season = currentSeason();
  const leagueIds = [...new Set(matches.map((m) => m.leagueId))];

  // Un premier appel teste l'accès à la saison : s'il échoue (offre gratuite),
  // on s'arrête là pour ne pas gaspiller le quota de 100 requêtes par jour.
  let first;
  try {
    first = await af.standings(leagueIds[0], season);
  } catch (err) {
    notes.add(/season|plan/i.test(err.message) ? NOTES.season : `Statistiques indisponibles (${err.message}).`);
    return;
  }

  const dates = [...new Set(matches.map((m) => parisDate(new Date(m.kickoff))))];
  const [fixtureLists, otherTables, injuryLists] = await Promise.all([
    Promise.all(dates.map((d) => af.fixturesByDate(d).catch(() => []))),
    Promise.all(leagueIds.slice(1).map((id) => af.standings(id, season).catch(() => []))),
    Promise.all(leagueIds.flatMap((id) => dates.map((d) => af.injuries(id, season, d).catch(() => [])))),
  ]);
  const tables = [first, ...otherTables];
  const fixtures = fixtureLists.flat();
  const tableByLeague = Object.fromEntries(leagueIds.map((id, i) => [id, tables[i]]));
  const absents = new Map();
  for (const inj of injuryLists.flat()) {
    if (inj.player?.type !== 'Missing Fixture') continue;
    const k = `${inj.fixture?.id}:${inj.team?.id}`;
    absents.set(k, (absents.get(k) || 0) + 1);
  }

  let h2hCalls = 0;
  for (const m of matches) {
    const fx = findFixture(fixtures, m.home, m.away);
    const table = tableByLeague[m.leagueId] || [];
    const row = (name, id) => table.find((t) => t.team.id === id) || table.find((t) => sameTeam(t.team.name, name));
    const home = fx ? row(m.home, fx.teams.home.id) : row(m.home);
    const away = fx ? row(m.away, fx.teams.away.id) : row(m.away);
    if (!home || !away || !home.home?.played || !away.away?.played) continue;

    let h2h = [];
    if (fx && h2hCalls < MODEL.maxH2HCalls) {
      h2hCalls++;
      h2h = await af.headToHead(fx.teams.home.id, fx.teams.away.id).catch(() => []);
    }
    const res = analyzeMatch({
      home, away,
      avg: leagueAverages(table),
      homeAbsent: fx ? absents.get(`${fx.fixture.id}:${fx.teams.home.id}`) || 0 : 0,
      awayAbsent: fx ? absents.get(`${fx.fixture.id}:${fx.teams.away.id}`) || 0 : 0,
      h2h,
    });
    m.model = res.probs;
    m.factors = res.factors;
    m.expectedGoals = { home: res.lambdaHome, away: res.lambdaAway };
  }
}
