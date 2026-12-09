# CERT.05 — Sélection et manipulation

## Correctifs

1. **Annulation des gestes.** Un drag direct 2D ou 3D interrompu par `pointercancel`, perte de capture, Échap ou perte de focus pouvait conserver des coordonnées modifiées ; certains chemins enregistraient même une entrée d'historique. Les transformations des objets sélectionnés et de leurs descendants sont désormais capturées au début du geste, puis restaurées lors d'une annulation. Aucun Undo n'est ajouté. Un Échap pendant le geste l'annule et garde la sélection ; un Échap ultérieur garde le comportement habituel de désélection.
2. **Rectangle 2D.** Gauche vers droite signifie « entièrement contenu » ; droite vers gauche signifie « traversant ». Le flag transmis par les événements souris était inversé, bien que les requêtes géométriques distinguent déjà les deux cas.
3. **Sélection avec modificateur en 3D.** Ctrl/Cmd/Shift modifiaient la sélection puis armaient encore un drag. En retirant un objet et en bougeant légèrement la souris, on pouvait déplacer les autres objets restés sélectionnés. Un tel clic termine maintenant la sélection sans amorcer de déplacement, comme en 2D.

La capture `editor-transform-snapshot.js` ne copie que les champs Transform, y compris les matrices affines et le décalage isométrique. Elle ne réécrit pas les scripts, métadonnées ou autres composants. Elle conserve les références des objets : une annulation ne ressuscite pas un objet supprimé et ne modifie pas un autre projet qui réutilise ses IDs. Un changement de tableau d'entités empêche également de restaurer la sélection d'un ancien geste sur un nouveau projet.

Le traitement d'annulation 3D est installé dans `viewport-3d-editor-camera.js`, en phase de capture avant le handler partagé de fin de pointeur. Le lecteur exporté ne charge pas ces handlers Editor. Aucun format de sauvegarde ni gameplay n'est ajouté.

Les gestes spécialisés qui disposent déjà d'un rollback de fin de geste conservent ce chemin. Le raccord de `input.js` avec la PR #642 (head `52e56c337667d3dcf3bf56f26392c2182e772497`) a été vérifié par fusion à trois voies sans conflit et contrôle de syntaxe du résultat. Cela ne remplace pas le scénario navigateur de l'éditeur de sockets de cette PR.

## Parcours navigateur

`scripts/test-selection-manipulation-browser.mjs` utilise de vrais déplacements de souris pour les interactions de scène et de vrais raccourcis clavier pour Hierarchy et l'historique. Les signaux d'interruption `pointercancel`, `lostpointercapture` et `blur` sont envoyés explicitement dans le navigateur ; Échap est pressé au clavier.

| Périmètre | Contrôles |
|---|---|
| 2D et 3D | Annulation d'un drag parent/enfant par quatre signaux ; Transform et sélection restaurés ; aucun historique supplémentaire |
| 2D | Annulation Rotate, Scale et Rect, avec propagation aux enfants |
| Rectangle 2D | Objet entièrement inclus, objet seulement intersecté et objet `editorHidden` placé à l'intérieur du rectangle |
| Rectangle 3D | Sélection des centres projetés visibles et exclusion des objets `editorHidden` ; comportement existant conservé |
| Rectangles 2D/3D | Annulation restaurant la sélection qui précédait le geste |
| Focus Inspector 3D | Échap annule le drag même si un champ texte était précédemment focalisé |
| Clic et Ctrl | Remplacement, ajout et retrait ; déplacement du pointeur pendant Ctrl-clic sans mutation de la scène |
| Déplacement parent/enfant | Descendants déplacés une fois, objets non sélectionnés inchangés, une entrée Undo puis Redo |
| Hierarchy | Plage Shift et ajout/retrait Ctrl |
| Duplication / suppression | Parent et enfant sélectionnés ne sont dupliqués qu'une fois ; nouveaux IDs, référence parent/enfant valide, composants personnalisés conservés ; suppression du sous-arbre et Undo |
| Persistance | Play/Stop, sauvegarde, actualisation, réouverture et définition d'export préservant les objets manipulés |

