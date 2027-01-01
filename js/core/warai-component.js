// WarAI Agent component data (WARAI.03): defaults and Inspector labels.
// Light module on purpose: component-definitions imports this without pulling
// the Play runtime (NavMesh, cognitive core) into the editor catalog.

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
  minHoldMs: 1000
});

export const warAIAgentLabels = Object.freeze({
  enabled: 'Actif',
  factionId: 'Faction (vide = RTSUnitIdentity)',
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
  minHoldMs: 'Durée minimale d’action (ms)'
});

