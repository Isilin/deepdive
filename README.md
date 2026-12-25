# DC DeepDive

L'outil des équipes de netrunners de [Dreadcast](https://dreadcast.net) : préparer une plongée dans la Matrice à plusieurs, puis la suivre en direct.

- Le produit : [PRODUCT.md](PRODUCT.md)
- L'interface : [DESIGN.md](DESIGN.md)
- Le plan et le modèle de données : [docs/brief-deepdive.md](docs/brief-deepdive.md)

**État** : étape 5 sur 6. Fiches de plongeurs, programmes, préparation des plongées (équipe, postes, chargements), équipes types, suivi en direct, clôture, compte rendu et partage par lien fonctionnent ; la mise en production reste à faire.

## Lancer en local

Node 26 et pnpm. Aucune base à installer, aucun secret : l'API locale tourne sur un Postgres en mémoire, vidé à chaque arrêt, avec des comptes de test.

```sh
pnpm install
pnpm dev:api:local   # l'API, port 3001
pnpm dev             # l'interface, http://localhost:5173
```

« Se connecter » ouvre directement une session d'administrateur de test, sans passer par dc-auth. « Comptes de test » change de compte en un clic.

## Vérifier

| Commande            | Rôle                                                        |
| ------------------- | ----------------------------------------------------------- |
| `pnpm check`        | Format, lint et types (`pnpm check:fix` corrige)            |
| `pnpm test`         | Tests unitaires, d'API et de base (Postgres en mémoire)     |
| `pnpm e2e`          | Tests de bout en bout, sur ordinateur et téléphone          |
| `pnpm build`        | L'interface, dans `dist/`                                   |
| `pnpm build:server` | Le serveur de production en un fichier, dans `dist-server/` |

Les tests de bout en bout demandent un navigateur : `pnpm exec playwright install chromium`, ou `PLAYWRIGHT_CHANNEL=msedge` pour prendre celui de la machine.

## Organisation

Même stack et mêmes conventions que DC Simulator : React, TanStack Router et Query, Base UI et CSS Modules, Hono, Drizzle et Postgres, le tout avec Vite+.

```
src/feature/<nom>/   une fonctionnalité : model, services, ui
src/ui/              composants communs
src/routes/          une page par fichier
server/feature/      routes et accès aux données
server/platform/     connexion, configuration, erreurs, santé
server/db/           schéma, migrations, programmes importés, données de test
e2e/                 tests de bout en bout
```

### Base de données

`server/db/schema.ts` décrit les tables. Après un changement, `pnpm db:generate --name <changement>` écrit la migration, à compléter à la main avec les droits (`GRANT`) et les fonctions SQL.

Chaque requête d'un joueur s'exécute sous un rôle limité (`withUser`, `withAnon`), et les règles d'accès sont dans la base (row level security). Une nouvelle table n'est lisible par personne tant que sa migration n'accorde rien.

## Environnements

|             | Preview (Vercel)                                    | Production (Coolify)                 |
| ----------- | --------------------------------------------------- | ------------------------------------ |
| Base        | Une branche Neon par branche Git                    | `forge-pg`                           |
| Migrations  | Base effacée et reconstruite à chaque build         | Appliquées au démarrage du conteneur |
| Connexion   | Client dc-auth `deepdive-dev`, ou un compte de test | Client dc-auth de production         |
| Déploiement | À chaque push                                       | À chaque release (`deploy-prod.yml`) |

| Variable                | Rôle                                                   |
| ----------------------- | ------------------------------------------------------ |
| `DATABASE_URL`          | Connexion Postgres                                     |
| `DATABASE_URL_UNPOOLED` | Preview seulement, fournie par l'intégration Neon      |
| `DC_AUTH_CLIENT_ID`     | Client de l'app dans dc-auth                           |
| `DC_AUTH_CLIENT_SECRET` | Son secret                                             |
| `DC_AUTH_SECRET`        | Chiffre le cookie de connexion, 32 caractères au moins |
| `APP_ORIGIN`            | Production seulement : `https://deepdive.isilinbn.fr`  |

Les comptes de test, leurs fiches, leur plongée d'essai et les 59 programmes importés n'existent que sur les previews et en local. L'import (`server/db/imported-programs/`) se relance sans doublon ; il ne tourne pas en production tant que les auteurs n'ont pas donné leur accord. La reconstruction de la base refuse tout autre hôte que Neon.

### Mise en route de la preview

1. Créer le dépôt GitHub `Isilin/deepdive`, branche par défaut `develop`.
2. Donner à l'application GitHub de Vercel l'accès au dépôt (réglages GitHub, « Applications »), créer le projet Vercel relié au dépôt, puis y ajouter l'intégration Neon pour Preview et Development, avec une branche de base par déploiement.
3. Créer le client dc-auth sur le serveur, dans le conteneur de dc-auth :

   ```sh
   node dist/cli.js client:create deepdive-dev \
     --redirect 'https://deepdive-*-isilin-team.vercel.app/api/auth/callback' \
     --redirect http://localhost:5173/api/auth/callback \
     --post-logout 'https://deepdive-*-isilin-team.vercel.app/' \
     --post-logout http://localhost:5173/
   ```

4. Renseigner les trois variables `DC_AUTH_*` dans l'environnement Preview de Vercel. `DC_AUTH_CLIENT_ID` est l'identifiant aléatoire affiché par la commande, pas le nom `deepdive-dev`.
5. Sur GitHub, renseigner la variable `NEON_PROJECT_ID` et le secret `NEON_API_KEY` : `neon-cleanup.yml` supprime alors les bases des branches effacées.

Les releases restent éteintes tant que la variable GitHub `RELEASES_ENABLED` ne vaut pas `true` (étape 6).
