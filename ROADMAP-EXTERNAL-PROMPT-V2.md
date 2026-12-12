# External Prompt Compiler V2 roadmap

Base: latest approved `main` at `cdc4d57` (includes Phases 4–6 PR #147).
Implementation branch: `feature/external-prompt-v2-p7-10`.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Source audit, deterministic baselines, compiler contracts | Complete; audit in `docs/EXTERNAL-PROMPT-V2-AUDIT.md`, merged in PR #145. |
| 1 | Deterministic external compiler foundation and public result contract | Complete; merged in PR #146. |
| 2 | Shared style direction from the current rendering style registry | Complete; merged in PR #146. |
| 3 | Asset-specific character, face, environment and object reference templates | Complete; merged in PR #146. |
| 4 | Appearance-state resolution | Complete in PR #147 using existing `subjectStates`; no schema change. Focused tests pass; reference UI selector included in this branch. |
| 5 | Opening-frame and keyframe prompt formatting | Complete in PR #147 using approved resolved specification, state schedule, and actual format. Focused integration tests pass; no native prompt path changed. |
| 6 | Approved reference attachment manifest | Complete in PR #147 using exact current approved library entries; browser verification of populated DB manifest and multi-download remains outstanding. |
| 7 | Video prompt formatting | Implemented and focused-tested on this branch using approved states, authored movements, exact existing coverage duration, and approved frame/reference attachments. Browser editing/copy interaction not verified. |
| 8 | Optional generator profiles | Implemented and route-tested on this branch as deterministic formatting profiles; no provider syntax or external API calls. |
| 9 | Unified Copy Prompt interface | Implemented and typechecked on this branch with editable previews, profile persistence, restore, downloads, warnings, and reference appearance-state selection. Browser/responsive interaction not verified. |
| 10 | Deterministic prompt validation | Implemented and unit-tested on this branch with review/info warnings and blocking duration mismatch. |
| 11 | Regression and external artistic acceptance | Not started; no external rendering authorized. |

Phase 0 findings and review contracts remain in [the audit](docs/EXTERNAL-PROMPT-V2-AUDIT.md). Phase 7–10 results and limits are recorded in [the phase report](docs/EXTERNAL-PROMPT-V2-PHASE7-10.md). This roadmap tracks implementation status; only verification that has actually run is marked complete.
