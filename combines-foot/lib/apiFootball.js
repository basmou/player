import { CACHE_SECONDS } from './config.js';

const BASE = 'https://v3.football.api-sports.io';

async function call(path, params) {
  const qs = new URLSearchParams(params);
  const res = await fetch(`${BASE}/${path}?${qs}`, {
    headers: { 'x-apisports-key': process.env.API_FOOTBALL_KEY },
    next: { revalidate: CACHE_SECONDS },
  });
  if (!res.ok) throw new Error(`API-Football ${path} : HTTP ${res.status}`);
  const json = await res.json();
  const errs = json.errors && (Array.isArray(json.errors) ? json.errors : Object.values(json.errors));
  if (errs && errs.length) throw new Error(`API-Football ${path} : ${errs.join(', ')}`);
  return json.response || [];
}

// 1 appel : tous les matchs du jour (filtrés ensuite par championnat)
export const fixturesByDate = (date) => call('fixtures', { date, timezone: 'Europe/Paris' });

// 1 appel par championnat : classement, forme (5 derniers), buts dom./ext.
export async function standings(league, season) {
  const r = await call('standings', { league, season });
  const groups = r[0]?.league?.standings || [];
  return groups.flat();
}

// 1 appel par championnat : joueurs absents à la date donnée
export const injuries = (league, season, date) => call('injuries', { league, season, date });

// 1 appel par match : 5 dernières confrontations directes
export const headToHead = (homeId, awayId) => call('fixtures/headtohead', { h2h: `${homeId}-${awayId}`, last: 5 });
