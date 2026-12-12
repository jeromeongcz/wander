# External Prompt Compiler V2 roadmap

Base: latest approved `main` at `298c49b` (includes Phase 1–3 PR #146).
Implementation branch: `feature/external-prompt-v2-p4-6`.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Source audit, deterministic baselines, compiler contracts | Complete; audit in `docs/EXTERNAL-PROMPT-V2-AUDIT.md`, merged in PR #145. |
| 1 | Deterministic external compiler foundation and public result contract | Complete; merged in PR #146. |
| 2 | Shared style direction from the current rendering style registry | Complete; merged in PR #146. |
| 3 | Asset-specific character, face, environment and object reference templates | Complete; merged in PR #146. |
| 4 | Appearance-state resolution | Implemented on this branch using existing `subjectStates`; no schema change. Targeted unit tests pass; explicit selector is API-supported, UI selector deferred to Phase 9. |
| 5 | Opening-frame and keyframe prompt formatting | Implemented on this branch using approved resolved specification, state schedule, and actual format. Focused integration tests pass; no native prompt path was changed. |
| 6 | Approved reference attachment manifest | Implemented on this branch using exact current approved library entries; empty manifest path tested. Populated path and multi-download UI still need browser verification. |
| 7 | Video prompt formatting | Not started. |
| 8 | Optional generator profiles | Not started. |
| 9 | Unified Copy Prompt interface | Not started. |
| 10 | Deterministic prompt validation | Not started. |
| 11 | Regression and external artistic acceptance | Not started; no external rendering authorized. |

Phase 0 findings and review contracts remain in [the audit](docs/EXTERNAL-PROMPT-V2-AUDIT.md). This roadmap tracks implementation status; only verification that has actually run is marked complete.
