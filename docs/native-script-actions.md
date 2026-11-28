# Native script action edges

Les scripts WarScript, JavaScript et TypeScript disposent de Input.GetAction, Input.GetActionDown et Input.GetActionUp. Chaque image partage un instantané des entrées ; maintenir une touche ne répète pas GetActionDown. Les actions natives et customActions utilisent les mêmes liaisons. Ces ajouts concernent le runtime Web ; le pont C# natif n’a pas été étendu ni certifié.

Validation : tests Node ciblés, Play 2D/3D, Stop sans modification des données éditées, sauvegarde, réouverture et export Web isolé. Voir le workflow dédié et ses captures.
