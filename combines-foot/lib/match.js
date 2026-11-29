// Rapprochement des noms d'équipes entre The Odds API et API-Football
const STOP = new Set([
  'fc', 'afc', 'cf', 'sc', 'ac', 'as', 'ss', 'ssc', 'us', 'rc', 'cd', 'ud', 'sd',
  'club', 'de', 'del', 'la', 'le', 'les', 'the', 'and', 'calcio', 'football',
  'olympique', 'stade', 'real', 'sporting', 'vfb', 'vfl', 'tsg', 'bv', 'borussia',
  '1899', '1900', '1901', '1904', '1907', '1909', '04', '05', 'hotspur', 'city', 'united',
]);

const ALIASES = {
  'paris saint germain': 'psg', 'paris sg': 'psg',
  'manchester united': 'manutd', 'man united': 'manutd', 'manchester utd': 'manutd',
  'manchester city': 'mancity', 'man city': 'mancity',
  'inter milan': 'inter', 'internazionale': 'inter', 'fc internazionale milano': 'inter',
  'ac milan': 'milan', 'atletico madrid': 'atletico', 'atletico de madrid': 'atletico',
  'bayern munich': 'bayern', 'bayern munchen': 'bayern', 'fc bayern munchen': 'bayern',
  'wolverhampton wanderers': 'wolves', 'tottenham hotspur': 'tottenham',
  'brighton and hove albion': 'brighton', 'nottingham forest': 'nottingham',
  'west ham united': 'westham', 'newcastle united': 'newcastle',
};

export function normalize(name = '') {
  const base = name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (ALIASES[base]) return [ALIASES[base]];
  const tokens = base.split(' ').filter((t) => t && !STOP.has(t));
  return tokens.length ? tokens : base.split(' ');
}

export function sameTeam(a, b) {
  const ta = normalize(a);
  const tb = normalize(b);
  if (ta.join(' ') === tb.join(' ')) return true;
  const common = ta.filter((t) => tb.includes(t) || tb.some((u) => u.length > 3 && (u.startsWith(t) || t.startsWith(u))));
  return common.length > 0 && common.length >= Math.min(ta.length, tb.length);
}

export function findFixture(fixtures, home, away) {
  return fixtures.find((f) => sameTeam(f.teams.home.name, home) && sameTeam(f.teams.away.name, away)) || null;
}
