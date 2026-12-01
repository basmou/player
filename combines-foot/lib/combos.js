import { MODEL } from './config.js';
import { deriveMarkets } from './markets.js';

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

// Cote estimée prudente : marge type d'un point de vente (environ 10 %)
const estOdds = (fair) => Math.round((1 + (fair - 1) * 0.9) * 100) / 100;

// Indice de fiabilité d'une sélection (A à D) : la probabilité, corrigée selon
// l'accord entre bookmakers, l'accord modèle / marché et le fait que la cote
// soit réelle ou estimée.
export function reliability(leg, m) {
  let s = leg.prob * 100;
  const notes = [];
  if (leg.estimated) { s -= 4; notes.push('cote estimée'); }
  if (leg.modelProb != null && leg.marketProb != null) {
    const d = Math.abs(leg.modelProb - leg.marketProb);
    if (d > 0.08) { s -= 4; notes.push('modèle et bookmakers en désaccord'); } else if (d < 0.04) s += 2;
  }
  if (!leg.estimated) {
    const implied = Object.values(m.market?.byBook || {}).map((r) => r[leg.outcome]).filter(Boolean).map((o) => 1 / o);
    if (implied.length < 3) { s -= 3; notes.push('peu de bookmakers'); }
    else if (Math.max(...implied) - Math.min(...implied) > 0.06) { s -= 3; notes.push('cotes dispersées'); }
  }
  const grade = s >= 75 ? 'A' : s >= 62 ? 'B' : s >= 50 ? 'C' : 'D';
  return { score: Math.round(s), grade, notes };
}

// Pourquoi cette sélection tient (ou pas), en quelques mots
function reasons(l) {
  const w = [];
  if (l.prob >= 0.75) w.push('Très probable');
  else if (l.prob >= 0.6) w.push('Probable');
  if (l.market === 'Résultat' && l.prob >= 0.55) w.push('Favori net');
  if (!l.estimated && !l.notes.length) w.push('Bookmakers alignés');
  if (!l.estimated) w.push('Vraie cote');
  if (l.modelProb != null && l.marketProb != null && Math.abs(l.modelProb - l.marketProb) < 0.04) w.push('Modèle d\'accord');
  if (l.edge > 0.01) w.push('Value');
  if (l.estimated) w.push('Cote à vérifier');
  return w.slice(0, 3);
}

function makeLeg(m, o) {
  const leg = {
    matchId: m.id,
    match: `${m.home} - ${m.away}`,
    league: m.league,
    kickoff: m.kickoff,
    market: o.market,
    pick: o.pick,
    short: o.short,
    outcome: o.outcome,
    prob: o.prob,
    marketProb: o.marketProb ?? null,
    modelProb: o.modelProb ?? null,
    odds: o.odds,
    fair: 1 / o.prob,
    book: o.book ?? null,
    estimated: Boolean(o.estimated),
    edge: o.prob * o.odds - 1,
  };
  const r = reliability(leg, m);
  leg.grade = r.grade;
  leg.score = r.score;
  leg.notes = r.notes;
  leg.why = reasons(leg);
  return leg;
}

export function legsForMatch(m) {
  const legs = [];
  for (const o of OUTCOMES) {
    const side = m.market?.[o.market]?.[o.key];
    if (!side) continue;
    legs.push(makeLeg(m, {
      market: o.market === 'h2h' ? 'Résultat' : 'Buts',
      pick: o.label(m),
      short: { home: '1', draw: 'N', away: '2', over: '+2,5', under: '-2,5' }[o.key],
      outcome: o.key,
      prob: blend(side.fairProb, m.model?.[o.key]),
      marketProb: side.fairProb,
      modelProb: m.model?.[o.key] ?? null,
      odds: side.bestOdds,
      book: side.bestBook,
    }));
  }

  // Double chance : pas fournie par l'API, on l'estime à partir des cotes 1N2.
  // La cote affichée est volontairement prudente (marge du bookmaker incluse)
  // et marquée "≈" : vérifie-la chez ton bookmaker.
  const h = m.market?.h2h;
  if (h) {
    const p = Object.fromEntries(['home', 'draw', 'away'].map((k) => [k, blend(h[k].fairProb, m.model?.[k])]));
    const DC = [
      { key: '1X', a: 'home', b: 'draw', label: `${m.home} ou nul` },
      { key: 'X2', a: 'draw', b: 'away', label: `${m.away} ou nul` },
      { key: '12', a: 'home', b: 'away', label: `${m.home} ou ${m.away}` },
    ];
    for (const d of DC) {
      const synthetic = 1 / (1 / h[d.a].bestOdds + 1 / h[d.b].bestOdds);
      legs.push(makeLeg(m, {
        market: 'Double chance',
        pick: `Double chance : ${d.label}`,
        short: d.key,
        outcome: d.key,
        prob: p[d.a] + p[d.b],
        marketProb: h[d.a].fairProb + h[d.b].fairProb,
        modelProb: m.model ? m.model[d.a] + m.model[d.b] : null,
        odds: estOdds(synthetic),
        estimated: true,
      }));
    }
  }

  // Marchés déduits de la loi de Poisson ajustée sur les cotes
  const d = (m.derived === undefined ? deriveMarkets(m) : m.derived)?.probs;
  if (d) {
    const DERIVED = [
      ['over15', 'Buts', 'Plus de 1,5 but', '+1,5'],
      ['under15', 'Buts', 'Moins de 1,5 but', '-1,5'],
      ['over35', 'Buts', 'Plus de 3,5 buts', '+3,5'],
      ['under35', 'Buts', 'Moins de 3,5 buts', '-3,5'],
      ['bttsYes', 'Les deux équipes marquent', 'Les deux équipes marquent : oui', 'BTTS oui'],
      ['bttsNo', 'Les deux équipes marquent', 'Les deux équipes marquent : non', 'BTTS non'],
      ['homeScores', 'Buts par équipe', `${m.home} marque`, `${m.home.split(' ')[0]} marque`],
      ['awayScores', 'Buts par équipe', `${m.away} marque`, `${m.away.split(' ')[0]} marque`],
    ];
    for (const [key, market, pick, short] of DERIVED) {
      const prob = d[key];
      if (!(prob > 0.02 && prob < 0.98)) continue;
      legs.push(makeLeg(m, { market, pick, short, outcome: key, prob, odds: estOdds(1 / prob), estimated: true }));
    }
  }
  return legs;
}

// Résultat d'une sélection une fois le score connu : true, false
export function legWon(outcome, homeGoals, awayGoals) {
  const t = homeGoals + awayGoals;
  switch (outcome) {
    case 'home': return homeGoals > awayGoals;
    case 'draw': return homeGoals === awayGoals;
    case 'away': return awayGoals > homeGoals;
    case 'over': return t > 2.5;
    case 'under': return t < 2.5;
    case '1X': return homeGoals >= awayGoals;
    case 'X2': return awayGoals >= homeGoals;
    case '12': return homeGoals !== awayGoals;
    case 'over15': return t > 1.5;
    case 'under15': return t < 1.5;
    case 'over35': return t > 3.5;
    case 'under35': return t < 3.5;
    case 'bttsYes': return homeGoals > 0 && awayGoals > 0;
    case 'bttsNo': return homeGoals === 0 || awayGoals === 0;
    case 'homeScores': return homeGoals > 0;
    case 'awayScores': return awayGoals > 0;
    default: return false;
  }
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
