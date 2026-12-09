# GP.16 — Author script library and input configuration

Import optional .wls sources from examples/gameplay/2d and examples/gameplay/3d/rts, keeping the folders separate. Attach only the components needed by the game. Existing gameplay scenes and default editor projects are unchanged.

## 2D
- PlatformerMovement and PlatformerJump: movement and jump components.
- PlatformerHealthCheckpoint, PlatformerMission, PlatformerCollectibles: GP.01 mission and checkpoint components.
- PlatformerInputActions: configurable key input sampler (A/D, Space, LeftShift). For AZERTY set left=Q. This is data for a custom controller; it does not automatically replace existing controllers or move the player.
- PlatformerMissionHUD: attach to a Text object and reference the mission object.

## 3D
- RTSUnitOrders / RTSGroupOrders: selection and collective movement, configure NavMeshAgent.
- RTSWaypointCommand: T/G/H defaults; configure the author-created rally point.
- RTSWorldSelection / RTSClickableRally: world-coordinate rectangle and marker orders.
- RTSUnitHealth / RTSMoraleCover / RTSCombatAction: game-state components.
- RTSTransportSeat / RTSVehicleAnimator: explicit passenger slots and movement animation.
- RTSUnitAmmo / RTSResupplyZone: optional game inventory scripts from GP.06.
- GP.07–15: optional additional components when their respective PRs are merged. Do not use competing movement components together.

## Acceptance
Compilation checks cover the new sources; assigning references, routing input to gameplay, verifying Play/Stop and Web export remain project-specific. This index is documentation, not an automatic Project Assets importer.
