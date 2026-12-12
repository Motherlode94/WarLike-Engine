# TIME.01 — Unscaled UI clock

`Time.timeScale = 0` is the scripted game pause, not Editor Pause or debugger stop. The existing Web WarScript update loop continues to dispatch UI callbacks and Update with zero scaled delta. FixedUpdate is suppressed on zero-delta frames. UI callbacks now receive the current scaled clock, `Time.unscaledDeltaTime` reads real frame delta, and `Time.unscaledTime` accumulates unscaled frame seconds from Play start. `Time.timeScale = 1` from a button listener resumes scaled time on the next frame. Stop resets the clock.

This change does not redesign native C# or asynchronous JS worker clock synchronization, fixedUnscaledTime, or Editor Pause. It does not certify every physics/gameplay subsystem at zero delta. Unit tests added; browser Editor/Play/export acceptance remains required.
