import { getDailyPicks } from '../../../lib/engine.js';
import { historyEnabled, saveDailyCombos, settlePending } from '../../../lib/history.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Appelé chaque jour par Vercel Cron (voir vercel.json) :
// 1) valide les combinés passés avec les scores, 2) enregistre ceux du jour.
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Non autorisé' }, { status: 401 });
  }
  if (!historyEnabled()) {
    return Response.json({ ok: false, reason: 'Firebase non configuré' });
  }
  try {
    const settled = await settlePending();
    const data = await getDailyPicks();
    const saved = data.mode === 'live' ? await saveDailyCombos(data) : [];
    return Response.json({ ok: true, settled, saved });
  } catch (err) {
    return Response.json({ ok: false, error: err.message }, { status: 500 });
  }
}
