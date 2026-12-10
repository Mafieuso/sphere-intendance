# Grimoires — le JCC de Yügen

Jeu de cartes à collectionner du serveur RP GMod. Les joueurs paient leurs boosters en jeu (Yulles) auprès d'un vendeur, qui les crédite sur le site ; le joueur les ouvre ici (7 cartes) et complète sa collection.

## Pages

| Page | Qui | Rôle |
|---|---|---|
| `/` | tous | Accueil, tarifs, chances, derniers grands tirages |
| `/codex` | tous | Toutes les cartes |
| `/ouvrir` | joueur | Ouvrir ses boosters |
| `/collection` | joueur | Sa collection et sa progression |
| `/commande` | joueur | Commander la carte de son personnage |
| `/staff` | vendeur, admin | Créditer des boosters, suivre les commandes, historique |
| `/admin` | admin | Créer et modifier les cartes, images, prix, équipe, statistiques |

Connexion par Steam pour tout le monde. Le tirage des boosters est fait par le serveur.

## Règles

Tout est dans `server/regles.js` : raretés, factions, finitions (Normale, Holographique 9 %, Éclat d'Or 1 %), chances par emplacement du booster. Les 11 premières cartes sont dans `server/cartes-depart.js` (insérées seulement si le catalogue est vide), ensuite tout se gère depuis `/admin`.

Illustrations : voir [`docs/PROMPT-GEMINI.md`](docs/PROMPT-GEMINI.md).

## Variables Render

| Variable | Rôle |
|---|---|
| `MONGODB_URI` | Base MongoDB (collections préfixées `jcc_`) |
| `JWT_SECRET` | Secret des sessions |
| `ADMIN_STEAM_IDS` | SteamID64 des admins principaux, séparés par des virgules |

## En local

```
npm install
npm run dev
```

Puis http://localhost:3200/auth/dev pour se connecter en admin d'essai sans Steam. Les données vont dans `data/dev-db.json`. `npm test` vérifie les règles des boosters.
