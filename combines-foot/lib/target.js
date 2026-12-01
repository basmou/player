// Trouve les combinés les plus probables dont la cote totale est proche de la
// cote voulue. Fonctionne côté serveur et dans le navigateur.

export const TARGETS = [1.5, 2, 3, 4, 5];
const POOL = 24;

// Probabilité "prudente" utilisée pour classer : une cote estimée ou un
// désaccord entre sources coûte quelques points.
const safeProb = (l) => l.prob * (l.estimated ? 0.95 : 1) * (l.notes?.length > (l.estimated ? 1 : 0) ? 0.97 : 1);

function search(legs, target, low, high, { maxLegs = 5, exclude = new Set() } = {}) {
  const minLegs = target < 2 ? 1 : 2; // pari simple accepté seulement pour la cote 1,5
  const ok = legs.filter((l) => !exclude.has(l.matchId) && l.prob >= 0.3 && l.odds >= 1.08 && l.odds <= target * high);
  // Deux viviers : les plus probables, et les plus "efficaces" (beaucoup de
  // cote pour peu de risque). Le second permet d'atteindre les grosses cotes.
  const byProb = [...ok].sort((a, b) => safeProb(b) - safeProb(a)).slice(0, POOL);
  const eff = (l) => Math.log(l.odds) / -Math.log(safeProb(l));
  const byEff = [...ok].sort((a, b) => eff(b) - eff(a)).slice(0, POOL);
  const pool = [...new Set([...byProb, ...byEff])].sort((a, b) => safeProb(b) - safeProb(a));

  let best = null;
  const chosen = [];
  const used = new Set();

  function dfs(start, odds, score) {
    if (chosen.length >= minLegs && odds >= target * low) {
      const gap = Math.abs(Math.log(odds / target));
      if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) < 1e-9 && gap < best.gap)) {
        best = { legs: [...chosen], odds, score, gap };
      }
    }
    if (chosen.length === maxLegs) return;
    for (let i = start; i < pool.length; i++) {
      const l = pool[i];
      if (used.has(l.matchId)) continue;
      const o = odds * l.odds;
      if (o > target * high) continue;
      const s = score * safeProb(l);
      if (best && s <= best.score) continue; // ne peut plus faire mieux
      used.add(l.matchId);
      chosen.push(l);
      dfs(i + 1, o, s);
      chosen.pop();
      used.delete(l.matchId);
    }
  }
  dfs(0, 1, 1);
  if (!best) return null;
  const prob = best.legs.reduce((s, l) => s * l.prob, 1);
  return { legs: best.legs, odds: best.odds, prob, ev: prob * best.odds - 1, gap: best.gap };
}

function finish(c, exact) {
  return { ...c, exact, estimated: c.legs.some((l) => l.estimated), grade: gradeOf(c.prob) };
}

export function findCombo(legs, target, opts = {}) {
  // 1. Cote entre -8 % et +12 % de la cible
  const exact = search(legs, target, 0.92, 1.12, opts);
  if (exact) return finish(exact, true);
  // 2. Sinon, le combiné le plus proche dans une fourchette plus large
  const near = search(legs, target, 0.7, 1.45, opts);
  return near ? finish(near, false) : null;
}

// Jusqu'à 3 combinés différents pour la même cote : on retire tour à tour un
// match du meilleur combiné pour obtenir des alternatives.
export function findCombos(legs, target, opts = {}, n = 3) {
  const first = findCombo(legs, target, opts);
  if (!first) return [];
  const out = [first];
  const sig = (c) => c.legs.map((l) => l.matchId + l.outcome).sort().join('|');
  const seen = new Set([sig(first)]);
  const banned = new Set(opts.exclude || []);
  for (const l of [...first.legs].sort((a, b) => a.prob - b.prob)) {
    if (out.length >= n) break;
    const c = findCombo(legs, target, { ...opts, exclude: new Set([...banned, l.matchId]) });
    if (c && !seen.has(sig(c))) { seen.add(sig(c)); out.push(c); }
  }
  // Encore trop peu : on retire le match le plus probable du dernier trouvé
  while (out.length < n) {
    const last = out[out.length - 1];
    last.legs.forEach((l) => banned.add(l.matchId));
    const c = findCombo(legs, target, { ...opts, exclude: banned });
    if (!c || seen.has(sig(c))) break;
    seen.add(sig(c));
    out.push(c);
  }
  return out;
}

export function gradeOf(prob) {
  return prob >= 0.6 ? 'A' : prob >= 0.42 ? 'B' : prob >= 0.27 ? 'C' : 'D';
}

export function confidence(prob) {
  if (prob >= 0.6) return { label: 'Confiance élevée', tone: 'high' };
  if (prob >= 0.4) return { label: 'Confiance moyenne', tone: 'mid' };
  if (prob >= 0.25) return { label: 'Risqué', tone: 'low' };
  return { label: 'Très risqué', tone: 'vlow' };
}

// Frontière : pour une série de cotes, la meilleure probabilité atteignable.
export const FRONTIER = [1.3, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5, 4, 5, 6, 8, 10];
export function frontierPoint(legs, target, opts = {}) {
  const c = findCombo(legs, target, opts);
  return c && c.exact ? { target, combo: c } : { target, combo: c || null };
}
