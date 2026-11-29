// Championnats suivis : clé The Odds API <-> identifiant API-Football
export const LEAGUES = [
  { name: 'Ligue 1', oddsKey: 'soccer_france_ligue_one', apiFootballId: 61 },
  { name: 'Premier League', oddsKey: 'soccer_epl', apiFootballId: 39 },
  { name: 'LaLiga', oddsKey: 'soccer_spain_la_liga', apiFootballId: 140 },
  { name: 'Serie A', oddsKey: 'soccer_italy_serie_a', apiFootballId: 135 },
  { name: 'Bundesliga', oddsKey: 'soccer_germany_bundesliga', apiFootballId: 78 },
  { name: 'Ligue des champions', oddsKey: 'soccer_uefa_champs_league', apiFootballId: 2 },
  { name: 'Ligue Europa', oddsKey: 'soccer_uefa_europa_league', apiFootballId: 3 },
];

export const TIMEZONE = 'Europe/Paris';

// Bookmakers français couverts par The Odds API (région "fr")
export const BOOKMAKER_LABELS = {
  betclic_fr: 'Betclic',
  unibet_fr: 'Unibet',
  winamax_fr: 'Winamax',
  pmu_fr: 'PMU',
  netbet_fr: 'NetBet',
};

// Réglages du modèle
export const MODEL = {
  marketWeight: 0.65, // poids des cotes du marché dans la probabilité finale
  minLegProb: 0.5, // probabilité minimale d'une sélection
  minOdds: 1.2,
  maxOdds: 2.6,
  maxH2HCalls: 15, // limite d'appels API-Football par jour
};

// Cache des appels externes (secondes). Une mise à jour par jour suffit
// à rester dans les quotas gratuits.
export const CACHE_SECONDS = 6 * 3600;

export function currentSeason(date = new Date()) {
  // Saison européenne : août -> mai. Novembre 2026 => saison 2026.
  const y = date.getUTCFullYear();
  return date.getUTCMonth() >= 6 ? y : y - 1;
}

export function hasKeys() {
  return {
    odds: Boolean(process.env.ODDS_API_KEY),
    football: Boolean(process.env.API_FOOTBALL_KEY),
    forcedDemo: process.env.DEMO_MODE === 'true',
  };
}
