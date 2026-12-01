import Anthropic from '@anthropic-ai/sdk';
import { BOOKMAKER_LABELS } from './config.js';

const pct = (p) => `${Math.round(p * 100)} %`;
const num = (x) => x.toFixed(2).replace('.', ',');

// Résumé chiffré envoyé à l'IA (et utilisé tel quel sans clé)
function describe(combo, matches) {
  return combo.legs.map((l, i) => {
    const m = matches.find((x) => x.id === l.matchId);
    const factors = (m?.factors || []).map((f) => `   - ${f.label} : ${f.text}`).join('\n');
    return `${i + 1}. ${l.match} (${l.league}) : ${l.pick} @ ${num(l.odds)} (${l.book ? BOOKMAKER_LABELS[l.book] || l.book : 'cote estimée'})
   Probabilité estimée ${pct(l.prob)} (${l.marketProb == null ? 'déduite des cotes 1N2 et +/-2,5 par une loi de Poisson' : `cotes du marché ${pct(l.marketProb)}, modèle statistique ${l.modelProb == null ? 'indisponible' : pct(l.modelProb)}`})
${factors || '   - Pas de statistiques détaillées pour ce match.'}`;
  }).join('\n');
}

const SYSTEM = `Tu es l'analyste d'un site français d'aide à la décision pour les paris football.
On te donne un combiné déjà calculé par un modèle probabiliste, avec les chiffres de chaque sélection.
Écris en français, en tutoyant, pour quelqu'un qui n'est pas expert.
- Une ligne par sélection (s'il n'y en a qu'une, deux ou trois lignes sur elle) : pourquoi elle tient, et le principal risque. Appuie-toi uniquement sur les chiffres et facteurs fournis, n'invente aucune information (blessure, actualité, composition).
- Puis une phrase de verdict sur le combiné entier, avec sa probabilité.
- Termine par un rappel court qu'aucun pari n'est sûr.
Pas de titre, pas de markdown à part des tirets. 120 mots maximum.`;

const cache = new Map(); // `${date}:${cote}` -> texte (évite de repayer le même appel)

export async function analyseCombo({ date, target, combo, matches }) {
  const facts = describe(combo, matches);
  const header = `Combiné de ${combo.legs.length} sélection(s) : cote totale ${num(combo.odds)}, probabilité estimée ${pct(combo.prob)}, espérance ${Math.round(combo.ev * 100)} %.`;

  if (!process.env.ANTHROPIC_API_KEY) {
    return { source: 'auto', text: fallbackText(combo) };
  }
  const key = `${date}:${target}:${combo.legs.map((l) => l.matchId + l.outcome).join('|')}`;
  if (cache.has(key)) return cache.get(key);

  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: `${header}\n\n${facts}` }],
  });
  if (response.stop_reason === 'refusal') {
    return { source: 'auto', text: fallbackText(combo) };
  }
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  const result = { source: 'ia', text: text || fallbackText(combo) };
  cache.set(key, result);
  return result;
}

// Analyse automatique, sans IA, à partir des mêmes chiffres
export function fallbackText(combo) {
  const lines = combo.legs.map((l) => {
    const agree = l.marketProb == null
      ? 'probabilité déduite des autres marchés'
      : l.modelProb == null
      ? 'seules les cotes sont disponibles'
      : Math.abs(l.modelProb - l.marketProb) < 0.05
        ? 'le modèle et les bookmakers sont d\'accord'
        : l.modelProb > l.marketProb
          ? 'le modèle est plus optimiste que les bookmakers'
          : 'le modèle est plus prudent que les bookmakers';
    return `- ${l.pick} (${l.match}) : ${pct(l.prob)} de chances estimées, ${agree}.`;
  });
  const weakest = [...combo.legs].sort((a, b) => a.prob - b.prob)[0];
  lines.push(`- Le maillon faible est « ${weakest.pick} » (${pct(weakest.prob)}).`);
  lines.push(`- Au total, environ ${pct(combo.prob)} de chances que tout passe. Aucun pari n'est sûr.`);
  return lines.join('\n');
}
