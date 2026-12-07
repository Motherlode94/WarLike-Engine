# Example scripts by genre (2D, 2.5D, 3D)

Optional, editable WarScript components — copy them into a project and change them. They are game code
for authors, **not** engine features (WL-ENGINE-001): no engine module, default scene or genre mode
depends on them. They pair with the existing kits (2d/Platformer*, 3d/rts/*, 3d/cameras/*).

| Script | Genre | Put it on | Needs |
|---|---|---|---|
| `common/Health.wls` | every genre | anything that can be hurt | — (other scripts call `TakeDamage` / `Heal`) |
| `2d/shooter/TopDownShooter2D.wls` | 2D top-down shooter | the player (with `2d/TopDownMovement`) | a projectile prefab |
| `2d/shooter/Projectile2D.wls` | 2D shooter | the projectile prefab | trigger Collider 2D, Rigidbody 2D |
| `2d/action/PatrolChase2D.wls` | 2D platformer / action / top-down | an enemy | Rigidbody 2D, two patrol points, player tagged `Player` |
| `2d/action/SwitchDoor2D.wls` | 2D puzzle / adventure | a switch | trigger Collider 2D, a door object |
| `iso/IsoClickToMove.wls` | 2.5D isometric RPG / tactics | a character | an isometric Tilemap (IsoGrid) |
| `3d/fps/RaycastWeapon3D.wls` | 3D FPS / TPS | the player or camera | targets with `Health` |
| `3d/action/EnemyChase3D.wls` | 3D action / survival / RPG | an enemy | NavMeshAgent, player tagged `Player` with `Health` |
| `3d/action/InteractableDoor3D.wls` | 3D, every genre | the door hinge | player tagged `Player` |
| `3d/survival/ResourceNode3D.wls` | 3D survival / crafting | a tree, rock, crate | player tagged `Player`; amounts saved with `Save` |
| `3d/rpg/DialogueNPC.wls` | RPG / adventure (2D or 3D) | a character | a UI Text object for the lines |

The models of WarLike Originals · Kit 2 (trees, rocks, crates, doors, towers, carts…) are ready to receive
them.

## Acceptance

`tests/genre-example-scripts.test.mjs` compiles every script with the WarScript compiler. Attaching them to
real scenes and playing them (movement, triggers, NavMesh, UI, export) still has to be checked in a browser
with the author's scenes, like the other example kits.
