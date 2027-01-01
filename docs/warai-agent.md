# WarAI — mémoire, perception, décision et Play (WARAI.02 à WARAI.08)

Deuxième brique de WarAI, au-dessus du planificateur
[WARAI.01](warai-cognitive-core.md) qui décide **quand** un agent réfléchit.
Celle-ci décide **quoi retenir** et **quelle action choisir**. Elle ne contient
aucune règle de jeu : les contacts observés, les scores d'utilité et
l'application de l'action restent dans le code du projet. Même code pour
toutes les factions : `factionId` n'est qu'une étiquette de filtrage, jamais
un avantage.

## État actuel

| | |
|---|---|
| Blackboard, perception, décision par utilité (`js/core/warai-agent.js`) | Disponible, testé |
| Branchement sur le planificateur WARAI.01 (`registerWarAIAgent`) | Disponible, testé |
| Appel automatique pendant Play et dans les jeux exportés | Disponible (WARAI.03) |
| Composant dans l'Inspector | Disponible : « WarAI Agent » (WARAI.03) |
| Accès depuis WarScript | Disponible (WARAI.05) |
| Accès depuis WarNode / Blueprint | Disponible (WARAI.06) |
| Formations d'escouade, couloirs de tir | Disponible, testé (WARAI.06) |
| Ligne de vue, tir à vue, couvert (WARAI.04) | Disponible, testé |
| Patrouille, secours d'escouade, dispersion (WARAI.08) | Disponible, testé |
| Reddition, intentions partagées | **Pas encore** |

Depuis WARAI.03, Hardi pose le composant **WarAI Agent** sur une unité dans
l'Inspector et Play l'appelle automatiquement. Le code JavaScript peut
toujours utiliser les briques directement.

## Les trois pièces

### Blackboard — mémoire partagée

Des faits datés, avec durée de vie et confiance. Un fait expiré disparaît :
il ne devient jamais une vérité éternelle.

```js
import {createBlackboard} from '../js/core/warai-agent.js';

const memoire = createBlackboard();
memoire.set('objectif', 'pont', {nowMs: 1000, ttlMs: 30000, confidence: 0.8, source: 'chef'});
memoire.get('objectif', 5000);   // 'pont'
memoire.get('objectif', 31000);  // undefined : expiré
```

### Perception — dernière position connue, oubli progressif

Chaque contact observé est retenu à sa dernière position connue. Sa confiance
décroît linéairement de 1 à 0 sur `memoryMs` (8 s par défaut), puis le contact
est oublié. WarAI ne voit pas à travers les murs : c'est le projet qui décide
ce qui est observé et appelle `observe()`.

```js
import {createPerceptionMemory} from '../js/core/warai-agent.js';

const perception = createPerceptionMemory({memoryMs: 8000});
perception.observe({id: 'hostile-1', kind: 'infantry', factionId: 'hostile',
  position: {x: 30, y: 0, z: 0}}, 0);
perception.list(4000, {excludeFactionId: 'rdc'});
// [{id: 'hostile-1', confidence: 0.5, ageMs: 4000, position: {x: 30, y: 0, z: 0}, …}]
```

### Décision par utilité — sans oscillation

Chaque action reçoit un score entre 0 et 1, calculé par le projet. L'action
en cours est conservée tant qu'une rivale ne la dépasse pas de `switchMargin`
(0,08 par défaut) et au minimum `minHoldMs` : deux scores voisins ne font pas
osciller l'agent à chaque réflexion. Une action désactivée est abandonnée
aussitôt. À égalité, la première action déclarée gagne, jamais un hasard.

```js
import {createUtilityBrain} from '../js/core/warai-agent.js';

const cerveau = createUtilityBrain({
  switchMargin: 0.08,
  minHoldMs: 1000,
  actions: [
    {id: 'patrouiller', score: 0.3},
    {id: 'engager', score: ctx => ctx.contacts.length ? 0.9 : 0},
    {id: 'fuir', score: 0.95, enabled: ctx => ctx.sante < 0.2}
  ]
});
cerveau.decide({contacts: [], sante: 1}, 0); // {id: 'patrouiller', …}
```