Les clés et données non numériques sont comparées strictement. Les nombres et matrices admettent l'arrondi `1e-7 × max(1, abs(valeur))`. Aucune identité binaire des calculs flottants n'est annoncée.

`tests/editor-transform-snapshot.test.mjs` vérifie les sous-arbres, les champs initialement absents, les matrices copiées, les modifications de métadonnées hors Transform, les objets étrangers au geste, l'idempotence de restauration, les références remplacées ou supprimées et une hiérarchie cyclique malformée. Les tests de sélection, hiérarchie, transformations et historique existants complètent la couverture.

`scripts/test-authoring-integrity-browser.mjs` vérifie aussi les anciens et nouveaux projets en 2D et en 3D, avec sauvegarde, previews, Play/Stop, réouverture et conservation des données destinées à l'export.

## Reproduction

Résultats locaux du 7 décembre 2026, base `09bcf644714ec3718990f6a8feeeab6cbb7938c0` avec ce lot :

| Vérification | Résultat |
|---|---|
| Régressions ciblées | 31 tests réussis, aucun échec |
| TypeScript et construction du lecteur | Réussis ; 239 modules sans import Editor |
| Parcours sélection/manipulation 2D/3D | PASS, 24 contrôles, aucune erreur de page collectée |
| Compatibilité anciens/nouveaux projets 2D/3D | Quatre cas réussis |
| Régression Gizmos du lot 04 | PASS, 23 contrôles et lecteur Web réellement lancé |

Le déplacement conservé après `pointercancel` a été reproduit dans le scénario avant correction. Les résultats locaux ne sont pas un statut CI ni une certification de toutes les sauvegardes utilisateur.

```sh
npm install --no-package-lock
npx playwright install chromium
npm run build:runtime
npm run typecheck
node --test tests/editor-transform-snapshot.test.mjs tests/mouse-selection.test.mjs tests/entity-selection.test.mjs tests/hierarchy-selection.test.mjs tests/transform-selection-roots.test.mjs tests/history-empty-selection.test.mjs tests/local-transform-editor.test.mjs tests/ci-generated-files.test.mjs
node scripts/test-selection-manipulation-browser.mjs
node scripts/test-authoring-integrity-browser.mjs
node scripts/test-gizmos-transform-browser.mjs
```

Chromium externe : `WARLIKE_CHROMIUM` pour le premier scénario, `WARLIKE_CHROMIUM_EXECUTABLE` pour le second. Le workflow `selection-manipulation-browser.yml` publie rapports et captures de `.validation-tools/selection-manipulation/` et `.validation-tools/authoring-integrity/`, y compris en cas d'échec.

## Limites avant clôture

- Les scènes de manipulation utilisent des objets simples et des primitives. Le picking triangle par triangle des GLB, les trous de géométrie, les cas d'occlusion et toutes les formes de sprites gardent leurs propres tests.
- Le rectangle 3D sélectionne encore les centres projetés : ce lot ne lui ajoute pas de convention contenu/traversant sur tout le volume visible.
- Ctrl est testé dans le navigateur ; Cmd partage le même chemin mais n'est pas testé sur macOS.
- Les interruptions sont déclenchées explicitement. Les comportements des périphériques tactiles, stylets et du système d'exploitation doivent être vérifiés séparément.
- Le scénario 05 compare la **définition d'export**. Il ne télécharge pas ni ne rejoue une nouvelle archive Web ; le parcours d'archive du lot 04 reste distinct. La parité générale Editor/Play/Export appartient au lot 06.
- La compatibilité couvre les fixtures anciennes prises en charge, sans garantie sur toutes les sauvegardes utilisateur. Aucun format durable n'est modifié.

Le lot 05 reste en cours et aucune priorité structurelle globale n'est cochée automatiquement.
