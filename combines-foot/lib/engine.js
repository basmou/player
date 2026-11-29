import { LEAGUES, MODEL, currentSeason, hasKeys } from './config.js';
import { parisDate, parisDayWindow } from './dates.js';
import { fetchLeagueOdds, summarizeOdds } from './oddsApi.js';
import * as af from './apiFootball.js';
import { analyzeMatch, leagueAverages } from './model.js';
import { findFixture, sameTeam } from './match.js';
import { buildCombos } from './combos.js';
import { demoMatches } from './demo.js';

export async function getDailyPicks(now = new Date()) {
  const keys = hasKeys();
  const today = parisDate(now);
  const warnings = [];
  let matches;
  let mode;

  if (!keys.odds || keys.forcedDemo) {
    mode = 'demo';
    matches = demoMatches(today, now);
  } else {
    mode = keys.football ? 'live' : 'live-odds-only';
    if (!keys.football) warnings.push('Clé API-Football absente : seules les cotes sont utilisées (pas de forme, blessures ni confrontations).');
    matches = await liveMatches(now, today, keys.football, warnings);
  }

  const { combos, singles } = buildCombos(matches);
  return { mode, date: today, generatedAt: now.toISOString(), matches, combos, singles, warnings };
}

async function liveMatches(now, today, withStats, warnings) {
  // Matchs d'aujourd'hui et de demain ; on garde demain seulement si
  // aujourd'hui compte moins de 3 matchs.
  const window = parisDayWindow(today, 1);
  window.from = new Date(Math.max(Date.parse(window.from), now.getTime())).toISOString().replace(/\.\d{3}Z$/, 'Z');

  const perLeague = await Promise.all(LEAGUES.map(async (lg) => {
    try {
      const events = await fetchLeagueOdds(lg.oddsKey, window);
      return events.map((e) => ({ lg, e }));
    } catch (err) {
      warnings.push(err.message);
      return [];
    }
  }));
  let events = perLeague.flat();
  const todays = events.filter(({ e }) => parisDate(new Date(e.commence_time)) === today);
  if (todays.length >= 3) events = todays;
  events.sort((a, b) => a.e.commence_time.localeCompare(b.e.commence_time));

  const matches = events.map(({ lg, e }) => ({
    id: e.id,
    league: lg.name,
    leagueId: lg.apiFootballId,
    kickoff: e.commence_time,
    home: e.home_team,
    away: e.away_team,
    market: summarizeOdds(e),
    model: null,
    factors: [],
  }));

  if (withStats && matches.length) {
    try {
      await enrichWithStats(matches, warnings);
    } catch (err) {
      warnings.push(`Statistiques indisponibles : ${err.message}`);
    }
  }
  return matches;
}

async function enrichWithStats(matches, warnings) {
  const season = currentSeason();
  const dates = [...new Set(matches.map((m) => parisDate(new Date(m.kickoff))))];
  const leagueIds = [...new Set(matches.map((m) => m.leagueId))];

  const [fixtureLists, tables, injuryLists] = await Promise.all([
    Promise.all(dates.map((d) => af.fixturesByDate(d))),
    Promise.all(leagueIds.map((id) => af.standings(id, season).catch((e) => { warnings.push(e.message); return []; }))),
    Promise.all(leagueIds.flatMap((id) => dates.map((d) => af.injuries(id, season, d).catch(() => [])))),
  ]);
  const fixtures = fixtureLists.flat();
  const tableByLeague = Object.fromEntries(leagueIds.map((id, i) => [id, tables[i]]));
  const absents = new Map(); // `${fixtureId}:${teamId}` -> nombre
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
    // Coupes d'Europe : pas de bilan dom./ext. pertinent en phase de ligue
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
