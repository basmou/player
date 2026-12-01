// Barre de commande : transforme une phrase en filtres pour le générateur.
// Exemples : « cote 3 premier league sans nul », « 2 matchs sûrs ce soir »,
// « x4 que des buts liga », « combiné à 5 sans cote estimée ».

const LEAGUES = [
  ['Ligue 1', /ligue ?1\b|\bl1\b/],
  ['Ligue 2', /ligue ?2\b|\bl2\b/],
  ['Premier League', /premier ?league|\bpl\b|\bepl\b|angleterre|anglais/],
  ['LaLiga', /la ?liga|\bliga\b|espagne|espagnol/],
  ['Serie A', /serie ?a\b|italie|italien/],
  ['Bundesliga', /bundes|allemagne|allemand/],
  ['Ligue des champions', /champions|\bldc\b|\bucl\b|\bc1\b/],
  ['Ligue Europa', /europa ?league|ligue europa|\bc3\b/],
  ['Conference League', /conference|\bc4\b/],
  ['Championship', /championship/],
  ['Eredivisie', /eredivisie|pays-bas|hollande/],
  ['Liga Portugal', /portugal|liga portugal/],
];

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function parseIntent(text, available = []) {
  const t = ` ${norm(text)} `;
  const out = { leagues: [], markets: null, noDraw: false, chips: [] };

  const odds = t.match(/(?:\bcote\s*(?:de\s*|a\s*)?|@\s*|\bx\s*|\ba\s+)(\d+(?:[.,]\d+)?)(?![\d.,]|\s*(?:matchs?|selections?|paris)\b)/) || t.match(/\b(\d+(?:[.,]\d+)?)\s*(?:de cote)\b/);
  if (odds) {
    const v = Number(odds[1].replace(',', '.'));
    if (v >= 1.2 && v <= 20) { out.target = v; out.chips.push(`Cote ${String(v).replace('.', ',')}`); }
  }
  const legs = t.match(/\b([1-5])\s*(?:matchs?|selections?|paris|jambes?)\b/);
  if (legs) { out.maxLegs = Number(legs[1]); out.exactLegs = true; out.chips.push(`${legs[1]} sélection(s)`); }

  for (const [name, re] of LEAGUES) {
    if (re.test(t) && (!available.length || available.includes(name))) { out.leagues.push(name); out.chips.push(name); }
  }
  if (/aujourd|ce soir|today|du jour/.test(t)) { out.todayOnly = true; out.chips.push("Aujourd'hui"); }
  if (/sans (?:le )?nul|pas de nul|sans match nul/.test(t)) { out.noDraw = true; out.chips.push('Sans nul'); }
  if (/que des buts|buts? seulement|over|\bbuts\b/.test(t) && !/sans buts?/.test(t)) { out.markets = ['Buts', 'Les deux équipes marquent', 'Buts par équipe']; out.chips.push('Marchés buts'); }
  if (/victoires?|vainqueur|1n2|resultat/.test(t)) { out.markets = ['Résultat', 'Double chance']; out.chips.push('Résultats'); }
  if (/sans (?:cote )?estim|vraies cotes|cotes reelles/.test(t)) { out.allowEst = false; out.chips.push('Cotes réelles uniquement'); }
  if (/\bsure?s?\b(?!\s+(?:la|le|les|l|un|une|des|ce|cette)\b)|\bsafe\b|securi|prudent|tranquille/.test(t)) { out.safe = true; if (!out.target) out.target = 1.6; out.chips.push('Prudent'); }
  if (/fou|gros|max|enorme|audacieux/.test(t) && !out.target) { out.target = 8; out.chips.push('Grosse cote'); }
  return out;
}

// Applique l'intention aux sélections disponibles
export function applyIntent(legs, intent, { today, dayOf }) {
  return legs.filter((l) =>
    (!intent.leagues?.length || intent.leagues.includes(l.league))
    && (!intent.markets || intent.markets.includes(l.market))
    && (!intent.noDraw || !['draw', '1X', 'X2'].includes(l.outcome))
    && (intent.allowEst !== false || !l.estimated)
    && (!intent.todayOnly || dayOf(l.kickoff) === today)
    && (!intent.safe || l.prob >= 0.6));
}
