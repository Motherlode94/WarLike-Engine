# AUDIO.01 — Project Audio Mixer (flat groups)

Open Audio Mixer in the Project dock, add named groups, set volume (linear 0–1) and mute. In each Audio Source inspector, choose Output / Audio Mixer. Up to 32 groups are stored with the project; missing references and older projects without groups use the existing Master output.

The Web Audio runtime creates one gain node per group connected to Master. Buffered clips, procedural loops and synthesized source sounds use that path, including the existing source filter chain. WarScript AudioSource.PlayOneShot uses its source's mixer group. Generic sound commands without a source and editor preview remain direct to Master. Editing groups is disabled during Play in this first lot. Changing a source route can restart the existing loop, following the existing filter-route behavior.

This is the native flat mixer foundation, not a Unity AudioMixer asset importer: nested buses, solo, meters, mixer effects, snapshots, script-accessible group faders and native C# / isolated JS parity are outside this lot. The old project document template remains a separate legacy document; it does not create runtime buses. Master volume remains the existing global control. Imported local clip persistence is unchanged.

Unit tests exercise project restoration, routing with mock gain nodes and fallback. Real Web Audio playback in Editor/Play/export is still required; unit mocks are not a browser certification.
