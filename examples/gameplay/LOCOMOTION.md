# Scripted locomotion

Attach LocomotionAnimator2D alongside Rigidbody2D, or LocomotionAnimator3D alongside CharacterController. Assign the Animator on the same actor (or explicitly reference another Animator if supported by the Inspector). The script reads actual velocity in metres per second in LateUpdate; it does not move the actor or choose clips.

Create float parameters `Speed` and `VerticalSpeed`, bool `Moving`, and for 3D bool `Grounded`. Use Speed in an idle/walk/run blend or transitions, VerticalSpeed for ascent/descent, and Grounded for airborne transitions in 3D. Set thresholds to match actual movement speed. Keep root motion disabled for physics-driven movement to avoid double movement.

2D grounded detection and sprite animation graph wiring, imported soldier clips, weapon layers, retargeting, browser playback and export certification are separate follow-ups. No clips are supplied by these adapters.
