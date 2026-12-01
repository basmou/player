import { PageHead, Panel } from '../ui.js';

export const metadata = { title: 'Méthode · Tribune' };

export default function Methode() {
  return (
    <>
      <PageHead title="Méthode" sub="Comment les probabilités et les combinés sont calculés" />
      <div className="grid2">
        <Panel title="1. Les cotes du marché">
          <p>Chaque jour, on récupère les cotes des bookmakers français (Betclic, Winamax, Unibet, PMU, NetBet). On retire leur marge pour obtenir la probabilité « juste » de chaque issue. Le consensus de plusieurs bookmakers est la meilleure estimation publique qui existe.</p>
        </Panel>
        <Panel title="2. Le modèle statistique">
          <p>Quand les statistiques sont disponibles : buts marqués et encaissés à domicile et à l'extérieur, forme sur 5 matchs, absences, confrontations directes. Le modèle (loi de Poisson) compte pour 35 % de la probabilité finale, le marché pour 65 %.</p>
        </Panel>
        <Panel title="3. Les autres marchés (≈)">
          <p>On cherche le nombre de buts attendus qui reproduit les cotes 1N2 et +/-2,5, puis on en déduit les autres marchés : double chance, +1,5, -3,5, les deux équipes marquent, scores exacts. Leurs cotes sont estimées (marge type de 7 %) et marquées ≈ : vérifie-les au tabac.</p>
        </Panel>
        <Panel title="4. Les combinés">
          <p>Pour la cote demandée, l'algorithme teste les combinaisons de sélections (une seule par match) et garde la plus probable. Les cotes estimées et les sélections où les sources se contredisent sont légèrement pénalisées. Trois options sont proposées pour varier.</p>
        </Panel>
      </div>
      <Panel title="Lire les indicateurs">
        <table className="tbl">
          <tbody>
            <tr><td className="strong">Probabilité</td><td>Chance estimée que la sélection passe. Pour un combiné, c'est le produit des probabilités.</td></tr>
            <tr><td className="strong">Fiabilité A à D</td><td>La probabilité, corrigée par l'accord entre bookmakers, l'accord modèle / marché et le type de cote. A = très solide, D = risqué.</td></tr>
            <tr><td className="strong">Cote juste</td><td>1 / probabilité. Une cote au-dessus est « value » ; en dessous, le bookmaker garde l'avantage.</td></tr>
            <tr><td className="strong">Espérance</td><td>Gain moyen par euro misé si on rejouait le pari un grand nombre de fois. Négative la plupart du temps : c'est la marge du bookmaker.</td></tr>
          </tbody>
        </table>
      </Panel>
      <Panel title="Jouer responsable" className="resp">
        <ul className="facts">
          <li><b>Aucune analyse ne garantit un gain.</b> Un combiné à 40 % perd 6 fois sur 10.</li>
          <li>Fixe une limite mensuelle dans « Mes paris » et respecte-la. Ne cherche jamais à « se refaire ».</li>
          <li>Besoin d'en parler : Joueurs Info Service, 09 74 75 13 13 (appel non surtaxé, 7 j/7).</li>
        </ul>
      </Panel>
    </>
  );
}
