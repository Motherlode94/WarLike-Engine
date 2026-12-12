# PLUG.02 — Package Manager

Suite de PLUG.01 (#757) : les packs communautaires se gèrent comme dans le Package Manager d'Unity.

- **Fenêtre :** Window › Package Manager ouvre le gestionnaire de packs comme une fenêtre du docking (`packages`), déplaçable, ancrable et flottante. Il n'y a pas de second gestionnaire de fenêtres.
- **Activation :** un pack peut être désactivé sans être désinstallé. Ses composants disparaissent d'Add Component, et les données des objets sont conservées.
- **Dépendances :** un pack déclare ses dépendances avec une plage de versions (`satisfiesCommunityRange`). L'installation refuse une dépendance absente, et la désinstallation refuse un pack dont un autre dépend.

Preuves :
- `tests/package-manager.test.mjs`.
- `scripts/test-package-manager-browser.mjs` (Chromium) : `report.json`, `package-manager-docked.png` et `pack-disabled.png`.
