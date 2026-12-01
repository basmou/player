import { getDailyPicks } from '../../lib/engine.js';
import { allLegs } from '../../lib/combos.js';
import { PageHead } from '../ui.js';
import SharedCoupon from './SharedCoupon.js';

export const metadata = { title: 'Coupon partagé · Tribune' };

export default async function CouponPage({ searchParams }) {
  const { c = '' } = await searchParams;
  const keys = String(c).split(',').filter(Boolean).slice(0, 12);
  const data = await getDailyPicks();
  const legs = allLegs(data.matches);
  const found = keys.map((k) => legs.find((l) => `${l.matchId}:${l.outcome}` === k)).filter(Boolean);
  return (
    <>
      <PageHead title="Coupon partagé" sub="Un ami t'a envoyé ce combiné" />
      <SharedCoupon legs={found} missing={keys.length - found.length} />
    </>
  );
}
