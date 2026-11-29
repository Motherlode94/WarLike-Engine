# GOSTOMEL — mission tactique en temps réel

Ouvrir : **Fichier ▸ Ouvrir GOSTOMEL (mission tactique)**. La mission s'ouvre dans son propre projet 3D, réutilisé à chaque ouverture (jamais de copie) ; le projet en cours est enregistré et n'est pas modifié.

Mission originale construite avec WarLike Engine. Le genre s'inspire des jeux de tactique temps réel sur les combats de l'aéroport de Hostomel (24 février 2022), dont *Ukrainian Warfare: Gostomel Heroes*. Aucun code, modèle, carte ni texte d'un autre jeu n'est repris, et ce n'est pas une reproduction de ce jeu.

## Déroulé (Play)
1. **L'alerte** (Timeline de 10 s, passable) : fondu d'ouverture, carton de titre, trois hélicoptères de transport se posent près du radar, plan sur la garnison.
2. **La défense** : tu commandes la garnison (2 escouades de fusiliers, une mitrailleuse, le génie, un blindé). La tour de contrôle (A) est à toi, le radar (C) est à l'adversaire, les hangars (B) sont à prendre.
3. **Fin de partie** : le camp qui tient le moins de secteurs A/B/C perd des points (240 au départ). À zéro, à la destruction d'un QG ou après 10 minutes, la partie se décide.

Commandes du mode Compagnie : clic = escouade, Maj = sélection multiple, clic droit = déplacer / attaquer, R = retraite, H = tenir, Espace = pause tactique, flèches / ZQSD = caméra, molette = zoom. Les dépôts M (munitions) et F (carburant), reliés au QG, financent les renforts.

## Ce qui est fait avec le moteur
| Élément | Composants |
|---|---|
| Règles, escouades, secteurs, couvertures | Mode **Compagnie** (`company`, `companyBase`, `companyUnit`, `companyCover`) |
| Introduction | **Playable Director** (signaux, piste caméra, bandes noires, fondu), **Spline Animate** avec accélération pour les hélicoptères, **Look At Constraint** sur les caméras |
| Interface de la mission | **UI Canvas** 1920 × 1080 + **UI RectTransform** + **UI Element** : carton de titre, sous-titres de l'introduction et messages de jeu (Text liés aux variables Blueprint `gostomel_line` et `gostomel_hint`), panneau d'objectifs, bouton « Rappel des ordres » (signal `gostomel:briefing`) |
| Enchaînements | Blueprints sur signal : `setVariable` pour les sous-titres, `enableObject` pour afficher ou masquer le carton de titre et les objectifs |

Les caméras de plan ont leur composant Camera désactivé : elles ne servent que pendant leur clip de Timeline, la vue tactique reste celle du mode Compagnie.

## Améliorations du Canvas UI faites pour la mission
- Un GameObject inactif (case **Actif** décochée, ou désactivé par un Blueprint « Activer / désactiver l'objet ») n'est plus dessiné par le Canvas, ni ses enfants.
- **Canvas Scaler · mettre aussi le texte à l'échelle** (case du composant UI Canvas, décochée par défaut) : la taille des polices suit la résolution de référence, comme les rectangles. Un Canvas enregistré avant cette option garde son rendu.
- Le HUD du mode Compagnie est masqué pendant une cinématique.

## Limites
- L'équilibrage a été vérifié par simulation (sans rien faire, on perd les hangars puis la partie ; en répartissant les escouades entre A et B et en recrutant, on gagne au temps), pas par une partie complète jouée à la main.
- Les hélicoptères sont du décor : ils ne tirent pas et ne débarquent pas d'unités ; les renforts adverses sortent de leur QG.
- Pas de dégâts par module, de moral, de ravitaillement en munitions par unité, de destruction de bâtiments ni d'artillerie : le mode Compagnie ne les propose pas encore.
