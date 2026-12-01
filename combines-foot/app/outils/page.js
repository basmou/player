import { PageHead } from '../ui.js';
import Tools from './Tools.js';

export const metadata = { title: 'Outils · Tribune' };

export default function Outils() {
  return (
    <>
      <PageHead title="Outils" sub="Calculer un combiné, un système, une probabilité ou la marge d'un bookmaker" />
      <Tools />
    </>
  );
}
