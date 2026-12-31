# Organisation durable des assets : sources, conversion, catalogue, Web

Séparation définitive entre les **sources 3D de production** et les
**fichiers optimisés pour le navigateur**. Cloudflare Pages rejette tout
fichier de plus de 25 Mio : une seule source trop lourde bloque tout le
déploiement (exemple réel : FBX du monstre d'horreur 71,64 Mio, texture
source 25,44 Mio).

## Les quatre zones

1. **Archive de production** — `assets/free/warlike/source-imports/`
   (FBX, textures sources PNG, inventaire). Jamais déployée sur le Web :
   exclue du répertoire de sortie par `scripts/build-web-output.mjs` et
   de l'export par `scripts/build-runtime-manifest.mjs`. Cloudflare Pages
   ne lit pas `.assetsignore` (c'est un mécanisme Workers) : le répertoire
   de sortie propre est le seul levier d'exclusion. Câblage dans le dépôt :
   le script `build` de `package.json` assemble `dist/` (sans
   `source-imports`, sans FBX, sans `functions/` ni les sources
   tests/natives ; avec `index.html`, `play.html`, `_headers`,
   `examples/`, `js/`, `css/`, `assets/` optimisés) et `wrangler.toml`
   épingle `pages_build_output_dir = "./dist"` pour le projet
   `warlike-engine`. Reste un réglage tableau de bord Pages, impossible à
   déclarer dans le dépôt (Pages rejette les tables `[build]` de
   `wrangler.toml`) : commande de build `npm run build`
   (Settings → Builds & deployments). Tant qu'elle n'est pas réglée,
   Pages sert la racine du dépôt et le déploiement échoue sur les sources
   de plus de 25 Mio. Attention : une fois déployé, `wrangler.toml`
   devient la source de vérité de la configuration Pages ; si le binding
   KV `WARLIKE_SAVES` de `functions/api/project.js` a été configuré dans
   le tableau de bord, le déclarer dans `wrangler.toml`
   (`[[kv_namespaces]]`) avant le déploiement de production. Les noms
   d'origine sont conservés pour garder les liens de textures internes
   au FBX.
2. **Conversion / optimisation** — à partir d'une source archivée :
   conversion en GLB, textures redimensionnées/compressées (cible
   navigateur, pas la résolution source), pivot au sol, orientation,
   échelle, matériaux, squelette et clips vérifiés. Aucune source n'entre
   au catalogue sans cette étape.
3. **Catalogue optimisé** — `assets/free/warlike/<collection>/` :
   uniquement des GLB et textures optimisés, chacun sous 25 Mio, avec
   identifiant stable, prefabs et sockets. C'est la seule zone que
   l'éditeur, les scènes et les prefabs référencent.
4. **Export Web** — `runtime-files.json` régénéré par
   `npm run build:runtime` ne liste que les fichiers du catalogue et du
   moteur ; le déploiement Cloudflare Pages ne sert que ces fichiers.

## Règles

- Un FBX ou une texture source ne va jamais dans le catalogue ni dans
  l'export, même temporairement.
- Tout fichier du catalogue ou du moteur reste sous 25 Mio
  (garde-fou : `tests/web-deployment-sources.test.mjs`).
- Une variante optimisée remplace la source dans le navigateur ; la
  source reste dans l'archive pour les conversions futures.
- Les identifiants, scènes et prefabs existants ne changent pas quand
  une source est archivée ou convertie.
