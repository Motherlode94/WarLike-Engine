# GODOT.01 — prototype de runtime Godot WebAssembly (isolé)

Rien ici n'est importé par l'éditeur ni par le lecteur. Le backend historique reste en place (WL-GODOT-001 : remplacement seulement après certification).

## Contenu

| Chemin | Rôle | État |
|---|---|---|
| `project/` | Projet Godot 4.8 (GL Compatibility) : `bridge.gd` expose le pont JS ↔ Godot (spawn/remove 2D et 3D, Transform, import GLB à l'exécution, souris avec picking, pause/reprise/arrêt, mémoire, stats). | **Écrit, non exécuté** (voir limites) |
| `web/runtime-host.js`, `web/index.html` | Hôte JS : charge `godot.js` + `godot.wasm` + le pack, envoie des commandes JSON, reçoit les messages, mesure les temps. | **Écrit, non exécuté** de bout en bout |
| `scripts/measure-load.mjs` | Mesure le téléchargement/compilation du runtime dans Chromium sans pack. | **Exécuté** |
| `scripts/prepare-r2.mjs` | Génère manifeste, CORS et commandes d'envoi pour le bucket `warlike-engine-runtime`. **Simulation uniquement** : aucun contact avec Cloudflare. | Voir ci-dessous |

## Mesures réelles (Chromium headless, localhost, sans GPU, build `web_nothreads_release` 4.8-stable)

- `godot.wasm` : 32 012 715 octets (non compressé).
- Compilation/instanciation (`engine.init`) : 874 ms à froid, 245–273 ms ensuite (cache de code du navigateur).
- Tas JS après init : 35,6 Mo.
- `godot.js` : 13–19 ms.

Ce ne sont **pas** des temps de chargement réseau (localhost) ni des temps de rendu (aucun projet exécuté).

## Limites réelles

1. **Aucun `.pck` n'a pu être produit.** L'export demande le binaire éditeur Godot 4.8 (`Godot_v4.8-stable_linux.x86_64.zip`, même release officielle, SHA-512 publié). Son téléchargement et son exécution sur la machine de l'agent ont été bloqués par la politique de sécurité de la session ; je ne l'ai pas contournée. Tant que le pack n'existe pas, la scène 2D/3D, l'import GLB, les transforms, la souris et la communication bidirectionnelle sont **non vérifiés**. Le test « démarrage sans pack » renvoie `started` : cela ne prouve rien sur le rendu.
2. Libération mémoire : un module WebAssembly ne rend pas son tas au navigateur tant que la page/iframe qui le porte n'est pas détruite. `stop()` demande l'arrêt propre au moteur ; la libération réelle passera par un iframe jetable. À mesurer une fois le pack disponible.
3. Le build sans threads évite COOP/COEP mais perd les threads (audio worklet, chargement parallèle).
4. R2 : rien n'a été créé ni envoyé (WL-PR-006). `prepare-r2.mjs` produit seulement les fichiers à relire ; l'origine CORS est un marqueur à remplir. Le `.wasm` (32 Mo) ne doit pas être committé ; servir avec `Content-Encoding` brotli/gzip réduirait le transfert (non mesuré).

## Pour finir le prototype

1. Autoriser l'agent à télécharger l'éditeur officiel 4.8, vérifier son SHA-512, puis `godot --headless --path project --export-pack "Web" warlike.pck` (préréglage `Web` nothreads à ajouter).
2. Ou fournir `warlike.pck` exporté de votre côté.
3. Lancer `web/index.html` derrière un serveur statique avec le runtime dans `web/runtime/`, dérouler les boutons, puis mesurer temps de chargement, fps, mémoire avant/après `stop()`.
