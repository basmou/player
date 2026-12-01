import { getDailyPicks } from '../../../lib/engine.js';
import { allLegs } from '../../../lib/combos.js';
import { analyseCombo } from '../../../lib/ai.js';

// POST /api/analyse { legs: [{ matchId, outcome }] } : analyse écrite d'un combiné.
// Les chiffres sont recalculés côté serveur : le navigateur n'envoie que les sélections.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Requête invalide' }, { status: 400 });
  }
  const wanted = Array.isArray(body?.legs) ? body.legs.slice(0, 10) : [];
  if (!wanted.length) return Response.json({ error: 'Aucune sélection' }, { status: 400 });
  try {
    const data = await getDailyPicks();
    const legs = allLegs(data.matches);
    const chosen = wanted
      .map((w) => legs.find((l) => l.matchId === String(w.matchId) && l.outcome === String(w.outcome)))
      .filter(Boolean);
    if (!chosen.length) return Response.json({ error: 'Ces matchs ne sont plus disponibles' }, { status: 404 });
    const odds = chosen.reduce((s, l) => s * l.odds, 1);
    const prob = chosen.reduce((s, l) => s * l.prob, 1);
    const combo = { legs: chosen, odds, prob, ev: prob * odds - 1 };
    const result = await analyseCombo({ date: data.date, target: odds, combo, matches: data.matches });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
