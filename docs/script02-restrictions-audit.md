# SCRIPT.02 — Audit des restrictions restantes

Base : e946a401143fcd8be9c1af9f2ec635e98c8e43fa. Audit statique partiel, pas une certification navigateur.

| Restriction | Décision |
|---|---|
| WarScript 64 champs / 32 méthodes | Supprimée dans ce lot ; budget source/symboles conservé |
| Restauration 64 fonctions / 128 variables de projet | Troncatures supprimées dans ce lot |
| WarScript 64 Ko / 12 000 symboles | À profiler avant modification |
| WarScript 8 arguments / paramètres, lambda 4, switch 64, littéraux 256 | À auditer avec compilation et runtime |
| JS/TS 1 Mo, état 16 Ko, profondeur 8, 128 propriétés | À auditer de bout en bout avec sandbox |
| Sandbox 1024 commandes par image | À étudier : équité, backpressure, isolation et ordre |
| Worker Tags.SetActive 256 objets | À certifier contre API hôte |
| 40 scènes et 10 000 entités | À auditer sur import, sauvegarde, Play et export |
| Script Studio dossiers 8 niveaux / 240 caractères | Hors lot : coordination PROJECT.01 |
| Instances du même script | Hors lot : SCRIPT.03 |

Ne pas supprimer les protections de récursion, d’exécution, de données cycliques, de propriétés réservées et de sécurité du Worker. Aucune augmentation arbitraire de quota présentée comme certification. Les tests ajoutés couvrent les déclarations et la restauration ; le reste demeure ouvert.
