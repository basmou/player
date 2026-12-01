import { getDailyPicks } from '../../lib/engine.js';
import { allLegs } from '../../lib/combos.js';
import { Notes, PageHead, slimMatch } from '../ui.js';
import MatchList from './MatchList.js';

export const revalidate = 1800;
export const metadata = { title: 'Matchs · Tribune' };

export default async function Matchs() {
  const data = await getDailyPicks();
  return (
    <>
      <PageHead title="Matchs" sub={`${data.matches.length} matchs analysés · clique sur une cote pour l'ajouter au coupon`} />
      <Notes warnings={data.warnings} mode={data.mode} />
      <MatchList matches={data.matches.map(slimMatch)} legs={allLegs(data.matches)} today={data.date} />
    </>
  );
}
