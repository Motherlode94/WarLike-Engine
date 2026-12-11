# FP.01a — Future Position Solver (navigation)

API JS de lecture seule : `planFuturePositions(entities,members,center,mode,{shape,spacing,forward,maxAttempts})` dans `js/core/nav-mesh-agent.js`. Réutilise les créneaux de formation et le calcul de chemin existants sans appeler SetDestination, Warp ou modifier les objets. Modes 2d (dont les projets isométriques utilisant le plan 2D) et 3d ; coordonnées planes en pixels scène (64 px/m), élévation et distance en mètres. Orientation headingDegrees mesurée depuis +y du plan (équivalent +Z en 3D), avec forward explicite facultatif. Espacement minimum : deux fois le plus grand rayon + 16 px. Affectation gloutonne déterministe dans l'ordre des membres, au plus 128 membres et 8 essais de créneau chacun. Doublons dédupliqués, objets hors scène ou agents inactifs dans excluded.

Chaque résultat contient identifiant, origine, destination, indice du créneau, chemin, distance, élévation si connue, statut et motifs de refus (occupied, surface, unreachable). Le calcul vérifie séparément le point d'arrivée avec les rectangles de navigation gonflés du rayon complet ; le chemin utilise le moteur existant et ses profils terrain/eau. L'élévation est inconnue (null) dans les scènes sans surface de navigation échantillonnable. La pente est contrôlée lorsqu'une pente locale peut être échantillonnée. Les chemins utilisent les limites actuelles du moteur et ne certifient pas un volume balayé exact, ni la géométrie des colliders tournés. Les obstacles dynamiques sont ceux de l'instant présent, y compris les autres membres. Un plan n'est pas une réservation ou une garantie de déplacement futur ; recalculer avant engagement.

Périmètre FP.01a : agents de navigation actifs uniquement. Aucun changement de SetGroupDestination, du gameplay, des formats de sauvegarde, du renderer, des scripts existants ou des workflows. API WarScript/Blueprint, autres objets, représentation visuelle et pose fantôme dans les lots suivants. Quatre tests ajoutés (lecture seule, déterminisme, obstacle, limites et plan 2D), non exécutés à la livraison. Typecheck, tests terrain/eau spécifiques et navigateur Play/export restent à valider.

## FP.05: a single solver

`planFuturePositions` keeps its signature, its input checks (TypeError / RangeError) and its result shape, but it no longer has its own computation: it calls `planGroupDestination`, the single solver of the Future Position & Ghost Preview System (`docs/ghost-preview.md`). The checks of a place (`checkGroupPlace`) are now shared by the plan, the confirmation of a preview and this API: arrival point with the full radius, medium and slope, real elevation, a path that really ends on the place, and the reasons.

Two behaviours differ from the first FP.01a delivery:
- The members of the group no longer block one another, since they leave together. Other moving bodies still block an arrival point (`occupied`).
- With `planFuturePositions`, a zero `forward` stays explicit (facing +y), as before. With `planGroupDestination`, a zero forward means "from the group".

The confirmation of a preview (`applyGroupPlan`) checks each place again. It never moves a place, and a place that has become invalid gives no new order and keeps the previous one.
