# DC DeepDive

L'outil des équipes de netrunners de [Dreadcast](https://dreadcast.net) : préparer une plongée dans la Matrice à plusieurs, puis la suivre en direct.

- Le produit : [PRODUCT.md](PRODUCT.md)
- L'interface : [DESIGN.md](DESIGN.md)
- Le plan et le modèle de données : [docs/brief-deepdive.md](docs/brief-deepdive.md)

**État** : en ligne sur <https://deepdive.isilinbn.fr>. Fiches de plongeurs et leurs profils, programmes, préparation des plongées (équipe, postes, chargements), équipes et invitations, suivi en direct, observateurs, clôture, compte rendu et partage par lien fonctionnent.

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

Les comptes de test, leurs fiches et leur plongée d'essai n'existent que sur les previews et en local. Les 59 programmes importés (`server/db/imported-programs/`) y sont reversés à chaque reconstruction, sans doublon. En production, ils ont été versés une fois, le 2026-12-25 : ils s'y modifient dans l'app, et changer ce dossier n'y change rien. La reconstruction de la base refuse tout autre hôte que Neon.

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
5. Sur GitHub, renseigner la variable `NEON_PROJECT_ID` et le secret `NEON_API_KEY` : `neon-cleanup.yml` supprime alors les bases des branches effacées. Renseigner aussi les variables `VERCEL_PROJECT_ID` et `VERCEL_TEAM_ID` et le secret `VERCEL_TOKEN` : `preview-cleanup.yml` supprime alors les aperçus de ces branches, et ne garde que le dernier de chaque branche vivante.

### Mise en route de la production

L'application tourne sur forge, dans le projet Coolify `deepdive` : image `ghcr.io/isilin/deepdive:latest`, port 3000, contrôle de santé sur `/api/health`, 256 Mo. L'image est construite par GitHub Actions, jamais sur forge ; le paquet est public, pour que forge le récupère sans jeton.

1. **Base**, dans `forge-pg`. Les rôles `anon` et `authenticated` y existent déjà, partagés avec les autres apps. Le rôle de l'app n'est pas superuser : un superuser ignore les règles d'accès.

   ```sql
   CREATE ROLE deepdive_app LOGIN PASSWORD '...';
   GRANT anon, authenticated TO deepdive_app;
   CREATE DATABASE deepdive OWNER deepdive_app
     LOCALE_PROVIDER icu ICU_LOCALE 'en-US' LOCALE 'en_US.utf8'
     TEMPLATE template0;
   REVOKE CONNECT ON DATABASE deepdive FROM PUBLIC;
   ```

   Ajouter ensuite `deepdive` à la liste des bases sauvegardées chaque nuit par Coolify.

2. **Client dc-auth**, dans le conteneur de dc-auth :

   ```sh
   node dist/cli.js client:create deepdive \
     --redirect https://deepdive.isilinbn.fr/api/auth/callback \
     --post-logout https://deepdive.isilinbn.fr/ \
     --backchannel https://deepdive.isilinbn.fr/api/auth/backchannel-logout
   ```

3. **Variables** de l'application Coolify : `DATABASE_URL`, `APP_ORIGIN` et les trois `DC_AUTH_*`.
4. **Secrets GitHub** : `COOLIFY_URL`, `COOLIFY_TOKEN` (droit « deploy » seulement) et `COOLIFY_APP_UUID`.

### Déployer

- **Une version** : quand la variable GitHub `RELEASES_ENABLED` vaut `true`, fusionner la PR de release sur `develop` pose le tag, avance `main` et déploie.
- **À la main, ou pour revenir en arrière** : Actions > Deploy prod, avec un tag ou une branche. Les migrations ne vont qu'en avant : elles doivent rester compatibles avec la version précédente.

### Donner le rôle administrateur

dc-auth ne le transmet pas. Après une première connexion du joueur, dans `psql -U postgres -d deepdive` :

```sql
UPDATE player SET role = 'admin' WHERE dreadcast_id = '<id>';
```
