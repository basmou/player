// Modèle statistique : loi de Poisson sur les buts attendus, ajustée par
// la forme, les absences et les confrontations directes.

const MAX_GOALS = 10;

function poisson(k, lambda) {
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) p *= lambda / i;
  return p;
}

export function outcomeProbs(lambdaHome, lambdaAway) {
  let home = 0, draw = 0, away = 0, under = 0;
  for (let h = 0; h <= MAX_GOALS; h++) {
    for (let a = 0; a <= MAX_GOALS; a++) {
      const p = poisson(h, lambdaHome) * poisson(a, lambdaAway);
      if (h > a) home += p; else if (h === a) draw += p; else away += p;
      if (h + a <= 2) under += p;
    }
  }
  const total = home + draw + away;
  return {
    home: home / total, draw: draw / total, away: away / total,
    under: under / total, over: 1 - under / total,
  };
}

// Points sur les 5 derniers matchs, entre 0 et 1 ("WWDLW" -> 10/15)
export function formScore(form = '') {
  const last = form.slice(-5).split('');
  if (!last.length) return 0.5;
  const pts = last.reduce((s, r) => s + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0);
  return pts / (last.length * 3);
}

export function leagueAverages(table) {
  let hg = 0, ag = 0, n = 0;
  for (const t of table) {
    hg += t.home?.goals?.for || 0;
    ag += t.away?.goals?.for || 0;
    n += t.home?.played || 0;
  }
  return n ? { home: hg / n, away: ag / n } : { home: 1.5, away: 1.2 };
}

// Ratio lissé vers 1 quand l'échantillon est petit
function ratio(goals, played, avg, prior = 4) {
  if (!played || !avg) return 1;
  const raw = goals / played / avg;
  const w = played / (played + prior);
  return w * raw + (1 - w);
}

/**
 * @param {object} p
 * @param {object} p.home  ligne de classement API-Football de l'équipe à domicile
 * @param {object} p.away  ligne de classement de l'équipe à l'extérieur
 * @param {object} p.avg   moyennes du championnat { home, away }
 * @param {number} p.homeAbsent  nombre de joueurs absents (domicile)
 * @param {number} p.awayAbsent
 * @param {Array}  p.h2h   dernières confrontations (format API-Football)
 */
export function analyzeMatch({ home, away, avg, homeAbsent = 0, awayAbsent = 0, h2h = [] }) {
  const factors = [];

  // 1. Domicile / extérieur : attaque à domicile vs défense à l'extérieur
  const attH = ratio(home.home.goals.for, home.home.played, avg.home);
  const defA = ratio(away.away.goals.against, away.away.played, avg.home);
  const attA = ratio(away.away.goals.for, away.away.played, avg.away);
  const defH = ratio(home.home.goals.against, home.home.played, avg.away);
  let lh = avg.home * attH * defA;
  let la = avg.away * attA * defH;
  factors.push({
    key: 'domicile',
    label: 'Domicile / extérieur',
    text: `${home.team.name} marque ${per(home.home.goals.for, home.home.played)} but(s)/match à domicile, `
      + `${away.team.name} encaisse ${per(away.away.goals.against, away.away.played)} à l'extérieur.`,
  });

  // 2. Forme récente (5 derniers matchs)
  const fh = formScore(home.form);
  const fa = formScore(away.form);
  const formDelta = fh - fa;
  lh *= 1 + 0.15 * formDelta;
  la *= 1 - 0.15 * formDelta;
  factors.push({
    key: 'forme',
    label: 'Forme',
    text: `${home.team.name} ${home.form?.slice(-5) || '?'} contre ${away.team.name} ${away.form?.slice(-5) || '?'}.`,
    impact: formDelta,
  });

  // 3. Absences (blessures, suspensions) : -3 % de buts attendus par absent, max -15 %
  const penalty = (n) => Math.max(0.85, 1 - 0.03 * n);
  lh *= penalty(homeAbsent);
  la *= penalty(awayAbsent);
  factors.push({
    key: 'absences',
    label: 'Absences',
    text: `${homeAbsent} absent(s) pour ${home.team.name}, ${awayAbsent} pour ${away.team.name}.`,
    impact: (awayAbsent - homeAbsent) / 10,
  });

  // 4. Confrontations directes : léger ajustement (±5 % max)
  if (h2h.length) {
    let hw = 0, aw = 0;
    for (const m of h2h) {
      const homeWasHome = m.teams.home.id === home.team.id;
      const gh = homeWasHome ? m.goals.home : m.goals.away;
      const ga = homeWasHome ? m.goals.away : m.goals.home;
      if (gh == null || ga == null) continue;
      if (gh > ga) hw++; else if (ga > gh) aw++;
    }
    const d = (hw - aw) / h2h.length;
    lh *= 1 + 0.05 * d;
    la *= 1 - 0.05 * d;
    factors.push({
      key: 'h2h',
      label: 'Confrontations directes',
      text: `Sur les ${h2h.length} derniers duels : ${hw} victoire(s) ${home.team.name}, ${aw} ${away.team.name}.`,
      impact: d,
    });
  }

  lh = clamp(lh, 0.2, 4.5);
  la = clamp(la, 0.2, 4.5);
  return { lambdaHome: lh, lambdaAway: la, probs: outcomeProbs(lh, la), factors };
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const per = (g, p) => (p ? (g / p).toFixed(2).replace('.', ',') : '?');
