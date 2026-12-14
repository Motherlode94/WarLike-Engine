# GODOT.01 — Obtenir le runtime Godot WebAssembly (sans contourner la sécurité)

Statut : **non bloqué pour l'obtention du runtime**. Reste à faire : héberger les fichiers et prototyper la Game View (voir « Suite »).

## 1. Restriction réseau, identifiée précisément

L'agent sort par un proxy à liste d'autorisation de session. Les connexions vers certains hôtes sont refusées par le proxy (réponse 403, `connect_rejected`), avant d'atteindre le site :

| Hôte | Résultat |
|---|---|
| `downloads.godotengine.org`, `godotengine.org` | refusé (403) |
| `ghcr.io`, `registry-1.docker.io`, `hub.docker.com` | refusé (403) |
| `storage.googleapis.com` | refusé (403) |
| `codeload.github.com` (archives de dépôt) | refusé (403) |
| API GitHub `releases` | refusé (403) |
| **`github.com/godotengine/godot-builds/releases/download/<tag>/<fichier>`** | **autorisé** (redirection vers `release-assets.githubusercontent.com` incluse) |

Aucun contournement n'a été tenté : TLS non désactivé, `HTTPS_PROXY` conservé, pas de nouvelle sonde après le premier état des lieux.

## 2. Méthode officielle retenue

Le dépôt officiel `godotengine/godot-builds` publie, pour chaque version, les modèles d'export et les sommes de contrôle. Les téléchargements de pièces jointes de release passent par le proxy.

1. Télécharger `Godot_v4.8-stable_export_templates.tpz` (1 351 038 273 octets) et `SHA512-SUMS.txt` depuis `.../godot-builds/releases/download/4.8-stable/`.
2. Vérifier : SHA-512 du `.tpz` = valeur de `SHA512-SUMS.txt` (`1a9f1180…`). **Vérifié : identique.**
3. Le `.tpz` est un zip. Extraire seulement `templates/web_nothreads_release.zip` (et `web_release.zip` si besoin des threads), ainsi que `templates/version.txt` (`4.8.stable`).
4. Dézipper le modèle web : `godot.js` (~282 Ko), `godot.wasm` (~32 Mo), `godot.html`, worklets audio, service worker.

Alternative sans le gros fichier : l'éditeur web officiel (zip d'environ 38 Mo pour 4.8) est une autre pièce de la même release, mais le modèle d'export est ce qu'il faut pour un runtime embarqué.

## 3. Choix technique

- Préférer **`web_nothreads_release`** : pas de `SharedArrayBuffer`, donc **pas d'en-têtes COOP/COEP** à imposer à l'hôte ni à l'éditeur.
- Le build avec threads exige `Cross-Origin-Opener-Policy: same-origin` et `Cross-Origin-Embedder-Policy: require-corp`, ce qui casse l'intégration de ressources tierces dans l'éditeur.
- Le `.wasm` (32 Mo) ne doit **pas** être committé dans le dépôt : l'héberger comme asset de release ou depuis le stockage prévu à cet effet (décision du propriétaire ; aucune action Cloudflare/R2 faite ici).

## 4. Conformité

- WL-GODOT-001 : Godot reste le backend cible des vues Scene et Game ; ce document n'ajoute aucun moteur de rendu.
- WL-COMPAT-001 : aucune donnée de projet ni de sauvegarde touchée.
- Aucun secret ni jeton utilisé ; aucun binaire committé.

## 5. Suite proposée (non démarrée, en attente d'autorisation)

1. Décider où héberger `godot.wasm` / `godot.js` (hors dépôt).
2. Prototype minimal : charger le runtime nothreads dans un `<iframe>`/canvas de la Game View derrière un drapeau, sans toucher au backend historique.
3. Mesurer : temps de chargement, mémoire, temps de frame sur la scène CENDRE-01 (160 m), puis 1 024 m.
