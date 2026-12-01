import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outcomeProbs, formScore } from './model.js';
import { sameTeam } from './match.js';
import { parisDayWindow } from './dates.js';
import { buildCombos } from './combos.js';
import { demoMatches } from './demo.js';
import { summarizeOdds } from './oddsApi.js';

test('probabilités Poisson cohérentes', () => {
  const p = outcomeProbs(1.8, 0.9);
  assert.ok(Math.abs(p.home + p.draw + p.away - 1) < 1e-9);
  assert.ok(p.home > p.away);
});
test('forme', () => assert.equal(formScore('WWWDL'), 10 / 15));
test('noms d’équipes', () => {
  assert.ok(sameTeam('Paris Saint Germain', 'Paris Saint-Germain'));
  assert.ok(sameTeam('Olympique Marseille', 'Marseille'));
  assert.ok(sameTeam('Manchester City', 'Man City'));
  assert.ok(!sameTeam('Manchester City', 'Manchester United'));
  assert.ok(sameTeam('Bayern Munich', 'Bayern München'));
});
test('fenêtre Paris en hiver', () => {
  assert.deepEqual(parisDayWindow('2026-11-29'), { from: '2026-11-28T23:00:00Z', to: '2026-11-29T22:59:59Z' });
});
test('combinés démo', () => {
  const { combos } = buildCombos(demoMatches('2026-11-29'));
  assert.ok(combos.length >= 2);
  for (const c of combos) assert.equal(new Set(c.legs.map((l) => l.matchId)).size, c.legs.length);
});
test('cotes sans marge', () => {
  const s = summarizeOdds({ home_team: 'A', away_team: 'B', bookmakers: [
    { key: 'betclic_fr', markets: [{ key: 'h2h', outcomes: [{ name: 'A', price: 1.8 }, { name: 'B', price: 4.5 }, { name: 'Draw', price: 3.6 }] }] },
    { key: 'winamax_fr', markets: [{ key: 'h2h', outcomes: [{ name: 'A', price: 1.85 }, { name: 'B', price: 4.3 }, { name: 'Draw', price: 3.5 }] }] },
  ] });
  assert.equal(s.h2h.home.bestOdds, 1.85);
  assert.equal(s.h2h.home.bestBook, 'winamax_fr');
  const sum = s.h2h.home.fairProb + s.h2h.draw.fairProb + s.h2h.away.fairProb;
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.equal(s.totals, null);
});

import { findCombo } from './target.js';
import { allLegs } from './combos.js';
test('combiné à cote cible', () => {
  const legs = allLegs(demoMatches('2026-11-29', new Date('2026-11-29T08:00:00Z')));
  for (const t of [1.5, 2, 3, 4, 5]) {
    const c = findCombo(legs, t);
    assert.ok(c, `cote ${t}`);
    assert.equal(new Set(c.legs.map((l) => l.matchId)).size, c.legs.length);
    if (c.exact) assert.ok(c.odds >= t * 0.92 && c.odds <= t * 1.12);
  }
});

import { legWon, legsForMatch } from './combos.js';
test('validation des sélections', () => {
  assert.equal(legWon('1X', 1, 1), true);
  assert.equal(legWon('X2', 2, 1), false);
  assert.equal(legWon('12', 0, 0), false);
  assert.equal(legWon('over', 2, 1), true);
  assert.equal(legWon('under', 2, 1), false);
});
test('double chance estimée prudente', () => {
  const m = demoMatches('2026-11-29', new Date('2026-11-29T08:00:00Z'))[0];
  const legs = legsForMatch(m);
  const dc = legs.find((l) => l.outcome === '1X');
  const synthetic = 1 / (1 / m.market.h2h.home.bestOdds + 1 / m.market.h2h.draw.bestOdds);
  assert.ok(dc.estimated && dc.odds < synthetic && dc.odds > 1);
  assert.ok(Math.abs(dc.prob - (legs.find((l) => l.outcome === 'home').prob + legs.find((l) => l.outcome === 'draw').prob)) < 1e-9);
});

import { fitLambdas, scoreMatrix } from './markets.js';
import { findCombos } from './target.js';
test('ajustement des buts attendus', () => {
  const xg = fitLambdas({ home: 0.55, draw: 0.25, away: 0.2, over: 0.52 });
  assert.ok(xg.home > xg.away && xg.home + xg.away > 2.2 && xg.home + xg.away < 3.4);
  const m = scoreMatrix(1.5, 1.1);
  assert.ok(Math.abs(m.flat().reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
test('marchés dérivés et alternatives', () => {
  const matches = demoMatches('2026-11-29', new Date('2026-11-29T08:00:00Z'));
  const legs = allLegs(matches);
  assert.ok(legs.some((l) => l.outcome === 'bttsYes' && l.estimated));
  assert.ok(legs.every((l) => ['A', 'B', 'C', 'D'].includes(l.grade)));
  assert.equal(legWon('bttsYes', 1, 1), true);
  assert.equal(legWon('under35', 2, 2), false);
  for (const t of [2, 3, 5]) {
    const list = findCombos(legs, t, { maxLegs: 4 });
    assert.ok(list.length >= 2, `alternatives cote ${t}`);
    for (const c of list) assert.ok(c.legs.length <= 4);
  }
});

import { parseIntent } from './intent.js';
import { simulate } from './sim.js';
test('barre de commande', () => {
  const i = parseIntent('Cote 3 premier league sans nul ce soir', ['Premier League', 'Ligue 1']);
  assert.equal(i.target, 3);
  assert.deepEqual(i.leagues, ['Premier League']);
  assert.ok(i.noDraw && i.todayOnly);
  assert.equal(parseIntent('2 matchs sûrs').maxLegs, 2);
  assert.equal(parseIntent('x4,5 que des buts').target, 4.5);
});
test('simulateur', () => {
  const s = simulate({ prob: 0.5, odds: 2, bets: 40, runs: 400 });
  assert.equal(s.bands.length, 41);
  assert.ok(s.positive > 0.2 && s.positive < 0.8);
  assert.ok(s.bands[40].p10 <= s.bands[40].p90);
});
