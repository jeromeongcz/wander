# Unified Prompt Engineering V3 Roadmap

Base: approved `main` at `77f2e0b` (PR #156). Initiative branch: `feature/unified-prompt-engineering-v3`.

## Governance and scope

V3 upgrades deterministic visual prompt compilation while preserving the four-stage workflow, native ComfyUI, SDXL, Animagine XL 3.1, and HyperFrames. Existing creative plans, identity/state structures, references, timing, conditioning and approval lifecycles remain authoritative. The compiler must not make AI requests, replace approved artwork, or mutate project data. Live generation comparisons require separate authorization. No implementation phase begins until its review gate is approved; no merge to `main` without explicit authorization.

The `Actual ComfyUI Prompt` view must continue to expose the exact positive and negative text in the final native workflow payload. It must not use an independent display-only compiler.

## Phase gates

| Phase | Scope | Gate/status |
|---|---|---|
| 0 | Read-only audit, baseline snapshots, compiler inventory, semantic contract, compatibility and file plan | Merged in PR #155 (`e34e2ee`); named project fixtures are incomplete. |
| 1 | Improve Creative Studio visual source data with optional structured requirements and legacy-compatible reading | Merged in PR #156 (`77f2e0b`). Uses existing plan structures, no schema migration or required fields. |
| 2 | Shared deterministic semantic visual context and source provenance | Merged in PR #157 (`f2874a4`). See [semantic context contract](docs/PROMPT-ENGINEERING-V3-SEMANTIC-CONTEXT.md). |
| 3 | Universal appearance-state resolution and native reference integration | Merged in PR #158 (`9a2bc86`). Targeted tests/typecheck/build and external prompt browser regression passed; native Reference Inspect dropdown browser verification remains outstanding. See [appearance-state record](docs/PROMPT-ENGINEERING-V3-APPEARANCE-STATE.md). |
| 4 | Environment occupancy and visual visibility | Merged in PR #159 (`b0f70ca`); 25 focused tests, typecheck and build passed. Full-frame visibility remains for later work. See [occupancy record](docs/PROMPT-ENGINEERING-V3-OCCUPANCY.md). |
| 5 | Composable asset composition policies | Merged in PR #160 (`6d739b4`); 23 focused tests, typecheck and build passed. Named project object fixtures remain unavailable. See [composition record](docs/PROMPT-ENGINEERING-V3-COMPOSITION.md). |
| 6 | Lighting and atmosphere resolution | Merged in PR #161 (`a8b1282`); 26 focused tests, typecheck and build passed. Named project plans remain unavailable. See [lighting record](docs/PROMPT-ENGINEERING-V3-LIGHTING.md). |
| 7 | Style resolution for all registered and future styles | Merged in PR #162 (`36fb9cb`); 33 focused tests cover all 18 styles, typecheck and build passed. Visual quality remains unverified. See [style system](docs/PROMPT-ENGINEERING-V3-STYLE-SYSTEM.md). |
| 8 | Context-aware compatible negative prompts and manual-negative diagnostics | Merged in PR #163 (`00ad826`); focused negative, snapshot and native parity tests passed with typecheck/build. Manual conflict review is conservative. See [negative prompt record](docs/PROMPT-ENGINEERING-V3-NEGATIVES.md). |
| 9 | Scoped deterministic semantic validation | Merged in PR #164 (`525d203`); 24 focused reference tests plus typecheck/build passed. Frame/multi-character validation remains. See [validation record](docs/PROMPT-ENGINEERING-V3-VALIDATION.md). |
| 10 | Native SDXL prompt assembler | Merged in PR #165 (`fb63274`); 22 targeted tests and all native snapshots passed. Animagine baseline remained byte-identical. Full-frame assembly remains Phase 14. See [SDXL assembler record](docs/PROMPT-ENGINEERING-V3-SDXL-ASSEMBLER.md). |
| 11 | Native Animagine XL 3.1 prompt assembler | Merged in PR #166 (`8e78b53`); model-card-aligned tag assembly, 42 focused tests, typecheck/build passed. Full-frame assembly remains later. See [Animagine assembler record](docs/PROMPT-ENGINEERING-V3-ANIMAGINE-ASSEMBLER.md). |
| 12 | Token prioritization and omission diagnostics | Merged in PR #167 (`9f5c15e`); 78 focused tests, typecheck, build and diff check passed. CI remained queued when merged. No tokenizer measurement. See [token-priority record](docs/PROMPT-ENGINEERING-V3-TOKEN-PRIORITIES.md). |
| 13 | Controlled image quality comparison | Prompt pairs/protocol merged in PR #168; live generation/artistic acceptance remains pending. User directed work to proceed through Phases 14–16 while this evidence remains open. Required approved transformed-Sato/cellar/Shimenawa fixtures are still missing. See [benchmark preparation](docs/PROMPT-ENGINEERING-V3-BENCHMARKS.md). |
| 14 | Opening-frame and keyframe compilation | Merged in PR #169 (`f123854`); progression, exact timing, stable occurrence IDs and prior-state continuity flow into native context. 98 focused tests, typecheck and build passed. No live artistic comparison. See [frame compiler record](docs/PROMPT-ENGINEERING-V3-FRAMES.md). |
| 15 | Multi-character composition and facial-readability guidance | Merged in PR #170 (`67b0120`) with CI correction in PR #171 (`81e1d91`); role/importance remains metadata and only explicitly authored face visibility enters prompt prose. CI had only the six failures reproduced on the Phase 14 base. See [multi-character record](docs/PROMPT-ENGINEERING-V3-MULTI-CHARACTER.md). |
| 16 | Regeneration and correction consistency | Merged in PR #172 (`0d5117b`); 54 focused tests, typecheck, build and diff check passed. New full-frame regeneration regression verifies current compiler recipe parity, provenance and approval retention. Hosted CI had only the six baseline failures reproduced on `f123854`. See [regeneration record](docs/PROMPT-ENGINEERING-V3-REGENERATION.md). |
| 17 | Actual ComfyUI Prompt and external-profile integration | Implemented on `feature/prompt-engineering-v3-phase17-external-formatting`; focused verification recorded in [Phase 17 external profile record](docs/PROMPT-ENGINEERING-V3-EXTERNAL-PROFILES.md). PR and review gate pending. Native ComfyUI parity remains exact in targeted tests. |
| 18 | Broad automated regression and production-safety verification | Not started. |
| 19 | Explicit compiler versioning, rollback, and opt-in rollout | Not started; production default remains unchanged. |

## Phase 0 evidence

See [the source audit](docs/PROMPT-ENGINEERING-V3-AUDIT.md) for the current architecture, prompt entry points, confirmed code findings, exact reference and frame fixture outputs, the 52-test targeted run, missing supplied fixtures, compatibility assessment, proposed semantic context, and candidate implementation files.

Current base includes the V2.2 prompt UI and native payload parity feature. This roadmap does not claim that V3 prompt quality has improved or that artistic output has been accepted.
