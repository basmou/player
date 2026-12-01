// Marchés dérivés : on cherche les buts attendus (loi de Poisson) qui
// reproduisent le mieux les probabilités 1N2 et +/-2,5 du match, puis on en
// déduit les autres marchés (les deux équipes marquent, +1,5, -3,5, scores
// exacts...). Ces marchés n'ont pas de cote bookmaker dans l'API : leur cote
// est estimée et toujours affichée avec « ≈ ».

const MAX = 10;
const FACT = [1];
for (let i = 1; i <= MAX; i++) FACT[i] = FACT[i - 1] * i;

function pvec(lambda) {
  const v = [];
  for (let k = 0; k <= MAX; k++) v.push((Math.exp(-lambda) * lambda ** k) / FACT[k]);
  return v;
}

export function scoreMatrix(lh, la) {
  const ph = pvec(lh);
  const pa = pvec(la);
  const m = [];
  let total = 0;
  for (let h = 0; h <= MAX; h++) {
    m.push([]);
    for (let a = 0; a <= MAX; a++) {
      m[h].push(ph[h] * pa[a]);
      total += ph[h] * pa[a];
    }
  }
  for (const row of m) for (let a = 0; a <= MAX; a++) row[a] /= total;
  return m;
}

function sum(m, fn) {
  let s = 0;
  for (let h = 0; h <= MAX; h++) for (let a = 0; a <= MAX; a++) if (fn(h, a)) s += m[h][a];
  return s;
}

function basic(m) {
  return {
    home: sum(m, (h, a) => h > a),
    draw: sum(m, (h, a) => h === a),
    away: sum(m, (h, a) => h < a),
    over: sum(m, (h, a) => h + a > 2.5),
  };
}

// Buts attendus qui collent le mieux aux probabilités cibles
export function fitLambdas(target) {
  const keys = Object.keys(target).filter((k) => target[k] != null);
  const err = (lh, la) => {
    const p = basic(scoreMatrix(lh, la));
    return keys.reduce((s, k) => s + (p[k] - target[k]) ** 2, 0);
  };
  let best = { lh: 1.4, la: 1.1, e: Infinity };
  for (let lh = 0.2; lh <= 4; lh += 0.1) {
    for (let la = 0.2; la <= 4; la += 0.1) {
      const e = err(lh, la);
      if (e < best.e) best = { lh, la, e };
    }
  }
  const c = { ...best };
  for (let lh = c.lh - 0.1; lh <= c.lh + 0.1; lh += 0.02) {
    for (let la = c.la - 0.1; la <= c.la + 0.1; la += 0.02) {
      if (lh <= 0.05 || la <= 0.05) continue;
      const e = err(lh, la);
      if (e < best.e) best = { lh, la, e };
    }
  }
  return { home: best.lh, away: best.la };
}

// Probabilité "finale" d'une issue de base (mélange marché + modèle)
function blendedProb(match, key) {
  const market = match.market?.h2h?.[key]?.fairProb ?? match.market?.totals?.[key]?.fairProb;
  const model = match.model?.[key];
  if (market == null) return model ?? null;
  return model == null ? market : 0.65 * market + 0.35 * model;
}

export function deriveMarkets(match) {
  if (!match.market?.h2h) return null;
  const target = {
    home: blendedProb(match, 'home'),
    draw: blendedProb(match, 'draw'),
    away: blendedProb(match, 'away'),
    over: blendedProb(match, 'over'),
  };
  const xg = fitLambdas(target);
  const m = scoreMatrix(xg.home, xg.away);
  const p = {
    over15: sum(m, (h, a) => h + a > 1.5),
    over35: sum(m, (h, a) => h + a > 3.5),
    bttsYes: sum(m, (h, a) => h > 0 && a > 0),
    homeScores: sum(m, (h) => h > 0),
    awayScores: sum(m, (h, a) => a > 0),
  };
  p.under15 = 1 - p.over15;
  p.under35 = 1 - p.over35;
  p.bttsNo = 1 - p.bttsYes;

  const scores = [];
  for (let h = 0; h <= 5; h++) for (let a = 0; a <= 5; a++) scores.push({ score: `${h}-${a}`, prob: m[h][a] });
  scores.sort((x, y) => y.prob - x.prob);

  const goals = [0, 1, 2, 3, 4, 5].map((n) => ({
    n, prob: n < 5 ? sum(m, (h, a) => h + a === n) : sum(m, (h, a) => h + a >= 5),
  }));

  return { xg, probs: p, topScores: scores.slice(0, 9), goals };
}
