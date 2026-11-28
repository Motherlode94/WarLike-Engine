# 3D driver input inheritance

Un véhicule 3D sans Input Actions conserve le profil du pilote après l’entrée : accélération, frein à main et sortie restent remappés. Les profils propres au véhicule gardent la priorité. L’entrée maintenue ne provoque pas une sortie immédiate. Les clips et la sécurité de sortie existants restent appliqués.

Les indications du HUD affichent la première touche du profil réellement utilisé. Les actions configurées ont priorité sur les raccourcis globaux historiques I/J : conduire avec I ne déclenche plus l’inventaire. Les véhicules terrestres sont couverts ; les commandes spécifiques des aéronefs ne sont pas certifiées par ce lot.

Validation : tests Node, Play et Stop, sauvegarde/réouverture, composants inconnus conservés et export Web isolé. Voir le workflow dédié et ses captures.
