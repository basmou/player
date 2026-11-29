# Combinés du jour

Site d'aide à la décision pour les paris football. Il ne parie pas : tu choisis la cote voulue
(1,5 · 2 · 3 · 4 · 5) et il construit le combiné **le plus probable** qui atteint cette cote,
avec une analyse IA en un clic. **Aucune analyse ne garantit un gain.**

## Sources de données (légales, par API)

| Donnée | Service | Offre gratuite |
|---|---|---|
| Cotes Betclic, Unibet, Winamax, PMU, NetBet | [The Odds API](https://the-odds-api.com) (région `fr`) | 500 crédits / mois |
| Classement, forme, buts dom./ext., blessures, confrontations | [API-Football](https://www.api-football.com) | 100 requêtes / jour |
| Analyse rédigée (optionnel) | [Claude, Anthropic](https://console.anthropic.com) | payant, environ 1 à 2 centimes par analyse, mise en cache par jour et par cote |

Parions Sport (FDJ) n'est couvert par aucune de ces API. Betclic et Parions Sport n'ont pas d'API publique.

## Lancer en local

```bash
npm install
cp .env.example .env.local   # puis colle tes clés
npm run dev                  # http://localhost:3000
npm test
```

Sans clé, le site tourne en **mode démo** avec des données fictives.

## Déployer sur Vercel

1. Pousse ce dossier sur un dépôt GitHub.
2. Sur vercel.com : *Add New > Project*, importe le dépôt (Next.js est détecté tout seul).
3. Dans *Settings > Environment Variables*, ajoute `ODDS_API_KEY`, `API_FOOTBALL_KEY` et, si tu veux l'analyse IA, `ANTHROPIC_API_KEY`.
   Dans *Settings > General*, le **Root Directory** doit être `combines-foot`.
4. Redéploie. La page se recalcule au plus une fois par heure, et les appels API sont mis en cache 6 h.

## Comment sont choisies les sélections

1. Probabilité **marché** : cotes des bookmakers français, marge retirée.
2. Probabilité **modèle** : loi de Poisson sur les buts attendus (attaque à domicile × défense à l'extérieur),
   ajustée par la forme (5 derniers matchs), les absents et les 5 dernières confrontations directes.
3. Probabilité finale = 65 % marché + 35 % modèle (`lib/config.js`).
4. Pour la cote choisie, le site teste toutes les combinaisons de 2 à 5 sélections (un seul choix par match)
   dont la cote totale tombe entre −8 % et +12 % de la cible, et garde celle qui a la plus forte probabilité (`lib/target.js`).
5. **Analyse IA** : Claude rédige l'explication à partir des mêmes chiffres, sans rien inventer (`lib/ai.js`).
   Sans clé `ANTHROPIC_API_KEY`, une analyse automatique s'affiche à la place.
6. **Espérance** = probabilité × cote − 1. Négative = perte moyenne sur le long terme.

## Fichiers

- `lib/engine.js` : récupère les données et assemble tout
- `lib/model.js` : modèle statistique
- `lib/target.js` : recherche du combiné pour la cote voulue
- `lib/ai.js` : analyse IA
- `lib/combos.js` : probabilités par sélection
- `lib/oddsApi.js`, `lib/apiFootball.js` : appels API
- `lib/demo.js` : données fictives
- `app/App.js` : l'interface ; `app/page.js` charge les données ; `app/api/` : JSON et analyse IA

Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13.
