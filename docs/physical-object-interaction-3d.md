# WarLike Engine — Objet saisissable 3D : retiré

Le composant **Objet saisissable 3D** (`grab3d`, touches G et T) a été retiré le 2 décembre 2026 avec les autres comportements préfabriqués : Unity n'a pas de composant de ce genre, la saisie s'écrit dans un script.

Les objets d'un ancien projet qui l'ont encore le gardent dans leurs données : l'Inspector l'affiche comme « Composant supprimé · Objet saisissable 3D », Play fonctionne sans lui et un bouton explicite permet d'en retirer les données (avec Undo). Rien n'est effacé automatiquement.

Pour écrire une saisie : un Rigidbody et un Collider sur l'objet, un script qui le déplace devant la caméra (`transform.position`) tant qu'une touche est tenue, puis lui rend sa vitesse. Les composants de physique 3D d'Unity sont décrits dans [unity-physics-3d.md](unity-physics-3d.md).