## Branchement sur le planificateur

`registerWarAIAgent` inscrit deux agents dans le noyau WARAI.01 : une phase
perception prioritaire (10 Hz par défaut) qui nourrit la mémoire depuis le
rappel `sense` du projet, puis une phase décision (5 Hz) qui choisit l'action,
l'écrit dans le blackboard sous `warai.action` et l'applique via `apply`.
Le planificateur garde la main sur le rythme et le budget de temps.

```js
import {createCognitiveCore} from '../js/core/cognitive-core.js';
import {createUtilityBrain, registerWarAIAgent} from '../js/core/warai-agent.js';

const noyau = createCognitiveCore({budgetMs: 4});
const agent = registerWarAIAgent(noyau, {
  id: 'escouade-alpha',
  factionId: 'rdc',
  sense: () => contactsVisibles(),          // fourni par le projet
  brain: createUtilityBrain({actions: [/* … */]}),
  apply: decision => donnerOrdre(decision.id) // fourni par le projet
});

// À chaque image, avec le temps écoulé en millisecondes.
noyau.tick(16, {});
agent.snapshot(); // contacts, faits, état du cerveau, dernière décision
agent.unregister();
```

## À savoir

- Les temps sont toujours fournis par l'appelant (`nowMs`, `elapsedMs`) :
  le module ne lit aucune horloge, les décisions sont reproductibles en test.
- Limites par défaut : 512 faits par blackboard, 256 contacts par perception.
  Au-delà, une erreur explicite est levée plutôt qu'un oubli silencieux.
- Si l'inscription de la phase décision échoue, la phase perception est
  retirée : aucun agent orphelin ne reste dans le planificateur.

Tests : `tests/warai-agent.test.mjs`.

## WARAI.03 — composant Inspector et Play

Ajoute **WarAI Agent** (catégorie Navigation) sur une unité, avec un
**Nav Mesh Agent** sur le même objet pour le déplacement. Paramètres
Inspector : faction (vide = lue sur `RTSUnitIdentity`), portée de perception,
rythmes perception/décision, mémoire des contacts, distance d'engagement
préférée, distance et seuil de repli, poids Tenir / Engager / Replier, marge
de bascule et durée minimale d'action.

Pendant Play, la frame appelle WarAI après les scripts et avant le gameplay
(NavMesh, physique) : perception des unités actives des factions connues dans
la portée, dernière position connue avec oubli, décision par utilité, puis
destination NavMesh — recalculée seulement à la bascule d'action ou quand la
cible a vraiment bougé. À l'arrêt de Play, mémoires et décisions sont
effacées. La décision courante est lisible sur l'objet (`_waraiAction`,
`_waraiTargetId`) pour les scripts et le HUD.

Tests : `tests/warai-runtime.test.mjs`.

## WARAI.04 — ligne de vue, tir, couvert

- **Ligne de vue** : la perception teste le segment œil → torse contre les
  colliders solides (AABB moteur, `segmentBox3d`/`solidBody3d` réutilisés).
  Un hostile derrière un mur n'est pas perçu ; sa dernière position connue
  vieillit puis est oubliée. Les unités ne bloquent pas la vue par défaut
  (`unitsBlockSight`), le terrain non plus. `requireLineOfSight` peut
  revenir à l'ancien rayon. État lisible : `_waraiLineOfSightClear`.
- **Tir** : hitscan, seulement si la ligne de vue est dégagée **au moment du
  tir** (jamais depuis la mémoire), à `fireRangeM`, toutes les
  `fireIntervalSeconds`, pour `fireDamage` dégâts. Les dégâts vont à
  `RTSUnitHealth` si présent, sinon `health01`, sinon `health/maxHealth` ;
  sans système de santé, l'impact est seulement enregistré
  (`_waraiDamageTaken`, `_waraiLastHitById`). Compteur : `_waraiShotsFired`.
  Aucune animation ni projectile n'est inventé : les scripts/HUD lisent ces
  champs. Pas de tir en repli.
