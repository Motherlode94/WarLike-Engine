# TMP.05 (partie moteur de texte) — preuves

Modules seuls, non branchés sur le rendu du moteur. Reproduire : voir [../tmp02/README.md](../tmp02/README.md) — c'est le même script, `scripts/test-tmp02-font-asset-browser.mjs`.

Chromium 158.0.8127.107 sans écran, vraies polices : **PASS, 15 vérifications** (les 12 de TMP.02 et les trois ci-dessous). Détail : [report.json](report.json).

| Vérification | Mesure |
|---|---|
| Liens | 2 liens, 3 zones (une par ligne pour le lien coupé en fin de ligne) ; chaque zone répond à son lien ; rien hors des zones |
| Dégradé | vertical : rouge 189,0,66 en haut, bleu 63,0,192 en bas d'une lettre ; horizontal : constant sur la hauteur |
| Image en ligne | dessinée dans sa boîte de 36×36 à 40 px ; la lettre suivante avance de 40 |

Unitaires : `node --test tests/text-pro-rich-extras.test.mjs` 7/7 ; suite complète 2689/2689.

![Planche TMP.05](panels.jpg)

Les cadres jaunes de la planche « liens » sont les zones cliquables calculées par la mise en page.
