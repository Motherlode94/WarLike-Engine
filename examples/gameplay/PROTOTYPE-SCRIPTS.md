# Prototype script kits: 2D platformer and 3D isometric RTS

These are optional editable WarScript components, not built-in game modes or authored scenes.

## 2D platformer
Import the scripts from 2d/ into Project Assets. Attach PlatformerMovement and PlatformerJump to a player with dynamic Rigidbody2D and a suitable collider; do not combine them with a second locomotion controller. Add PlatformerMission to a manager. Attach PlatformerHealthCheckpoint and PlatformerCollectibles to the player and assign missionObject to that manager. Add trigger colliders to objects tagged Coin, Finish, Checkpoint, Hazard or FallZone. Checkpoint position must be safe and above ground. Set the required collectible count, health, lives and kill height in Inspector. Bind mission fields to your own UI; no HUD is generated. Disable or gate movement on defeated/completed in your own game logic. Existing LocomotionAnimator2D is optional. Ground masks and physics are authored by the user.

## 3D isometric RTS
Create a strategy camera using the existing native camera rig (or use RTSCamera on a free camera, not both). Attach RTSUnitOrders to each unit with NavMeshAgent and tag RTSUnit. Optionally reference a selection indicator and attach RTSUnitAnimator with declared Speed/Moving Animator parameters. Attach RTSGroupOrders and RTSWaypointCommand to the command manager; set groupController to that object and rallyPoint to your own marker. T selects all tagged units, G orders selected units to the marker in formation, H stops selected units. Existing unit click toggles selection. Mouse-ground orders and marquee selection are not provided by this example. Add RTSObjectiveZone to your own objective marker; tag opposing units EnemyUnit. Capture advances when friendly units occupy the area without enemies, freezes when contested and decays when no friendlies remain. The script exposes progress and captured for your own UI and mission logic. No combat system or models are added.

## Acceptance
Compile examples via npm test. Actual attachment, trigger events, movement, Animator mapping, navigation, gameplay and export need browser verification with the author's scenes. No engine runtime module, default project, or prefab is changed.
