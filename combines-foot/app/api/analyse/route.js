import { getDailyPicks } from '../../../lib/engine.js';
import { allLegs } from '../../../lib/combos.js';
import { findCombo, TARGETS } from '../../../lib/target.js';
import { analyseCombo } from '../../../lib/ai.js';

// GET /api/analyse?cote=3 : analyse IA du combiné proposé pour cette cote.
// Le combiné est recalculé côté serveur (le navigateur n'envoie que la cote).
export async function GET(request) {
  const cote = Number(new URL(request.url).searchParams.get('cote'));
  if (!TARGETS.includes(cote)) {
    return Response.json({ error: 'Cote non prise en charge' }, { status: 400 });
  }
  try {
    const data = await getDailyPicks();
    const combo = findCombo(allLegs(data.matches), cote);
    if (!combo) return Response.json({ error: 'Aucun combiné disponible' }, { status: 404 });
    const result = await analyseCombo({ date: data.date, target: cote, combo, matches: data.matches });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
