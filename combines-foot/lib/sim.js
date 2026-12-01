// Simulateur : rejoue le même type de pari un grand nombre de fois pour
// montrer la variance réelle (séries de défaites, bankroll après N paris).

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function simulate({ prob, odds, stake = 10, bankroll = 100, bets = 50, runs = 1000, seed = 7 }) {
  const r = rng(seed);
  const paths = [];
  let positive = 0, ruined = 0, worstStreakSum = 0;
  const finals = [];
  for (let k = 0; k < runs; k++) {
    let b = bankroll, streak = 0, worst = 0;
    const path = [b];
    for (let i = 0; i < bets; i++) {
      if (b < stake) { path.push(b); continue; }
      b -= stake;
      if (r() < prob) { b += stake * odds; streak = 0; } else { streak++; worst = Math.max(worst, streak); }
      path.push(b);
    }
    if (b < stake) ruined++;
    if (b > bankroll) positive++;
    worstStreakSum += worst;
    finals.push(b);
    paths.push(path);
  }
  const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const bands = [];
  for (let i = 0; i <= bets; i++) {
    const col = paths.map((p) => p[i]);
    bands.push({ i, p10: q(col, 0.1), p25: q(col, 0.25), p50: q(col, 0.5), p75: q(col, 0.75), p90: q(col, 0.9) });
  }
  return {
    bands,
    samples: paths.slice(0, 12),
    positive: positive / runs,
    ruined: ruined / runs,
    worstStreak: worstStreakSum / runs,
    median: q(finals, 0.5),
    expected: bankroll + bets * stake * (prob * odds - 1),
  };
}
