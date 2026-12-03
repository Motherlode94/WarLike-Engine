# Blueprint · lot 1 « comme Unreal »

## Nœuds de flux (palette › groupe « Flux · Unreal »)

| Nœud | Sorties d’exécution | Données |
|---|---|---|
| **Sequence** | Then 0 … Then 5, exécutées dans l’ordre (2 à 6, champ « Nombre de sorties ») | — |
| **For Loop** | Loop Body pour chaque entier de First Index à Last Index (inclus), puis Completed | sortie **index** |
| **While Loop** | Loop Body tant que l’entrée **condition** est vraie, puis Completed | entrée condition (booléen) |
| **For Each · objets avec un tag** | Loop Body pour chaque objet actif portant le tag, puis Completed | sorties **element** (objet) et **index** |
| **Do Once** | Completed la première fois seulement, pour cet objet | — |
| **Flip Flop** | A, puis B, puis A… | sortie **isA** |

- **Lire l’index ou l’objet courant** : relie la sortie index ou element à une entrée d’un nœud du corps de la boucle, par exemple la prise **target** d’une action pour viser l’objet courant.
- **Mémoire** : Do Once et Flip Flop gardent leur état dans les variables locales de l’objet. Cet état est sauvegardé avec elles et repart à zéro à chaque Play.

### Différences avec Unreal

- **Budget par image** : une boucle partage le budget des Blueprints (256 actions par image). Une longue boucle continue donc sur les images suivantes au lieu de figer le jeu.
- **Limite de tours** : 10 000 au maximum par boucle. Un While Loop qui ne s’arrête jamais est stoppé avec le message « boucle infinie détectée ».
- **Attendre dans une Sequence** : un « Attendre » placé dans Then 0 retarde aussi Then 1. Dans Unreal, Then 1 partirait tout de suite.
- **Do Once** n’a pas encore d’entrée Reset.
- **Gate** n’existe pas encore.

## Nœuds de données (bouton « ＋ Donnée », champ Opération)

- **Comparaisons** : `<`, `<=`, `>`, `>=`, `==`, `!=`.
- **Logique** : ET, OU, OU exclusif, NON.
- **Mathématiques** :
  - Min, Max, Clamp, Lerp ;
  - Abs, Opposé, Modulo, Puissance, Racine carrée ;
  - Sin et Cos (en degrés), Floor, Round ;
  - Random Float in Range, Random Integer in Range.
- **Choisir (Select)** : prend la valeur ifTrue ou ifFalse selon l’entrée booléenne pick.
- **Texte** : Assembler (Append), Convertir en texte (nombres, vecteurs, nom d’un objet).
- **Objets et vecteurs** : Distance entre deux objets, Longueur du vecteur.

Une entrée non câblée prend une valeur par défaut utilisable dès la création du nœud : Clamp entre 0 et 1, alpha de Lerp à 0,5.

## WarScript ↔ Blueprint

- **WarScript · Modifier un champ** : écrit un champ `public` d’un script de l’objet ciblé.
  - Champs du nœud : Script (nom de la classe), Champ, Type de la valeur, Valeur.
- **WarScript · Appeler une méthode** : appelle une méthode du script.
  - L’argument est facultatif.
  - Le résultat peut être rangé dans une variable locale.
- **Lire un champ WarScript** (nœud de données) : relie l’objet qui porte le script, puis choisis le type de donnée correspondant au champ (int et float → nombre).
- **Types qui passent** : nombres, booléens, textes et vecteurs. Un champ qui contient un objet n’est pas lisible depuis un Blueprint.
- **Erreurs** : un script absent, un champ privé ou un mauvais type affichent une erreur sur le nœud (traces du débogage). Le jeu continue.

## Compatibilité

- **Graphes existants** : ils se compilent exactement comme avant. Les nouveaux nœuds sont des types d’instruction de plus.
- **Version antérieure du moteur** : elle ne connaît pas ces types. Le validateur y signale « Instruction inconnue » au lieu d’effacer les nœuds.

## Vérification

- `tests/blueprint-unreal-lot1.test.mjs`
- `scripts/test-blueprint-unreal-browser.mjs` : graphe construit à la souris (dépôt de câble, palette, câble de données), Play, Stop et jeu exporté.
