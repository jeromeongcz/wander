# External Prompt Compiler V2 roadmap

Base: latest approved `main` at `5181448` (includes Phase 0 audit PR #145).
Implementation branch: `feature/external-prompt-v2-p1-3`.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Source audit, deterministic baselines, compiler contracts | Complete; audit in `docs/EXTERNAL-PROMPT-V2-AUDIT.md`, merged in PR #145. |
| 1 | Deterministic external compiler foundation and public result contract | Complete on this implementation branch; local contract and native snapshot checks passed. |
| 2 | Shared style direction from the current rendering style registry | Complete on this implementation branch; all 18 styles resolve without coercion. |
| 3 | Asset-specific character, face, environment and object reference templates | Complete on this implementation branch; connected to the existing reference copy route with deterministic warnings. |
| 4 | Appearance-state resolution | Not started; no new persistence schema authorized. |
| 5 | Opening-frame and keyframe prompt formatting | Not started. |
| 6 | Approved reference attachment manifest | Not started. |
| 7 | Video prompt formatting | Not started. |
| 8 | Optional generator profiles | Not started. |
| 9 | Unified Copy Prompt interface | Not started. |
| 10 | Deterministic prompt validation | Not started. |
| 11 | Regression and external artistic acceptance | Not started; no external rendering authorized. |

Phase 0 findings and review contracts remain in [the audit](docs/EXTERNAL-PROMPT-V2-AUDIT.md). This roadmap tracks implementation status; only verification that has actually run is marked complete.
