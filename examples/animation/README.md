# AN.24 — Animation API examples
Standalone, optional, generic WarScript examples. Copy or import each source into a project script and attach it explicitly. Nothing is installed automatically in scenes, and no new gameplay or genre template is provided.

| File | Prerequisite | Behaviour |
| --- | --- | --- |
| AnimatorParameters.wls | Animator graph with float pace and bool active | Writes two authored parameters every Update. |
| AnimatorStateMonitor.wls | Animator graph; idle state ID for idle flag | Reads base-layer state snapshot in Update. |
| GripSettings.wls | Animator component and one configured relative two-hand IK constraint | Applies explicitly authored offsets, rotation, weights and enabled flag once at Start. |

GripSettings defaults to disabled: calibrate the offset in primary bone local units, XYZ angles in degrees, and weights 0–1 before enabling. Do not attach this sample to an actor without a grip. The source values intentionally do not claim a fit for any particular equipment. The two Animator parameter names are examples, not mandatory engine conventions.

Native C# supports the grip setters but the native state snapshot currently exposes only Name and normalizedTime, not all the WarScript monitor fields. These .wls sources target the Web runtime; no native Unity compatibility is claimed.

The regression test compiles and executes these actual files using the WarScript runtime. Browser and export integration certification are separate.

## Native C# counterparts (AN.25)
The `native/` folder contains hand-authored equivalents for the three examples, compiled directly by WarLike.Tests. Use these in the native .NET runtime; the monitor deliberately omits duration and looping because the current native snapshot does not expose them. The strict WarScript-to-native converter still rejects unsupported typed Unity expressions rather than silently dropping behavior. No claim of automatic conversion is made.
