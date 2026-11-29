# Projets et prefabs dans IndexedDB (29 novembre 2026)

## Pourquoi

`localStorage` est limité à environ 5 Mo par site. Un projet et sa copie de secours (`.backup.v1`) pouvaient dépasser ce plafond : la sauvegarde échouait alors. IndexedDB n'a pas ce petit plafond.

## Fonctionnement (`js/core/durable-storage.js`)

`durableStorage` offre la même interface synchrone que `localStorage` (`getItem`, `setItem`, `removeItem`). Clés gérées :

- `warlike.hub.projects.v1`, `warlike.hub.project.*` (y compris `.backup.v1`) ;
- `warlike.prefabs.library.v1` et ses copies `.before-v3`, `.before-v4`.

Les autres clés (`warlike.save.v1:*`, préférences d'interface) restent dans `localStorage`, inchangées.

- **Lecture** : au démarrage, la base `warlike-engine-storage` est chargée en mémoire avant la première lecture des projets.
- **Écriture** : `localStorage` d'abord quand la valeur y tient (miroir), puis IndexedDB. Quand `localStorage` est plein, la valeur vit dans IndexedDB seul et la clé est marquée ; l'ancienne copie de `localStorage` n'est ni relue ni effacée.
- **Plusieurs onglets** : chaque écriture est annoncée aux autres onglets.

## Migration (schéma 1)

Au premier démarrage, une seule fois :

1. chaque clé gérée présente dans `localStorage` est copiée telle quelle dans le magasin `backup-v1` (jamais remplacée ensuite) ;
2. elle est copiée dans le magasin `kv` ;
3. un marqueur `{schema:1, migratedAt, keys}` est écrit.

`localStorage` n'est ni supprimé ni réécrit : une version plus ancienne de l'éditeur relit ses projets comme avant. Relancer la migration ne change rien.

## Cas particuliers

- Écriture directe dans `localStorage` par une ancienne version ou un autre code : elle est adoptée, pas écrasée.
- `localStorage` vidé mais IndexedDB intact : les projets reviennent d'IndexedDB.
- IndexedDB indisponible (navigation privée de certains navigateurs, base bloquée plus de 4 s) : fonctionnement sur `localStorage` seul, comme avant.

Diagnostic dans la console : `(await import('/js/core/durable-storage.js')).durableStorageStatus()`.

## Limites

- Une clé passée en « IndexedDB seul » n'est plus lisible par une ancienne version de l'éditeur, qui voit la dernière copie restée dans `localStorage`.
- En mode « IndexedDB seul », l'écriture est asynchrone : fermer l'onglet dans la fraction de seconde qui suit une sauvegarde peut la perdre.
- Le navigateur peut toujours vider les données d'un site sous pression disque ; la persistance (`navigator.storage.persist`) n'est pas demandée.
- Les sauvegardes de partie (`warlike.save.v1:*`) ne sont pas concernées.
- Vérifié : tests Node (`tests/durable-storage.test.mjs`) et Chrome, projets 2D et 3D : migration de données anciennes, sauvegarde avec `localStorage` plein, redémarrage. Non vérifié : Firefox, Safari, Edge, deux onglets réels en parallèle, synchronisation cloud (`private-workspace.js`).
