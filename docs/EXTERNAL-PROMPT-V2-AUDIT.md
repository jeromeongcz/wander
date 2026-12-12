# External Prompt Compiler V2 — Phase 0 source audit

Status: **Phase 0 audit prepared for review. No implementation started.**

Audit base: `8113d54` (`main` / PR #144 merge), checked on branch `feature/external-prompt-v2-p0`.

This is a read-only audit of prompt compilation and copying paths. The excerpts below were obtained from existing local deterministic fixtures and compiler calls; no AI/provider, ComfyUI, or external image/video generation request was used. No tests were run for this audit. The proposed character-state probe is synthetic and derived only from the example in the V2 proposal; it is not approved project data.

## Executive findings

1. There are two separate external image paths: identity/reference prompts use `referencePromptPlan`; opening-frame and keyframe prompts use the sequence full-frame compiler (`compileFullFrameVisual`). Neither is a purpose-built external formatting pipeline. External generally means the same source/compiler text with the native word budget removed.
2. Native image generation has a separate checkpoint formatting step. The external routes do not select Animagine and do not add its implicit quality tags. An explicit manual prompt can, of course, contain any tags its author wrote.
3. Reference compilation is deterministic but largely phrase filtering and concatenation. Its temporal filter recognizes only `becomes`, `later`, `initially`, `at first`, and `as events`; it does not resolve appearance states. The phrase “after transformation” survives and can leave incompatible ages/hair in one static reference.
4. Saved manual reference prompt text replaces the compiled positive prompt, except for a missing ethnicity prefix. A saved negative override replaces generated exclusions. Full-frame prompt corrections in the image inspector are temporary dispatch input and are not part of a later external prompt read.
5. Video prompts use the established coverage resolver for duration, but the current fallback says “natural, subtle motion” when no transition can be derived. This is an authored default, not evidence that the approved plan requested movement.
6. Current prompt responses do not expose the plan’s actual aspect ratio. Existing reference thumbnails can be displayed separately in “View Prompt & Attachments,” but they are not packaged, labeled, downloaded, or attached by clipboard copying.

## Sources traced

| Area | Current responsibility | Audit result |
| --- | --- | --- |
| `app/shared/reference-prompt.ts` | Identity/reference prompt fields, filtering, framing, style and manual overrides | Native and external profiles share the formatter; external uses unlimited budget. |
| `app/shared/rendering-styles.ts` | Authoritative rendering-style registry and phrases | Current source of style direction; supports 18 registry styles. Preserve it as authority. |
| `app/server/imagegen/engine.mjs` | Reference prompt retrieval and native checkpoint formatting | External reference read uses the external profile/model; native dispatch applies model-specific formatting separately. |
| `app/server/sequence/assets.mjs` | Plans full-frame assets and records unlimited external prompt text next to the plan | Reuses full-frame compiler; external text is held in a non-enumerable map. |
| `app/server/sequence/visual-spec.mjs` | Resolves full-frame visual context and compiles image prompts | Uses shot/state/identity/style/continuity context; unlimited mode is not an external-specific template. |
| `app/server/sequence/production.mjs` | Retrieves image prompts/references and resolves opening, keyframe and shot video coverage/prompts | Video coverage shares the upload timing rules; prompt motion text is comparatively generic. |
| `app/client/imagegen-inspector.tsx` | Reference prompt inspection and copy action | Quick copy of current reference positive/negative text. |
| `app/client/sequence-production.tsx` | Opening/keyframe copy menu, prompt dialog and separate reference thumbnails | Has quick copy and a view dialog; no unified editable external prompt workspace. |
| `app/client/api.ts` | Prompt/reference retrieval requests | Returns prompt and reference data, not a complete external-generation package. |
| `app/client/upload-dialogs.tsx` | Manual media upload after external generation | Upload lifecycle is separate from external prompt compilation/copying. |

Relevant existing project contracts reviewed: `AGENTS.md`, `AI-PROVIDERS.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `WORKFLOW.md`, `UI-UX.md`, `PROGRESS-SYSTEM.md`, `BENCHMARKS.md`, `docs/HYBRID-MEDIA-V1-PHASE2.md`, and `docs/HYBRID-MEDIA-V1-PHASE5.md`.

## Existing prompt contracts and baseline

### Reference images

`referencePromptPlan()` accepts `profile: 'native' | 'external'` and a model. The reference compiler version is `reference-4`, with a 120-word native budget. The external profile passes `budget: 'unlimited'`, retaining the same ordering, framing and prompt grammar. The output contains positive/negative strings, omitted fields, text visibility, compiler metadata and the stored appearance fields.

The reference compiler uses fixed fields by asset kind:

- Character: ethnicity, age, facial characteristics, clothing, hair, physical appearance, accessories and anatomy/proportions.
- Environment: architecture, location description, environmental details, lighting, color palette, landscape and atmosphere.
- Object: materials and colors. Relative scale is deliberately omitted because it can pull hands/furniture into an isolated object reference.

It appends deterministic framing: a full-body neutral studio character, a people-free wide environment, an isolated studio object, or a head-and-shoulders face view. Style phrases come from the shared style registry. Those defaults are consistent, but they are not individually approved creative instructions.

Representative baseline outputs (style `Illustrated`, external profile; native output is byte-identical for these short inputs):

**Character reference — Sato Ren**

Positive: `Japanese, East Asian, Early 30s, Narrow face, dark almond eyes, clean-shaven with light stubble, Faded indigo cotton work jacket over a grey shirt, dark trousers, straw sandals, Illustrated, digital illustration, clear composition, expressive subjects, Shoulder-length black hair tied back, Lean, medium build, one person, full body head to toe in frame, standing, neutral pose, plain studio background, warm dusk light, even lighting, detailed texture, no text`

Negative: `unwanted photographic rendering, multiple people, duplicate person, character sheet, multiple views, cropped body, scenery, deformed anatomy, extra fingers, collage, comic panels, lowres, watermark, text, blurry`

**Face reference — Grandmother Shige**

Positive: `Late 70s, Round face, deep nasolabial lines, heavy-lidded eyes, The elderly woman who welcomes the traveler, one person, head and shoulders portrait, front view, face clearly visible, plain studio background, Illustrated, digital illustration, clear composition, expressive subjects, even lighting, detailed texture, no text`

**Manual prompt override — Headman Tetsuo**

Positive: `Japanese, Mid 60s headman in a brown hemp haori, standing by a sealed door`

Negative: `extra limbs`

This override replaces the generated positive and negative. No studio framing, style wording, or other compiled identity fields are merged into it; only an absent ethnicity may be prefixed. This is intentional existing behavior to preserve, and V2 must not silently rewrite an override.

**Environment reference — village lane**

Positive: `A stone lane between wooden houses, moss on the walls, Thatched wooden houses, Stone lanterns, fallen leaves, Late afternoon, Muted ochre and grey, empty location, no people, wide establishing view, Illustrated, digital illustration, clear composition, even lighting, detailed texture, no text`

**Object reference — Paper Lantern**

Positive: `Paper Lantern, A paper lantern with a bamboo frame, glowing from inside, Washi paper, bamboo, Cream and rust, only the object, entire object in frame, plain studio background, Illustrated, digital illustration, clear composition, even lighting, detailed texture, no text`

“Held in one hand” (relative scale) is omitted by the object field allowlist. Object installation context therefore does not override the isolated studio composition; scene artwork still carries its location context.

### Appearance-state diagnostic

The existing temporal filter only removes clauses matching five cue phrases. A controlled synthetic input using the V2 plan’s own young/transformed example compiled to:

`Early 30s, Late 70s–80s after transformation, Youthful face, deep wrinkles after transformation, Black hair, white hair after transformation, one person, full body head to toe in frame, standing, neutral pose, plain studio background, Illustrated, digital illustration, clear composition, expressive subjects, even lighting, detailed texture, no text`

This is a concrete failure of state resolution: both appearances remain. The compiler does not know which state is intended for the reference. The same risk applies whenever contradictory visual facts are authored in separate clauses/fields; the current compiler does not perform semantic conflict detection.

### Native regression baseline

`tests/fixtures/reference-prompt-native.snapshot.json` stores 324 native reference outputs: 9 fixture categories × 18 rendering styles × SDXL and Animagine XL. `tests/reference-prompt-profiles.test.mjs` checks those outputs. The existing project record says the pre-refactor snapshot had zero differences after the reference compiler change. It includes character, face, manual prompt, long description, visible text, village environment, empty environment fields, lantern object and photograph-object cases. It does **not** include a transformed-character/state-selection case.

For later shared-prompt changes, this is the current byte-level native baseline. The audit did not modify it or rerun the test. Full-frame native prompts do not have an equivalent persisted complete output snapshot today; add one before changing shared full-frame prompt behavior in a later approved phase.

### Full-frame image prompts

`planAssets()` builds each full-frame visual through `compileFullFrameVisual()`. Native generation uses its normal budget; an external version is compiled separately with an unlimited budget and stored beside the plan. The native image-generation engine later applies checkpoint-specific formatting, including Animagine tags where appropriate. External retrieval uses the pre-checkpoint external prompt and does not add those implicit Animagine tags.

Representative exact fixture output (existing deterministic `forestPlan` sequence-control fixture, 9:16, Anime style):

**Opening frame — state 0**

Positive: `Visible subjects: Traveler, Current visual state: Traveler faces the trail, Framing: Full-body side view, Perspective: side profile, Single finished full-frame cinematic shot, not a reference sheet, Complete artwork direction: Forest journey: distant-forest, Camera direction: Tracking, Character identity if visible: Traveler; An adult traveler with an olive hood, russet wool coat, leather boots and warm lantern light.; Clothing: Olive hood and russet coat, Location appearance: Ancient forest; Ancient cedars, blue-green dusk, low mist and amber lantern glow., Preserve identity, established clothing, camera perspective, location and unaffected details; current state only., Shot continuity: Preserve rightward travel, pace, coat and lantern light., Project continuity: Preserve the coat and the orange lantern., Rendering style: Anime; anime artwork, expressive character design, clean linework, detailed backgrounds, Color palette: Deep teal, slate and amber, Lighting style: Moonlit backlight and amber lantern`

Negative: `photographic rendering, comic panels, storyboard grid, character sheet, expression sheet, collage, duplicate subjects, split screen, multiple views, lowres, watermark, deformed anatomy, unwanted text`

**Keyframe state 1 / state 2** use the same prompt structure and differ in the state phrase: `Traveler crosses the trail` / `Traveler reaches the clearing`. The external compiler repeats the relevant shot context and selected state; this sample distinguishes the state strings but does not itself describe the physical action progression or compare the changed composition with the prior frame.

In this fixture, native and external compiled positive/negative text are the same because the text fits the native budget. The plan uses `format: '9:16'`, but the copied prompt and external response do not expose that aspect ratio as a contract field. The client does not have the exact image dimensions from that prompt response.

### Video prompt baselines

The existing `openingCoverage()` and `keyframeCoverage()` functions are the timing source for both the copied video text and upload validation. The video route accepts `shot`, `opening`, and `keyframe` scopes where valid. It starts with the current frame’s external prompt, adds the required duration, derives a movement phrase from the current and next state descriptions, then adds framing and one-continuous-shot/no-cuts language.

Exact baseline from the same fixture (first shot 7 seconds; state 0 at 0s, state 1 at 2.4s, state 2 at 5s):

- **Entire shot (7s):** `Starting picture: [state 0 external prompt] Over 7 seconds, the picture moves from "Traveler faces the trail" to "Traveler reaches the clearing". Framing: Full-body side view. One continuous shot. No cuts.`
- **Opening interval (2.4s):** `Starting picture: [state 0 external prompt] Over 2.4 seconds, the picture moves from "Traveler faces the trail" to "Traveler crosses the trail". Framing: Full-body side view. One continuous shot. No cuts.`
- **Keyframe interval (2.6s):** `Starting picture: [state 1 external prompt] Over 2.6 seconds, the picture moves from "Traveler crosses the trail" to "Traveler reaches the clearing". Framing: Full-body side view. One continuous shot. No cuts.`

The bracketed starting-picture text above is shorthand for the full positive prompt shown in the opening-frame baseline, with the relevant state substituted. The actual response separately returns positive, negative, profile, coverage and timing. The fallback for an absent/deduced transition says the picture “stays in this pose with natural, subtle motion”; this may invent motion in a still shot. Current output does not explicitly structure multiple simultaneous subject motions, environmental actions, dialogue limitations, camera-only movement, or an exact ending composition.

Existing `tests/external-prompts.test.mjs` has six checks for determinism, keyframe prompts, shot/opening/keyframe coverage, refusal behavior and retaining long optional direction. It is not a complete native golden snapshot for full-frame prompts or a visual/artistic acceptance test.

## Copying, references, and context limitations

- Reference prompt inspector copies its returned positive and negative text. Full-frame quick copy similarly copies the returned prompt (and negative text). Video copy returns generated text and coverage status. Clipboard copying does not attach files.
- The “View Prompt & Attachments” path obtains library references associated with the picture and displays thumbnails. The response identifies those references but does not define a V2 attachment manifest with exact approved version, role, deterministic filename, inclusion rationale, or per-attachment download.
- No unified profile selector, temporary prompt editor/restore action, batch download, or generator-aware negative-instruction presentation exists in the current copy interface.
- Prompt responses omit the actual project aspect ratio. `planAssets()` knows the selected `format` when it plans an asset, and it affects dimensions/fingerprints, but that does not currently flow into the external prompt result.
- Saved reference prompt overrides and temporary image-inspector corrections are different sources: only the saved reference override participates in reference prompt retrieval, while temporary full-frame corrections affect their dispatch request and do not mutate approved plan data.
- `sequence.positive` is included by the current full-frame resolver only in certain fallback conditions (for example, a static frame without shot description, or animated frame without a state). A normal animated state prompt can be based on state/shot context without incorporating that authored sequence-level positive. This is existing resolver behavior and should be evaluated as a context-source contract before formatter design, without changing native resolution implicitly.

## Proposed implementation contracts for review

These are proposed boundaries for Phase 1 and later; none are implemented in Phase 0.

1. **Separate formatting from planning.** The external compiler should be a deterministic formatter over already-resolved approved project context. It should not become a second creative planner or duplicate the reference selector, asset planner, timing evaluator, or asset lifecycle.
2. **Keep native behavior isolated.** Capture native reference snapshots (already present) and exact full-frame native compiler outputs before any shared compiler edits. External formatting should not route through native model/token-budget formatting. Native SDXL and Animagine outputs must remain byte-identical for equal inputs.
3. **Resolve a context contract before templates.** Inputs should identify source asset/shot/state, requested image/video scope, effective approved style and authored instructions, saved manual overrides, real aspect ratio, and existing timing coverage. Keep provenance for defaults versus approved directions.
4. **No inferred appearance or movement.** Use structured approved appearance state when available. If reference state is ambiguous, return a corrective warning or ask for an explicit state selection; do not merge contradictory age/hair/appearance clauses or select one by heuristic. For video, only describe authored/structured movement; preserve intentional stillness and warn where the plan lacks action details rather than adding motion.
5. **Keep override semantics explicit.** Preserve saved manual prompt text as authored. Do not silently augment or rewrite it. The UI/compiler may identify missing context and offer a separate explicit restore/compiled option. Temporary edits must remain local to the prompt workspace and never alter project approvals/data.
6. **Use existing style authority.** Support all 18 registry styles from `rendering-styles.ts`; retain the selected style and compatible registry guidance. Keep defaults distinguishable from explicit approved direction. Never coerce Illustrated to Anime, Painterly, or Photorealistic.
7. **Make image templates asset-specific.** Character, face, environment and isolated-object references have different fields/framing/exclusions. Apply subject-specific quality requirements only to relevant subjects. Preserve the rule that scene installation context does not turn an isolated object reference into an environment scene.
8. **Keyframe prompts describe one visible instant.** Use the exact scheduled visual state, approved aspect ratio, existing framing and appropriate continuity references. State changes only when supported by approved neighboring state data. Do not invent intermediate poses or movement.
9. **Video reuses timing and coverage.** Reuse opening/keyframe/shot coverage resolvers and make duration exactly match validated interval duration. Structure start, authored action progression, environment/camera motion when specified, ending state and continuity. No generic motion fallback for a planned still.
10. **Treat attachments as an auditable manifest.** Reuse current shot-aware reference selection. Include only available appropriate approved versions by default; identify each attachment’s exact asset/version, status, subject, role, filename and reason. Keep attachment download separate from clipboard claims and let a user explicitly choose any non-default inclusion.
11. **Profiles change presentation only.** Universal is the initial default. Optional profiles must be formatting maps; they cannot change facts, identity, movement or creative direction. Verify current provider syntax/capabilities before adding special parameters. No external API calls are needed or permitted for compilation.
12. **Use deterministic diagnostics.** Distinguish blocking ambiguity from review warnings and informational notes. Do not silently repair semantic conflicts; include an actionable source field/state where possible. Avoid blocking copy for issues that can be accurately disclosed.

## Phase 0 review gate

Please review and approve the source findings, current baseline examples, and proposed implementation contracts before Phase 1. In particular, confirm whether the next phase should only create compiler interfaces/context contracts, or include the first deterministic image templates. Appearance-state persistence would require separate additive schema review if the existing per-shot `subjectStates` cannot answer reference-state selection.

No implementation, UI changes, schema changes, generation, or Phase 1 work has started.
