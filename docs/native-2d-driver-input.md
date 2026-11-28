# 2D driver input inheritance

Un véhicule 2D sans composant Input Actions utilise le profil du pilote pour conduire et sortir. Les appuis courts remappés déclenchent aussi les transitions. Un composant Input Actions explicitement présent sur le véhicule garde la priorité. Aucune copie du profil n’est écrite dans les données de la voiture.

Les indications du HUD affichent la première touche du profil réellement utilisé. Les actions configurées ont priorité sur les raccourcis globaux historiques I/J : conduire avec I ne déclenche plus l’inventaire. Les véhicules terrestres sont couverts ; les commandes spécifiques des aéronefs ne sont pas certifiées par ce lot.

Validation : tests Node, Play et Stop, sauvegarde/réouverture, composants inconnus conservés et export Web isolé. Voir le workflow dédié et ses captures.
