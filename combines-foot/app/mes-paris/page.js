import { PageHead } from '../ui.js';
import Bets from './Bets.js';

export const metadata = { title: 'Mes paris · Tribune' };

export default function MesParis() {
  return (
    <>
      <PageHead title="Mes paris" sub="Ton suivi personnel : enregistré dans ce navigateur uniquement" />
      <Bets />
    </>
  );
}
