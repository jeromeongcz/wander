# External Prompt V2.1 Roadmap

**Base:** latest approved `main`, currently `e5aaf31121496c2da708eb012121c142d70e6962` (PR #149)
**Current phase:** Phase 0 — baseline and regression fixtures
**Governance:** one phase per review gate; no merge without explicit authorization.

V2.1 consolidates external prompt copying, inspection and editing around the existing `ExternalPromptWorkspace`. It refines output and reliability while leaving native ComfyUI/SDXL/Animagine behavior unchanged. All compilation remains deterministic and offline; this roadmap includes no external generation authorization.

| Phase | Scope | Gate |
| --- | --- | --- |
| 0 | Read-only source audit, existing prompt/UI baseline, native snapshot verification, supplied regression fixture capture, proposed contracts | Review audit and approve scope before app changes |
| 1 | Remove duplicate external controls and route applicable Copy Prompt entry points to the shared workspace | Every entry point opens the same loader/workspace; native inspection remains |
| 2 | Opaque, theme-aware, responsive workspace surfaces and persistent copy action | Computed surfaces and desktop/tablet/mobile screenshots |
| 3 | Canonical exclusions and generator-appropriate single Avoid/negative formatting | Duplicate Avoid regression fixtures pass |
| 4 | Actionable artistic wording with style registry/provenance in Details | All supported styles and approved direction preserved |
| 5 | Approved composition, occupancy, lighting, visibility and object-state resolution | Supplied reference and Guest House Interior fixtures pass |
| 6 | Exact opening/keyframe visual-state and structured video prompt refinement | Coverage, movement and duration remain resolver-authored |
| 7 | Complete, versioned attachment manifests and reliable individual/batch downloads | Browser downloads match available approved assets |
| 8 | Saved-profile and appearance reload recovery; temporary edit handling | Success/failure/reload/edit scenarios verified |
| 9 | Edited-prompt validation and clipboard success/failure behavior | Exact displayed text copied; failure stays in same workspace |
| 10 | Consolidate CSS and responsive/theme verification | Light/dark/custom accent and viewport evidence |
| 11 | Final regressions, native snapshot, typecheck/build and limitations report | Acceptance report; no external rendering without separate authorization |

## Phase 0 status

Read-only audit is recorded in [docs/EXTERNAL-PROMPT-V2.1-AUDIT.md](docs/EXTERNAL-PROMPT-V2.1-AUDIT.md). The native snapshot and focused existing external prompt suites pass (19/19). The browser baseline confirms transparent dialog/header/content/footer backgrounds due to undefined theme variables; the editor itself is opaque. The required 12 reference samples and Guest House Interior external prompt were not found in the available repository/workspace, so their capture and sample-specific contracts remain blocked pending the user’s review/input.

No application code has been changed. Phase 1 is not authorized by this roadmap until the Phase 0 review gate is met.
