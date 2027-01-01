// WarAI Agent component data (WARAI.03 à WARAI.06): defaults,
// Inspector labels and field options. Light module on purpose:
// component-definitions and war-script-runtime import this without pulling
// the Play runtime (NavMesh, cognitive core) into the editor catalog.

/** Squad roles (WARAI.05). 'auto' is assigned deterministically in Play. */
export const warAISquadRoles = Object.freeze(['auto', 'leader', 'assault', 'support', 'marksman']);

/** Squad formations (WARAI.06). 'none' keeps the WARAI.05 behaviour. */
export const warAIFormations = Object.freeze(['none', 'line', 'column', 'wedge', 'grid']);

export const defaultWarAIAgent = () => ({
  enabled: true,
  factionId: '',
  perceptionRangeM: 60,
  perceptionHz: 10,
  decisionHz: 5,
  memorySeconds: 8,
  preferredRangeM: 25,
  retreatDistanceM: 20,
  retreatBelowHealth: 0.25,
  holdWeight: 0.3,
  engageWeight: 0.9,
  retreatWeight: 0.95,
  switchMargin: 0.08,
  minHoldMs: 1000,
  requireLineOfSight: true,
  eyeHeightM: 1.5,
  aimHeightM: 1.4,
  unitsBlockSight: false,
  fireEnabled: true,
  fireRangeM: 24,
  fireIntervalSeconds: 0.9,
  fireDamage: 8,
  coverEnabled: true,
  coverTag: 'Cover',
  coverSearchRangeM: 12,
  coverStandOffM: 1.4,
  coverBelowHealth: 0.6,
  coverHoldSeconds: 4,
  coverWeight: 0.92,
  squadId: '',
  squadRole: 'auto',
  squadShareContacts: true,
  squadRadioRangeM: 80,
  squadCohesionM: 18,
  squadWeight: 0.85,
  suppressionEnabled: true,
  suppressionPerHit: 0.34,
  suppressionDecayPerSecond: 0.18,
  suppressionThreshold: 0.6,
  suppressionFireSlowdown: 0.5,
  squadFormation: 'none',
  squadFormationSpacingM: 3,
  squadFormationWeight: 0.55,
  firingLaneEnabled: true,
  firingLaneRadiusM: 0.7
});

export const warAIAgentLabels = Object.freeze({
  enabled: 'Actif',
  factionId: 'Faction (vide = RTSUnitIdentity ; neutral/civilian = jamais hostile)',
  perceptionRangeM: 'Portée de perception (m)',
  perceptionHz: 'Perception (Hz)',
  decisionHz: 'Décision (Hz)',
  memorySeconds: 'Mémoire des contacts (s)',
  preferredRangeM: 'Distance d’engagement préférée (m)',
  retreatDistanceM: 'Distance de repli (m)',
  retreatBelowHealth: 'Repli sous santé (0–1)',
  holdWeight: 'Poids · Tenir',
  engageWeight: 'Poids · Engager',
  retreatWeight: 'Poids · Replier',
  switchMargin: 'Marge de bascule (0–1)',
  minHoldMs: 'Durée minimale d’action (ms)',
  requireLineOfSight: 'Exiger la ligne de vue',
  eyeHeightM: 'Hauteur de l’œil (m)',
  aimHeightM: 'Hauteur visée (m)',
  unitsBlockSight: 'Les unités bloquent la vue',
  fireEnabled: 'Tir activé',
  fireRangeM: 'Portée de tir (m)',
  fireIntervalSeconds: 'Cadence de tir (s)',
  fireDamage: 'Dégâts par tir',
  coverEnabled: 'Couvert activé',
  coverTag: 'Tag des décors de couvert',
  coverSearchRangeM: 'Recherche de couvert (m)',
  coverStandOffM: 'Distance derrière le couvert (m)',
  coverBelowHealth: 'Couvert sous santé (0–1)',
  coverHoldSeconds: 'Tenir le couvert après un impact (s)',
  coverWeight: 'Poids · Couvert',
  squadId: 'Escouade (vide = RTSUnitIdentity, sinon solo)',
  squadRole: 'Rôle dans l’escouade',
  squadShareContacts: 'Partager les contacts par radio',
  squadRadioRangeM: 'Portée radio de l’escouade (m)',
  squadCohesionM: 'Cohésion : distance max au chef (m)',
  squadWeight: 'Poids · Regrouper',
  suppressionEnabled: 'Suppression activée',
  suppressionPerHit: 'Suppression infligée par impact (0–1)',
  suppressionDecayPerSecond: 'Décroissance de la suppression (/s)',
  suppressionThreshold: 'Seuil « sous suppression » (0–1)',
  suppressionFireSlowdown: 'Ralentissement du tir sous suppression (0–0,95)',
  squadFormation: 'Formation d’escouade',
  squadFormationSpacingM: 'Formation : espacement entre soldats (m)',
  squadFormationWeight: 'Poids · Formation',
  firingLaneEnabled: 'Couloir de tir : ne pas tirer à travers un allié',
  firingLaneRadiusM: 'Couloir de tir : rayon de sécurité autour des alliés (m)'
});

export const warAIAgentOptions = Object.freeze({
  squadRole: Object.freeze([
    ['auto', 'Automatique (chef, assaut, soutien, tireur…)'],
    ['leader', 'Chef d’escouade'],
    ['assault', 'Assaut (engage de plus près)'],
    ['support', 'Soutien (suppression renforcée)'],
    ['marksman', 'Tireur (plus loin, plus fort, plus lent)']
  ]),
  squadFormation: Object.freeze([
    ['none', 'Aucune (cohésion seule)'],
    ['line', 'Ligne (côte à côte, face à l’ennemi)'],
    ['column', 'Colonne (file derrière le chef)'],
    ['wedge', 'Coin (pointe au chef, ailes en arrière)'],
    ['grid', 'Grille (rangs derrière le chef)']
  ])
});
