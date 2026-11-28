# Trois méthodes pour construire le même combat

| Méthode | Configuration | Déclenchement |
| --- | --- | --- |
| Composant préconfiguré | Inspector → Combat → type Mêlée, Arme à feu ou Magie | Commandes configurées ou actions Input Actions |
| Composant Blueprint | Événements, conditions et actions Combat dans la liste ou WarNode | Logique du graphe |
| Composant de script | WarScript, JavaScript ou TypeScript attaché au GameObject | Code du script |

Ce sont des méthodes d’authoring distinctes, partageant le même exécuteur d’attaques. Un script ou Blueprint n’a pas besoin du composant Combat préconfiguré. Les anciens déclenchements automatiques ne s’ajoutent pas aux attaques du nouvel exécuteur. Une IA peut conserver sa perception/navigation et laisser le script ou Blueprint gérer l’attaque.

## API de script Web

En WarScript, appeler `Combat.Melee()`, `Combat.Fire()`, `Combat.Cast("bolt")` ou `Combat.Cast("nova")`, puis `Combat.Reload()` pour recharger. JavaScript et TypeScript utilisent les mêmes méthodes dans `ctx.Combat`.

- `Combat.Set("firearm", "damage", 25)` configure un réglage de la méthode choisie. Modes : `melee`, `firearm`, `magic`. Dégâts, portée, délais, ressources et paramètres des sorts sont modifiables ; les valeurs sont validées.
- `Combat.AimAt(20)` vise l’objet 20 ; `Combat.AimAt(0)` reprend l’orientation. Une cible configurée qui disparaît ne redirige pas automatiquement le tir vers un autre ennemi.
- `Combat.Melee(25, 110)` et `Combat.Fire(25, 900)` peuvent remplacer dégâts et portée pour cet appel. `Combat.Cast("bolt", 36, 640)` fait de même pour un sort.
- `Combat.Get("ammo")`, `reserve`, `mana`, `cooldown`, `reloadRemaining`, `lastDamage`, `lastHitId` et `accepted` lisent l’état. `accepted` vaut 0 ou 1 ; une commande acceptée peut encore manquer à l’impact.

Les commandes sont sans valeur de retour. JavaScript/TypeScript s’exécute dans le Worker isolé : les commandes sont appliquées dans l’ordre sur le moteur, et les lectures du Worker reflètent le dernier état reçu. Lire le résultat à l’image suivante. WarScript partage le contrat d’exécution et les mêmes règles de dégâts.

## Exemples exécutés

Les exemples de code à lire et adapter manuellement `examples/combat/Combat.wls`, `Combat.js` et `Combat.ts` implémentent le même comportement : F mêlée, V arme à feu, B trait magique, R recharge. Modifier les champs `targetId` et `damage`, attacher le script, puis Play. Le TypeScript a son contrat `api.d.ts` et doit être compilé dans Script Studio après modification. Ces exemples couvrent le runtime Web ; ils ne prétendent pas fournir une nouvelle API au bridge C# natif.

Validation : tests d’équivalence dégâts/ressources avec les profils des composants et les actions Blueprint ; exemple TypeScript vérifié par le compilateur ; commandes contrôlées par le sandbox. En navigateur réel, trois acteurs WarScript/JavaScript/TypeScript produisent les mêmes impacts successifs, sans composant Combat préconfiguré, en Play et dans les exports Web isolés 2D/3D. Stop, sauvegarde et réouverture conservent les données d’origine et composants inconnus.

Les ressources sont sauvegardées dans `combatState`. Les attaques en préparation et les projectiles en vol ne sont pas repris après un rechargement de scène. Les profils et les ressources sont locaux à la simulation autoritaire ; la réplication de cette nouvelle API en coopération n’est pas certifiée par ce lot.
