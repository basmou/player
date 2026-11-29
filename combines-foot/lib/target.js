// Trouve le combiné le plus probable dont la cote totale est proche de la
// cote voulue. Fonctionne côté serveur et dans le navigateur.

export const TARGETS = [1.5, 2, 3, 4, 5];
const LOW = 0.92; // tolérance : cote entre 92 % et 112 % de la cible
const HIGH = 1.12;
const MAX_LEGS = 5;
const POOL = 24;

export function findCombo(legs, target) {
  const pool = legs
    .filter((l) => l.prob >= 0.3 && l.odds >= 1.1 && l.odds <= target * HIGH)
    .sort((a, b) => b.prob - a.prob)
    .slice(0, POOL);

  let best = null;
  let closest = null;
  const chosen = [];
  const used = new Set();

  function consider(odds, prob) {
    const legsCopy = [...chosen];
    if (odds >= target * LOW && odds <= target * HIGH) {
      // On maximise la probabilité, puis l'espérance
      const ev = prob * odds - 1;
      if (!best || prob > best.prob + 1e-9 || (Math.abs(prob - best.prob) < 1e-9 && ev > best.ev)) {
        best = { legs: legsCopy, odds, prob, ev };
      }
    }
    const gap = Math.abs(Math.log(odds / target));
    if (!closest || gap < closest.gap) closest = { legs: legsCopy, odds, prob, ev: prob * odds - 1, gap };
  }

  function dfs(start, odds, prob) {
    // Au moins 2 sélections, sauf pour la cote 1,5 où un pari simple est accepté
    if (chosen.length >= (target < 2 ? 1 : 2)) consider(odds, prob);
    if (chosen.length === MAX_LEGS) return;
    for (let i = start; i < pool.length; i++) {
      const l = pool[i];
      if (used.has(l.matchId)) continue;
      const o = odds * l.odds;
      if (o > target * HIGH) continue;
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

  if (best) return { ...best, exact: true };
  if (closest) return { legs: closest.legs, odds: closest.odds, prob: closest.prob, ev: closest.ev, exact: false };
  return null;
}

export function confidence(prob) {
  if (prob >= 0.6) return { label: 'Confiance élevée', tone: 'high' };
  if (prob >= 0.4) return { label: 'Confiance moyenne', tone: 'mid' };
  if (prob >= 0.25) return { label: 'Risqué', tone: 'low' };
  return { label: 'Très risqué', tone: 'vlow' };
}
