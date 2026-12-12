# External Prompt Compiler V2 — Phases 7–10

Branch: `feature/external-prompt-v2-p7-10`  
Base: merged Phases 4–6, `cdc4d57`  
Compiler: `external-prompt-v2.5`

## Phase 7 — Video prompts

- Video prompts use the existing opening, keyframe, and full-shot coverage resolvers. The compiled duration and interval timestamps come directly from the resolved upload coverage.
- The prompt describes the approved start and end states, authored subject state actions, authored environment/object actions, camera direction, continuity, dialogue context, and approved frame/reference attachments. It does not derive movement from a state change or invent filler motion.
- An intentional still is included only when the approved shot contains an explicit intentional-still decision. If no movement is authored, the prompt receives a review warning rather than silently substituting a motion direction or a still.
- Dialogue is context only; the result warns that the text does not guarantee lip sync.

## Phase 8 — Generator profiles

- Image profiles: Universal, ChatGPT Images, Gemini, Midjourney, FLUX, and Stable Diffusion. Video profiles: Universal Video, Sora, Veo, Kling, and Runway.
- Profiles add deterministic headings and place negative instructions inline or in a separate block according to the selected formatting contract. They do not send provider requests or add provider-specific parameters.
- Universal remains the default. The last profile is stored in browser local storage, separately for image and video prompts. Project data and approvals are not changed.

## Phase 9 — Copy Prompt workspace

- Sequence prompt inspection provides an editable positive prompt, negative instructions, generator selection, restore-to-compiled action, warnings, approved reference thumbnails, individual downloads, and Download all. Quick-copy actions remain available.
- Reference prompt inspection provides the same editing/profile/restore/copy flow and a selector for appearance states already present in the approved plan. State selection passes the existing sequence/state IDs to the server; it adds no persisted appearance data.
- Clipboard failures leave the text selectable and visible. The UI states that copying text does not attach images. Layout rules constrain the dialog on narrow screens.
- Prompt editing exists only in the open dialog. It does not update the approved creative plan.

## Phase 10 — Validation

- Deterministic checks report competing age/hair facts, conflicting framing/style/environment instructions, text conflicts, missing identity or attachment context, irrelevant face guidance on isolated objects, missing video motion, and video duration mismatch.
- Findings are review warnings or informational notes except for an invalid resolved duration, which is blocking in the compiler result. Validation does not rewrite prompt intent.
- Conflicts in negative exclusions are not treated as competing positive appearance facts.

## Verification

- `npm run typecheck` passed.
- Focused external prompt, video/profile/validation, and reference prompt suites: 18 passed, 0 failed.
- `npm run build` passed. Vite reports the existing large JavaScript chunk advisory (941.70 kB).
- The first full local run (before the normalization fix) had 977 passed, 9 failed, and 10 skipped. It exposed three full-frame cases where optional prompt section text reached normalization as `undefined`; normalization now skips incomplete sections safely. The three cases and a new direct regression test pass locally. Local-only export/media and installer disk-space limits accounted for the other six first-run failures.
- After the fix, both CI runs passed typecheck and build and ran 997 unit tests: 996 passed, 0 failed, 1 skipped. Both then reported the same seven browser failures already recorded on the base branch in `docs/EXTERNAL-PROMPT-V2-VERIFICATION.md`: two 24/30 fps preview/export parity checks, the interval-preview check, and four Script Writing/Speech & Timing checks. No additional test failures appeared.
- No external image/video generation, paid API, provider call, ComfyUI request, or model download was performed.

## Limits

- The new workspace interactions and narrow-screen layout have not yet been verified in a real browser in this environment.
- Generator profiles are formatting labels only; provider-specific syntax/capabilities and artistic quality have not been externally evaluated.
- No external rendering acceptance comparison was run.
