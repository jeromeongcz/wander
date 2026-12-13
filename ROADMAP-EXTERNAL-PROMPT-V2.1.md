# External Prompt V2.1 Roadmap

**Base:** approved `main` at `e5aaf31121496c2da708eb012121c142d70e6962` (PR #149), with Phase 0 audit merged in PR #150 (`18786067db323415806367179652f878702ed349`). V2.1 implementation PR #151 merged as `ddd65b0`.
**Implementation:** phases 1–11 completed and merged.
**Governance:** no external image/video generation was run. Follow-up V2.1.1 fixes are recorded in `docs/EXTERNAL-PROMPT-V2.1.1-VERIFICATION.md`.

V2.1 consolidates external prompt copying, inspection and editing around the existing `ExternalPromptWorkspace`. It refines output and reliability while leaving native ComfyUI/SDXL/Animagine behavior unchanged. Compilation remains deterministic and offline.

| Phase | Scope | Status / evidence |
| --- | --- | --- |
| 0 | Read-only source audit and baseline | Complete; PR #150. Audit and baseline screenshot recorded. Required user samples were not available. |
| 1 | Remove duplicate external controls and route Copy Prompt entry points to the shared workspace | Implemented; browser checks for reference, opening, keyframe and video scopes pass. Native Inspect remains. |
| 2 | Opaque, theme-aware, responsive workspace | Implemented; computed-surface assertions and desktop/tablet/mobile plus light/custom-accent browser checks pass. Screenshots recorded. |
| 3 | Canonical exclusions and generator-appropriate formatting | Implemented; deterministic profile/exclusion regression checks pass. |
| 4 | Actionable style wording | Implemented; all 18 registered styles checked; internal registry labels remain in details, not copied prompt text. |
| 5 | Composition, occupancy, visibility and object-state handling | Implemented with authored context and conflict warnings. Required 12 samples and Guest House Interior fixture remain unavailable, so sample-specific acceptance is pending. |
| 6 | Opening/keyframe visual state and structured video prompts | Implemented; interval coverage and duration derive from existing resolvers; prompt regression tests pass. |
| 7 | Versioned attachments and downloads | Implemented; approved/current manifest validation and individual/ZIP downloads verified in the browser fixture. |
| 8 | Profile/state reload recovery and edit handling | Implemented; browser checks cover failed reload, preservation, and edit-discard confirmation. |
| 9 | Edited-prompt validation and clipboard behavior | Implemented; exact displayed text, successful copy, and denied clipboard fallback in same dialog verified. |
| 10 | CSS consolidation and responsive/theme verification | Implemented; computed opacity, desktop/mobile, light and custom accent verified. |
| 11 | Final regression | Targeted suite 50/50, browser flows 2/2, native snapshot included, typecheck and production build pass. Full suite and external visual-quality acceptance were not run. |

## Remaining acceptance limitation

The 12 supplied reference samples and the “Guest House Interior” prompt/plan fixture were not present in the available workspace or repository during either audit or implementation. Phase 5 is tested with existing deterministic fixtures, but those specifically requested cases have not been captured or verified. Their contents were not guessed. External rendering quality also remains unassessed because live generation requires separate authorization.

Detailed records: [audit](docs/EXTERNAL-PROMPT-V2.1-AUDIT.md), [architecture](docs/EXTERNAL-PROMPT-V2.1-ARCHITECTURE.md), [templates](docs/EXTERNAL-PROMPT-V2.1-TEMPLATES.md), and [verification](docs/EXTERNAL-PROMPT-V2.1-VERIFICATION.md).
