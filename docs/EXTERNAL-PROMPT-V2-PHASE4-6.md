# External Prompt Compiler V2 — Phases 4–6

Implementation branch: `feature/external-prompt-v2-p4-6`  
Base: merged Phases 1–3 at `298c49b`  
Compiler version: `external-prompt-v2.4`

## Phase 4 — Appearance states

- Reused the existing per-shot `subjectStates` data and occurrence IDs. No database or creative-plan schema was added.
- `resolveExternalAppearance()` applies only explicitly supplied state overrides. An appearance override removes the base age, physical appearance, proportions, face, hair and appearance restrictions for the copied reference; a clothing override removes base clothing/accessories. Stable fields remain available. It does not infer or persist a state.
- Character references without an explicit selected state retain their approved descriptions and receive review warnings when deterministic checks find competing age/hair states. Reference prompt retrieval accepts an existing `sequenceId` and `stateId` to select a matching subject override; invalid or unrelated state selections are refused.
- Saved manual prompt overrides remain exact and bypass the structured template as before.

## Phase 5 — Opening-frame and keyframe prompts

- The existing full-frame asset planner remains the context and timing source. External formatting receives its resolved specification, visible identity list, approved state override, schedule time and project format; native prompt compilation and generation inputs are unchanged.
- Opening prompts identify the opening state and include the complete approved scene/composition context. Keyframe prompts identify the exact approved state, timestamp and previous state when available, then state continuity guidance without inventing an intermediate pose.
- Prompts include the project aspect ratio (for example, 9:16) and keep existing negative instructions. Compiler output is stored only in the planner’s non-enumerable external prompt map.

## Phase 6 — Reference attachment manifest

- The manifest reuses each planned picture’s `libraryReferenceIds`. It reports only exact library versions whose library entry is approved, still available, and not stale; unapproved or stale entries are omitted with an informational warning.
- Each item reports its immutable library-entry version ID, exact asset ID, deterministic filename, subject, role, approval status and why to attach it. The copied image prompt includes matching labels and explicitly says image files must be attached separately.
- The existing Prompt & Attachments dialog displays thumbnails, status and purpose, with per-image download and Download all. Download names are deterministic. The legacy thumbnail `references` field remains available in the API.

## Verification

- Focused tests: 35 passed, 0 failed, including prompt templates, explicit state selection, deterministic attachment filtering, full-frame prompts, the empty attachment endpoint, and the 324-case native reference snapshot.
- New tests cover explicit state overrides, unresolved-state warnings, deterministic keyframe prompts, state timestamps, prior-state continuity and actual 9:16 aspect ratio.
- `npm run typecheck` passed; `npm run build` passed. Vite reports the existing large-chunk advisory.
- `git diff --check` passed.
- No AI/provider/ComfyUI request, external image/video generation, project data update, or artwork approval was performed.

## Limits

- The current application does not offer a dedicated state selector in the reference prompt surface. If no state is chosen, conflicting saved appearance facts remain verbatim with an actionable warning. The server accepts explicit existing `sequenceId`/`stateId` selection for a caller that can present those choices; a state picker can be included in Phase 9's unified Copy Prompt workspace.
- Populated approved-library manifest filtering is unit-tested, and the empty endpoint path is integration-tested. A populated DB-backed manifest and multi-download interaction have not yet been browser-verified end to end.
- No external renderer has been run, so artistic improvement and attachment adherence remain unverified.