- **Couvert** : sous le feu (santé qui baisse ou impact récent) ou sous
  `coverBelowHealth`, l'action **Couvert** poste l'unité derrière un décor
  tagué `coverTag` (défaut `Cover`, comme `RTSUnitCombat`), au point le plus
  proche invisible depuis l'hostile, tenu `coverHoldSeconds` après le
  dernier impact avant de ressortir. Sans décor tagué à portée, pas de
  couvert inventé : Engager/Replier reprennent la main.
- Tous ces réglages sont dans l'Inspector du composant **WarAI Agent**.
  Même code pour toutes les factions, aucun avantage : à situation égale,
  deux camps tirent à la même cadence et choisissent la même action.

Limites honnêtes : ligne de vue AABB (pas la géométrie exacte des modèles),
pas de dispersion, couvert seulement sur décors tagués, repli seulement si
la santé est exposée. Les checks verts ne certifient pas le gameplay :
recette Play de Hardi sur une unité de chaque camp, un mur et un couvert
tagué.

Tests : `tests/warai-runtime.test.mjs` (LOS mur, tir cadence/deux camps,
dégâts RTSUnitHealth, couvert sous le feu).

## WARAI.05 — escouades, suppression, WarScript

- **Escouade** : `squadId` dans l'Inspector, ou lu sur `RTSUnitIdentity`
  (`squadKey` d'abord, sinon `squadId` non nul ; les valeurs par défaut
  `squadId: 0` / `squadName: "Alpha"` ne créent aucune escouade). Vide =
  solo, comportement WARAI.03/04 inchangé.
- **Rôles** : `squadRole` = `auto` (chef, assaut, soutien, tireur assignés
  par identifiant croissant), `leader`, `assault` (engage de plus près),
  `support` (suppression renforcée, cadence plus rapide, dégâts moindres),
  `marksman` (plus loin, plus fort, plus lent). Si le chef disparaît, le
  membre suivant prend le commandement (succession). Rôle lisible :
  `_waraiRole`, escouade : `_waraiSquadId`.
- **Radio** : `squadShareContacts` partage les hostiles vus par les
  coéquipiers dans `squadRadioRangeM`. Un contact partagé alimente la
  mémoire et l'engagement, **jamais le tir** : on ne tire que sur ce qu'on
  voit soi-même, ligne de vue dégagée.
- **Tir concentré** : la cible d'escouade est l'hostile vu par le plus de
  membres (égalité : le plus proche du chef). Chaque membre qui la voit et
  peut l'atteindre la vise en priorité.
- **Cohésion** : un membre à plus de `squadCohesionM` du chef choisit
  **Regrouper** (`squadWeight`) et revient dans le rayon, sauf si Engager,
  Couvert ou Replier pèsent plus lourd.
- **Suppression** : chaque impact ajoute `suppressionPerHit` (×1,6 pour un
  soutien) à `_waraiSuppression` (0–1), qui décroît de
  `suppressionDecayPerSecond`. Au-dessus de `suppressionThreshold`
  (`_waraiSuppressed`), l'unité tire plus lentement
  (`suppressionFireSlowdown`), engage beaucoup moins volontiers et cherche
  un couvert même en pleine santé. Aucune dispersion inventée.
- **WarScript** : lectures `warai.action`, `warai.role`, `warai.squadId`,
  `warai.suppression`, `warai.suppressed`, `warai.targetId`,
  `warai.shotsFired`, `warai.lineOfSightClear` ; appels `WarAI.GetAction()`,
  `GetRole()`, `GetSquadId()`, `GetTargetId()`, `GetSuppression()`,
  `IsSuppressed()`, `HasLineOfSight()`, `GetShotsFired()`,
  `SetSquad("bravo", "support")`, `SetRole("assault")`, `SetEnabled(false)`,
  `Suppress(0.5f)`, `ClearSuppression()`. Exemple :

