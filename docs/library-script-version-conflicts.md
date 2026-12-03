# RB.03 — Protect archived script versions

Existing Library Bundle v2 scripts have stable IDs and SHA-256 content fingerprints. A new fingerprint or filename for an existing ID requires explicit replacement confirmation. Identical versions are skipped. The archive transaction rechecks conflicts before any model or script write. Existing project sources are not changed. No semantic version or rollback history is inferred for legacy bundles. Cross-store prefab persistence and full package version history remain future work.
