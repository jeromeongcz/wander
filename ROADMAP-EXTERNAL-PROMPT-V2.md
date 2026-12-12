# External Prompt Compiler V2 roadmap

Base: latest approved `main` at `a527fa0` (includes Phases 7–10 PR #148).
Implementation branch: `feature/external-prompt-v2-p11`.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Source audit, deterministic baselines, compiler contracts | Complete; audit in `docs/EXTERNAL-PROMPT-V2-AUDIT.md`, merged in PR #145. |
| 1 | Deterministic external compiler foundation and public result contract | Complete; merged in PR #146. |
| 2 | Shared style direction from the current rendering style registry | Complete; merged in PR #146. |
| 3 | Asset-specific character, face, environment and object reference templates | Complete; merged in PR #146. |
| 4 | Appearance-state resolution | Complete in PR #147 using existing `subjectStates`; no schema change. Focused tests pass; reference UI selector included in this branch. |
| 5 | Opening-frame and keyframe prompt formatting | Complete in PR #147 using approved resolved specification, state schedule, and actual format. Focused integration tests pass; no native prompt path changed. |
| 6 | Approved reference attachment manifest | Complete in PR #147 using exact current approved library entries; browser verification of populated DB manifest and multi-download remains outstanding. |
| 7 | Video prompt formatting | Complete; merged in PR #148. Authored movement, exact existing coverage duration, and available approved frame/reference attachments are used. |
| 8 | Optional generator profiles | Complete; merged in PR #148. Profiles are deterministic formatting only; no provider syntax claims or external APIs. |
| 9 | Unified Copy Prompt interface | Complete; merged in PR #148. Phase 11 adds browser coverage for preview, profile change, restore, clipboard, and mobile layout. Populated attachment downloads remain unverified in a browser. |
| 10 | Deterministic prompt validation | Complete; merged in PR #148 with review/info warnings and blocking duration mismatch. |
| 11 | Regression and external artistic acceptance | Automated review implemented on `feature/external-prompt-v2-p11`; hosted unit/typecheck/build checks pass and the new browser test passes. Browser CI has only the seven documented base-branch failures. Full local suite has documented environment failures. External artistic acceptance is not performed because external generation is not authorized. |

Phase 0 findings and review contracts remain in [the audit](docs/EXTERNAL-PROMPT-V2-AUDIT.md). Phase 7–10 results and limits are recorded in [the phase report](docs/EXTERNAL-PROMPT-V2-PHASE7-10.md). Phase 11 automated results and remaining evaluation limits are recorded in [the Phase 11 report](docs/EXTERNAL-PROMPT-V2-PHASE11.md). This roadmap tracks implementation status; only verification that has actually run is marked complete.