```csharp
using UnityEngine;
public class Ordres : MonoBehaviour {
  void Update(){
    if (WarAI.IsSuppressed()) WarAI.SetRole("support");
    if (warai.action == "regroup") Debug.Log("Je rejoins le chef");
  }
}
```

Même code pour toutes les factions, aucun avantage : rôles, radio, tir
concentré et suppression suivent les mêmes règles des deux camps.

Limites honnêtes (à WARAI.05) : pas de formation ni de couloirs de tir
(livrés en WARAI.06), pas de dispersion, la radio partage des positions
(pas des intentions), WarNode pas encore branché (livré en WARAI.06). Recette Play de Hardi : une escouade de 4 par camp,
un membre aveugle qui engage sur contact radio sans tirer, tir concentré,
un traînard qui se regroupe, une unité supprimée qui ralentit et se couvre.

Tests : `tests/warai-runtime.test.mjs` (rôles/succession, radio, tir
concentré, cohésion, suppression, API WarScript compilée et exécutée).

## WARAI.06 — WarNode, formations, couloirs de tir

- **Formation** : `squadFormation` dans l'Inspector du chef (`none`,
  `line`, `column`, `wedge`, `grid`), espacement
  `squadFormationSpacingM`, poids `squadFormationWeight`. Les slots sont
  déterministes (index stable, chef ancré à l'index 0), orientés vers
  l'hostile de tir concentré quand il y en a un, sinon selon la rotation
  du chef. L'action **Formation** est sous Engager/Regrouper/Couvert/
  Replier : l'escouade se forme au calme, le combat casse la formation.
  État lisible : `_waraiFormation`, `_waraiFormationSlot` (mètres).
- **Couloir de tir** : `firingLaneEnabled` + `firingLaneRadiusM`. Avant
  chaque tir, le segment tireur → cible est testé : un allié ou un neutre
  dans le rayon de sécurité retient le tir (`_waraiFiringLaneBlocked`,
  `_waraiFiringLaneBlockerId`), sans changer d'action ; le feu reprend
  dès que le couloir se dégage. Les hostiles ne bloquent jamais.
- **WarNode** : groupe **WarAI** dans le catalogue de nœuds. Instructions
  `waraiSetSquad`, `waraiSetRole`, `waraiSetFormation`, `waraiSetEnabled`,
  `waraiSuppress`, `waraiClearSuppression` (cible = objet portant le
  composant, erreur claire sinon) ; conditions `waraiActionIs`,
  `waraiSuppressed`, `waraiHasTarget`, `waraiLineOfSightClear`,
  `waraiFiringLaneBlocked`. Labels français et champs dans l'éditeur.
- **WarScript** : lectures `warai.formation`, `warai.firingLaneBlocked` ;
  appels `WarAI.GetFormation()`, `WarAI.SetFormation("wedge")`,
  `WarAI.IsFiringLaneBlocked()`.

Même code pour toutes les factions, aucun avantage : formation et
couloir suivent les mêmes règles des deux camps.

Limites honnêtes : pas d'évitement latéral quand le couloir est bloqué
(le tir attend), slots sans pathfinding propre (NavMesh décide du
chemin), formation lue sur le chef seulement. Recette Play de Hardi :
escouade de 4 en coin au calme puis au contact, un allié qui traverse
le couloir de tir, un graphe WarNode qui change la formation.

Tests : `tests/warai-runtime.test.mjs` (offsets, formation au calme et
au combat, couloir allié/neutre/désactivé, nœuds WarNode exécutés).

## Suite prévue

Comportements prêts à l'emploi un par un (secours, patrouille), validés en
Play par Hardi.

## Correctifs reproduits en Play (avant WARAI.05)

- **Portée préférée > portée d'arme** (25 m / 24 m) : l'engagement se
  borne à la portée de tir effective, l'unité ne se gare plus là où elle
  ne peut pas tirer.
- **Santé WarScript vivante** : WarAI lit et écrit les champs de
  l'instance `RTSUnitHealth` en cours, pas la copie publiée
  `runtime.fields` (les dégâts écrits dans la copie étaient perdus à la
  republication, et la santé auteur à 0 faussait lecture et mort). Santé
  à zéro = mort : on ne tire plus sur un cadavre, `health01` mirroir suit.
- **Couvert/repli urgents** : ces actions contournent la marge de bascule
  et la durée minimale ; à 20 % de santé, l'unité quitte Engager tout de
  suite au lieu de rester suicidaire parce que Couvert ne dépassait
  Engager que de 0,02 sous une marge de 0,08.
- **Ordre manuel prioritaire** : une destination NavMesh que WarAI n'a pas
  posée (ordre joueur ou script) n'est jamais écrasée ni annulée par une
  destination de combat ; WarAI reprend le mouvement à l'arrivée ou à
  l'effacement de l'ordre (`_waraiManualOrder`).

## WARAI.07 — audit fonctionnel (simulations Play)

Audit complet par simulations au-delà des tests existants : chaque ligne
« corrigé » a été reproduite avant correctif et a un test de régression
dans `tests/warai-runtime.test.mjs`.

### Ce qui fonctionne (vérifié en simulation)

| Fonction | État |
|---|---|
| Perception portée + ligne de vue AABB, mémoire dernière position, oubli | Fonctionne |
| Décision utilité Tenir/Engager/Couvert/Replier/Regrouper/Formation, anti-oscillation, urgences couvert/repli | Fonctionne |
| Tir hitscan à vue dégagée, cadence, dégâts RTSUnitHealth/health01/health, pas de tir sur un mort, pas de tir en repli | Fonctionne |
| Couvert tagué, tenu après impact, repli santé basse, ordre manuel prioritaire | Fonctionne |
| Escouades : rôles, succession, radio sans tir aveugle, tir concentré, cohésion | Fonctionne |
| Suppression : monte, décroît, ralentit le tir, pousse au couvert | Fonctionne |
| Formations ligne/colonne/coin/grille, couloir de tir allié/neutre | Fonctionne |
| WarScript `WarAI.*` / `warai.*`, WarNode groupe WarAI | Fonctionne |
| Play 2D et 3D, reset à l'arrêt, même code toutes factions | Fonctionne |
| 300 agents denses (Node, simulation) | Tous décident et tirent ; médiane ≈5 ms/frame WarAI seul, p95 ≈11 ms — pas une certification FPS navigateur |

### Défauts trouvés et corrigés

| Défaut reproduit | Correctif |
|---|---|
| Agent sans faction tire sur tout le monde ; faction `neutral` engagée et tirée | Sans faction ou faction `neutral`/`civilian`/`none` : jamais hostile, jamais de tir ; unité sans faction dans le couloir bloque le tir |
| Hostile mort ou retiré engagé jusqu'à expiration mémoire (8 s) | Oubli immédiat dès mort/désactivation/retrait connus |
| Oscillation couvert ↔ engager infinie une fois derrière le décor | Le point de couvert déjà occupé et caché gagne : l'unité reste en couvert |
| Repli perpétuel, destination prolongée et replanifiée à chaque décision | Repli en une jambe ancrée (`retreatDistanceM`), puis réévaluation |
| Agent mort/désactivé garde sa destination WarAI | Destination propre annulée ; un ordre manuel n'est jamais touché |
| Changement de config en Play (`SetFormation`…) : mémoire effacée, destination propre prise pour un ordre manuel | Mémoire, cadence et destination conservées à la ré-inscription |
| Suppression jamais décroissante sur une cible sans composant ; `suppressionEnabled=false` ignoré par le tireur | Décroissance sur toute entité porteuse ; opt-out de la cible respecté |
| Tireur non perçu (mur, hors portée) : aucun couvert malgré les impacts | Direction du dernier impact utilisée pour chercher un couvert |
| Formation posée sur un membre sans effet | Si le chef n'a pas de formation, celle d'un membre pilote l'escouade |
| 300 agents : aucune décision, aucun tir (famine du planificateur), rafales synchronisées | Priorités de phase égales (plus ancien d'abord), étalement déterministe des phases, caches par frame (faction/santé/position/bloqueurs), perception sans prune quadratique |

### Ce qui ne fonctionne pas encore (limites honnêtes)

- Pas d'animation de tir/suppression inventée (la dispersion WARAI.08 est un écart angulaire, pas une animation).
- Pas d'évitement latéral quand le couloir de tir est bloqué : le tir attend.
- Ligne de vue AABB, pas la géométrie exacte ; terrain jamais bloquant.
- Slots de formation et points de couvert/repli sans validation NavMesh propre : le NavMesh décide du chemin, un point inaccessible peut échouer.
- Pas de reddition ni intentions partagées par radio (positions seulement).
- Couvert seulement sur décors tagués ; repli seulement si la santé est exposée.
- Checks verts ≠ gameplay certifié : recette Play de Hardi sur ses scénarios.


## WARAI.08 — patrouille, secours, dispersion

- **Patrouille** : points Inspector `patrolPoints` au format
  `x,y ; x,y` en mètres de scène (entrées invalides ignorées, jamais
  devinées), boucle ou aller-retour (`patrolLoop`), attente à chaque
  point (`patrolWaitSeconds`), rayon d'arrivée (`patrolArriveM`). Poids
  0,45 : au-dessus de Tenir, sous Formation/Regrouper — le combat, le
  couvert et le repli interrompent la patrouille, elle reprend ensuite.
  Lisible : `_waraiPatrolIndex`, `_waraiPatrolPoint` ; WarScript
  `WarAI.SetPatrol("10,0 ; 20,0")` / `GetPatrolIndex()`, WarNode
  `waraiSetPatrol`. Un ordre manuel reste prioritaire.
- **Secours** : le membre d'escouade vivant le plus blessé sous
  `rescueBelowHealth` (0,35) et dans `rescueRangeM` (40 m) attire un
  secouriste ; à `rescueReachM` (2,2 m) il soigne
  `rescueHealPerSecond` (0,06 de santé/s, plafonné à pleine santé, mêmes
  systèmes de santé que les dégâts). Jamais de résurrection : santé zéro
  ou vaincu reste mort. Poids urgent 0,93 (bat Engager), divisé par deux
  sous le feu ou sous suppression (le couvert passe d'abord), repli du
  secouriste toujours prioritaire. Pas de tir pendant le secours.
  Lisible : `_waraiRescueTargetId`, `_waraiRescuing` ; WarScript
  `GetRescueTargetId()` / `IsRescuing()`, condition WarNode
  `waraiRescuing`. Solo : aucun secours.
- **Dispersion** : écart angulaire max `fireSpreadDegrees` (1,2° par
  défaut, 0 = ancien tir parfait), déviation en mètres à la cible
  croissante avec la distance, doublée sous suppression, réduite pour le
  tireur d'élite (×0,45), élargie pour le soutien (×1,3). Déterministe
  par numéro de tir : même tir, même écart, toutes factions, aucun
  hasard — les replays Play sont reproductibles. Touché si la déviation
  reste dans `fireTargetRadiusM` (0,35 m) ; un raté ne fait aucun dégât
  mais supprime à mi-taux. Lisible : `_waraiShotsHit`,
  `_waraiLastShotHit`, WarScript `GetShotsHit()`.
- Preuves : `tests/warai-runtime.test.mjs` 43/43 (patrouille
  boucle/aller-retour/attente/interruption combat, secours
  déplacement+soin+plafond+non-résurrection, dispersion
  déterminisme/distance/ratés à longue portée). Checks verts ≠ gameplay
  certifié : recette Play de Hardi restante.
