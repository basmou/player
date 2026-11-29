# Combinés du jour

Site d'aide à la décision pour les paris football. Il ne parie pas : il affiche chaque jour
3 combinés (Prudent, Équilibré, Value) et l'analyse de chaque match. **Aucune analyse ne garantit un gain.**

## Sources de données (légales, par API)

| Donnée | Service | Offre gratuite |
|---|---|---|
| Cotes Betclic, Unibet, Winamax, PMU, NetBet | [The Odds API](https://the-odds-api.com) (région `fr`) | 500 crédits / mois |
| Classement, forme, buts dom./ext., blessures, confrontations | [API-Football](https://www.api-football.com) | 100 requêtes / jour |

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
3. Dans *Settings > Environment Variables*, ajoute `ODDS_API_KEY` et `API_FOOTBALL_KEY`.
4. Redéploie. La page se recalcule au plus une fois par heure, et les appels API sont mis en cache 6 h.

## Comment sont choisies les sélections

1. Probabilité **marché** : cotes des bookmakers français, marge retirée.
2. Probabilité **modèle** : loi de Poisson sur les buts attendus (attaque à domicile × défense à l'extérieur),
   ajustée par la forme (5 derniers matchs), les absents et les 5 dernières confrontations directes.
3. Probabilité finale = 65 % marché + 35 % modèle (`lib/config.js`).
4. Sélections retenues : cote entre 1,20 et 2,60, probabilité ≥ 50 %, un seul choix par match.
5. **Espérance** = probabilité × cote − 1. Négative = perte moyenne sur le long terme.

## Fichiers

- `lib/engine.js` : récupère les données et assemble tout
- `lib/model.js` : modèle statistique
- `lib/combos.js` : construction des combinés
- `lib/oddsApi.js`, `lib/apiFootball.js` : appels API
- `lib/demo.js` : données fictives
- `app/page.js` : l'interface ; `app/api/combines/route.js` : la même chose en JSON

Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13.
