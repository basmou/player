import { getDailyPicks } from '../../../lib/engine.js';

export const revalidate = 3600;

// GET /api/combines : les combinés du jour au format JSON
export async function GET() {
  try {
    const data = await getDailyPicks();
    return Response.json(data);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
