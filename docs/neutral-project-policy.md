# PURITY.01 — Neutral new projects

New projects created in the Hub (both 2D and 3D workspaces) explicitly store behaviorPolicy: neutral-v1. Existing project files without this field retain legacy-v1 on restore; this is a non-destructive, versioned compatibility distinction. Switching projects, saving, reopening and exporting must preserve the policy. Low-level freshGameProject callers retain the historical default unless they explicitly set the neutral policy; this avoids silently changing existing tooling and fixtures.

Neutral projects do not infer a follow camera, first-person camera rig, free mouse look, pointer capture or orbit zoom from the Player tag alone. The fallback 3D view still renders from the existing view pose. Explicit scene cameras remain available. 2D character/player objects are no longer automatically flipped or assigned facing by the Play loop; author the behavior using components or scripts. Legacy projects retain their old path. The Player tag remains a valid query, not a built-in gameplay controller.

The lot does not remove historical data or migrate existing projects to neutral mode automatically. It does not change player-relative WarNode triggers, explicit camera controller defaults, scene-party carryover or UI bindings; those require independent review.

Tests cover policy restoration, an actual 2D camera function call and integration guards. Browser Play/Stop in 2D and 3D, old-project reopen and offline export still require acceptance testing. No generated bundle changes.
