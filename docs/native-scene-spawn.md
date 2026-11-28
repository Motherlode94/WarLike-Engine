# Entrées de scène

Ajouter un **Point d’apparition** à un objet vide dans Component, puis placer ses coordonnées, sa hauteur et son orientation dans Transform. Dans l’action Blueprint **Changer de scène**, indiquer l’ID de scène et l’ID du point d’apparition. ID 0 conserve l’entrée historique ou les coordonnées optionnelles.

Le même composant fonctionne en 2D et 3D et s’exporte sans modèle externe. Les anciens marqueurs 2D `spawn-pad` et `checkpoint` restent reconnus. Le marqueur doit exister dans la destination et être actif ; sinon la transition échoue explicitement et la scène actuelle reste intacte. La santé, l’inventaire et le groupe sont transférés seulement si « Conserver le groupe » est activé. La hauteur de destination est conservée et les vitesses du joueur sont réinitialisées lors d’une entrée imposée.

Validation : transition déclenchée depuis un vrai bouton Canvas dans Play 2D/3D et les archives Web isolées, position/altitude et progression du joueur vérifiées ; Stop, sauvegarde/réouverture et composants inconnus conservés. Tests de refus des marqueurs absents, désactivés et détruits. La localisation d’un marqueur n’est pas une recherche automatique de zone libre : placer ses pieds au-dessus d’un support et hors d’un mur.
