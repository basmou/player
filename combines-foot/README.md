# Combinés du jour

Site d'aide à la décision pour les paris football. Il ne parie pas à ta place.
**Aucune analyse ne garantit un gain.**

## Fonctionnalités

- **Combiné à la cote voulue** (1,5 · 2 · 3 · 4 · 5) : le site teste toutes les combinaisons de 2 à 5 matchs
  et garde la plus probable (`lib/target.js`).
- **Types de paris** : 1N2, plus/moins de 2,5 buts, double chance (cote estimée à partir du 1N2, marquée « ≈ »).
- **Analyse IA** du combiné en un clic (Claude, `lib/ai.js`), ou analyse automatique sans clé.
- **Les sélections les plus probables** du jour.
- **Fiche match** : toutes les sélections classées, comparateur de cotes par bookmaker, statistiques.
- **Historique** : chaque jour à 10 h, les combinés sont enregistrés dans Firebase puis validés avec les scores ;
  taux de réussite et bilan par cote.
- 12 championnats ; si le jour est creux, les matchs des 2 jours suivants sont ajoutés.

## Variables d'environnement (Vercel > Settings > Environment Variables)

| Variable | Obligatoire | Rôle |
|---|---|---|
| `ODDS_API_KEY` | oui | cotes, the-odds-api.com |
| `API_FOOTBALL_KEY` | non | forme, classement, blessures. L'offre gratuite ne couvre pas la saison en cours : le site le détecte et utilise alors le consensus des bookmakers |
| `ANTHROPIC_API_KEY` | non | analyse rédigée par l'IA, environ 1 à 2 centimes par analyse |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | non | historique |
| `CRON_SECRET` | avec Firebase | protège la tâche quotidienne |
| `ODDS_REFRESH_HOURS` | non | 24 par défaut |
| `ODDS_LEAGUES` | non | restreindre les championnats |

**Root Directory** du projet Vercel : `combines-foot`.

## Quota The Odds API (offre gratuite : 500 crédits par mois)

- La liste des matchs est gratuite ; les cotes coûtent 2 crédits par championnat qui joue, une fois par jour.
- Les scores pour l'historique coûtent 2 crédits par championnat concerné, une fois par jour.
- Compte environ 15 à 25 crédits par jour. Si le quota s'épuise, restreins `ODDS_LEAGUES`
  ou prends l'offre payante et baisse `ODDS_REFRESH_HOURS`.

## Lancer en local

```bash
npm install
cp .env.example .env.local   # puis colle tes clés
npm run dev                  # http://localhost:3000
npm test
```

Sans clé, le site tourne en **mode démo** avec des données fictives.

## Méthode

1. Probabilité **marché** : cotes des bookmakers français, marge retirée (consensus).
2. Probabilité **modèle** (si statistiques disponibles) : loi de Poisson sur les buts attendus,
   ajustée par la forme, les absents et les confrontations directes.
3. Probabilité finale = 65 % marché + 35 % modèle.
4. **Espérance** = probabilité × cote − 1. Négative = perte moyenne sur le long terme.

Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13.
