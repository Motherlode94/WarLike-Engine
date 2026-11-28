# Gamepad focus and neutral recovery

Perdre le focus ou masquer le document libère les entrées de manette et impose le retour au neutre avant la reprise, y compris pour un bouton appuyé pendant que la boucle de rendu est suspendue. Un document visible mais sans focus ne pilote pas le jeu. Les tests navigateur utilisent une manette et les signaux de focus/visibilité simulés, avec la boucle de jeu et la physique réelles ; aucun périphérique physique n’est certifié par ces essais.

Validation : tests Node, Play et Stop, sauvegarde/réouverture, composants inconnus conservés et export Web isolé. Voir le workflow dédié et ses captures.
