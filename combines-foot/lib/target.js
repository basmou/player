// Trouve le combiné le plus probable dont la cote totale est proche de la
// cote voulue. Fonctionne côté serveur et dans le navigateur.

export const TARGETS = [1.5, 2, 3, 4, 5];
const MAX_LEGS = 5;
const POOL = 30;

function search(legs, target, low, high) {
  const minLegs = target < 2 ? 1 : 2; // pari simple accepté seulement pour la cote 1,5
  const pool = legs
    .filter((l) => l.prob >= 0.3 && l.odds >= 1.08 && l.odds <= target * high)
    .sort((a, b) => b.prob - a.prob)
    .slice(0, POOL);

  let best = null;
  const chosen = [];
  const used = new Set();

  function dfs(start, odds, prob) {
    if (chosen.length >= minLegs && odds >= target * low) {
      const ev = prob * odds - 1;
      const gap = Math.abs(Math.log(odds / target));
      // On maximise la probabilité ; à égalité, la cote la plus proche de la cible
      if (!best || prob > best.prob + 1e-9 || (Math.abs(prob - best.prob) < 1e-9 && gap < best.gap)) {
        best = { legs: [...chosen], odds, prob, ev, gap };
      }
    }
    if (chosen.length === MAX_LEGS) return;
    for (let i = start; i < pool.length; i++) {
      const l = pool[i];
      if (used.has(l.matchId)) continue;
      const o = odds * l.odds;
      if (o > target * high) continue;
      const p = prob * l.prob;
      if (best && p <= best.prob) continue; // ne peut plus faire mieux
      used.add(l.matchId);
      chosen.push(l);
      dfs(i + 1, o, p);
      chosen.pop();
      used.delete(l.matchId);
    }
  }
  dfs(0, 1, 1);
  return best;
}

export function findCombo(legs, target) {
  // 1. Cote entre -8 % et +12 % de la cible
  const exact = search(legs, target, 0.92, 1.12);
  if (exact) return { ...exact, exact: true, estimated: exact.legs.some((l) => l.estimated) };
  // 2. Sinon, le combiné le plus proche dans une fourchette plus large
  const near = search(legs, target, 0.7, 1.45);
  if (near) return { ...near, exact: false, estimated: near.legs.some((l) => l.estimated) };
  return null;
}

export function confidence(prob) {
  if (prob >= 0.6) return { label: 'Confiance élevée', tone: 'high' };
  if (prob >= 0.4) return { label: 'Confiance moyenne', tone: 'mid' };
  if (prob >= 0.25) return { label: 'Risqué', tone: 'low' };
  return { label: 'Très risqué', tone: 'vlow' };
}
