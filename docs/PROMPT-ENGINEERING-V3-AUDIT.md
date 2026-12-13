# Unified Prompt Engineering V3 — Phase 0 Source Audit

Status: **Prepared for review. Read-only application audit; no application code or production project data changed.**

Audit base: `87739ff` (approved `main`, merge of PR #154), in branch `feature/unified-prompt-engineering-v3`.

## Scope and evidence limits

The audit inspected project instructions and the current prompt, planning, reference, generation-recipe, workflow, regeneration, external-copy, style and UI integration sources. The named sample assets/story plans are not all present in this checkout. Results below distinguish committed fixtures from absent project-specific material. No live ComfyUI generation, AI-provider request, model download, external API, or image/video rendering was used. A local mock ComfyUI was used only for the targeted automated tests and one deterministic synthetic full-frame inspection; it recorded zero generation submissions.

The complete 12 supplied image samples and a complete “Guest House Interior” plan/output were not found. Of the V3 named cases, current committed fixtures cover partial data for Village Lane, Grandmother Shige, Sato Ren, Paper Lantern, and the walking staff only as a mention in Sato Ren’s description. No matching approved project fixtures were found for Guest House Interior, Shrine Clearing, Underground Cellar, Grandfather Taro, Ancient Trapdoor, Shimenawa Ropes, or Shrine Lantern. Search of `tests/fixtures`, `benchmarks`, and `docs` found no Shrine Clearing, Underground Cellar, Grandfather Taro, Ancient Trapdoor, Shimenawa Ropes, or Shrine Lantern source fixture. Names appearing in prior audit prose do not constitute the missing source plans or supplied artwork.

## Existing architecture

```mermaid
flowchart TD
  A[Creative Studio approved plan and identity data] --> B[Asset requirements / planAssets]
  A --> C[Sequence planner and visual-state occurrences]
  B --> D[Native referencePromptPlan]
  C --> E[resolveFullFrameVisual / compileFullFrameVisual]
  D --> F[Image generation engine resolveItems]
  E --> F
  F --> G[checkpoint routing and native checkpoint formatting]
  G --> H[generation recipe: editable and dispatched prompts]
  H --> I[buildWorkflow: CLIPTextEncode positive and negative]
  I --> J[ComfyUI submit]
  H --> K[Actual ComfyUI Prompt / inspection display]
  D --> L[External reference formatter]
  E --> M[External frame formatter]
  C --> N[External video formatter + existing coverage resolver]
  O[Saved recipe and dispatch evidence] --> P[retry / historical generation evidence]
```

The current system is not a single semantic visual engine. It has separate reference and complete-frame compilers, then checkpoint formatting/protection and workflow construction. External image/video formatters are separate deterministic presentation paths. The V2.2 Actual ComfyUI Prompt route is correctly linked to the native request resolver for its displayed strings.

## Compiler and dispatch lifecycle

### Reference artwork

Creative Studio persists the approved plan and identity data. The asset requirement service synchronizes character, environment, object and face requirements. `itemFor()` builds a native reference item; `requirementPrompt()` obtains the canonical identity fields and calls `referencePromptPlan()`. `resolveItems()` selects the effective checkpoint from installed compatible checkpoints, resolves project visual settings and regenerates the native requirement prompt for that model. It applies style protection and builds the generation recipe. At dispatch, `buildWorkflow()` places the dispatched positive and negative strings into the `CLIPTextEncode` nodes (`workflow.mjs:31-38`), and the same serialized workflow is recorded as dispatch evidence.

Reference source: [engine.mjs](../app/server/imagegen/engine.mjs#L478), [reference-prompt.ts](../app/shared/reference-prompt.ts#L42), [generation-recipe.ts](../app/shared/generation-recipe.ts#L1), [workflow.mjs](../app/server/imagegen/workflow.mjs#L31).

### Opening frames and keyframes

`planAssets()` derives frame rows and full-frame context from approved scene/shot/sequence/identity/style data. It derives a stable state occurrence ID, applies the matching `stateDirection`, resolves visible subjects, and builds native and unlimited-external representations through `compileFullFrameVisual()`. `inspectGeneration` selects the requested opening/keyframe occurrence; `sequenceItems()` applies selected checkpoint, project generation settings, reference selection/conditioning, source image/pose, size, sampling values and any explicit correction. `resolveItems()` formats and protects the native prompt, resolves its recipe, and returns an inspection receipt without dispatch. Generation later validates the receipt and recipe, then `runJob()` builds and submits the workflow. The exact `recipe.dispatched` strings are compared against `CLIPTextEncode` by `tests/actual-comfyui-prompt.test.mjs`.

Sources: [assets.mjs](../app/server/sequence/assets.mjs#L59), [visual-spec.mjs](../app/server/sequence/visual-spec.mjs#L13), [sequences.ts](../app/shared/sequences.ts#L21), [production.mjs](../app/server/sequence/production.mjs#L880), [engine.mjs](../app/server/imagegen/engine.mjs#L1189), [actual-comfyui-prompt.test.mjs](../tests/actual-comfyui-prompt.test.mjs).

### External prompts and current user entry points

Reference external prompts run through `externalPrompt()` → `compileExternalReferenceImage()` → `profileExternalPrompt()`. Frame external prompts consume the same planned frame context and `compileExternalFrameImage()`. Video prompts use existing `openingCoverage()`, `keyframeCoverage()`, and shot coverage resolution before `compileExternalVideo()`. The unified workspace in `app/client/external-prompt-workspace.tsx` loads either external or Actual ComfyUI prompt data. The reference route and sequence inspector endpoint are registered in `app/server/index.mjs:718-724` and `:583-588`.

The user-visible native generation inspection/correction surface is separate from the external prompt workspace and must remain available. Client entry points include `app/client/imagegen-inspector.tsx` and `app/client/sequence-production.tsx`; native image generation routes include `/imagegen/plan`, `/imagegen/batch`, `/sequences/inspect-generation`, and `/sequences`.

## Compiler entry-point inventory

| Entry point | Input / resolver | Native output or side effect |
|---|---|---|
| Reference requirement planning and inspection | asset requirement → `itemFor` → `requirementPrompt` → `resolveItems` | Editable prompt, protected dispatched prompt, `generationRecipe`; saved in inspection record, not yet generated. |
| Reference batch generation | `imagegen/batch` with inspection ID | Revalidates signature and resolved recipe, then queues exact inspected items. |
| Single typed image generation | `imagegen/prompt` and `imagegen/generate` | Uses typed authored prompt, then native `resolveItems`/style protection and workflow builder. |
| Full-frame opening/keyframe planning | `planAssets` → `compileFullFrameVisual` | Native visual-spec prompt and negative; stable occurrence and fingerprint data. |
| Full-frame prompt inspection | `sequences/inspect-generation` → `sequenceItems` → `resolveItems` | Exact resolved recipe and inspection receipt, no workflow submission. |
| Opening/keyframe generation | `sequences` route → `generateSequences` → `startJob` | Rechecks revision/receipt; dispatches the inspected native workflow. |
| Generate another / regenerate | Same reference/frame generation flow with chosen intent/overrides/corrections | New candidate; prior approved artwork remains protected. Corrections may be explicit whole-prompt inputs or structured correction assembly. |
| Retry failed/interrupted job | `imagegen.retryJob` | Uses saved items and seed/settings, verifies current dependencies/recipe, rejects stale recipe, resubmits only retryable work. |
| Structured motion correction | sequence route constructs from current `resolvedSpecification` with `assembleCorrection` | Rebuilds current frame prompt with explicit correction; does not run a provider call. |
| AI-assisted artwork correction | existing artwork-review provider workflow, then explicit user-approved regeneration prompt | Provider suggestion is a separate authored input; generation remains an explicit operation. |
| Actual ComfyUI Prompt, reference | `GET /asset-list/:id/actual-comfyui-prompt` → same `itemFor` + `resolveItems` → `recipe.dispatched` | Read-only resolver; obtains local checkpoint/capability metadata, makes no image-generation request. |
| Actual ComfyUI Prompt, opening/keyframe | `POST /sequences/inspect-generation` scoped to frame | Same final native resolution as generation inspection; no submission. |
| External image/video copy | reference/frame/video endpoint → external compiler/profile | Deterministic copy data only; not dispatched to ComfyUI. |
| Historical generation evidence | saved `generationRecipe`, dispatch evidence, and serialized workflow in result metadata | Retains historical dispatched text/settings; do not rewrite records in V3. |

## Confirmed source findings

| Finding | Current evidence | Assessment |
|---|---|---|
| Reference composition is fixed by category | `reference-prompt.ts:18-27` hardcodes full-body neutral studio, empty no-people environment, and isolated object framing/exclusions. | Confirmed. It cannot represent authored occupancy or installed/compound/emissive/elongated object policy as structured composition. |
| Environment occupancy is contradictory by default | Reference positive adds `empty location, no people` and negative excludes people/characters/figures (`reference-prompt.ts:19-26`). Legacy `compileImagePrompt` similarly uses `environment only, no people` (`image-generation-v2.ts:41,52`). | Confirmed. A populated environment can conflict with the defaults. |
| Object negatives can exclude required structure | Object exclusions include `multiple objects` and “only the object” (`reference-prompt.ts:21,26`). | Confirmed for compound objects represented as required components; the compiler has no component-aware exception. |
| Lighting defaults are unconditional in references and legacy image compilation | `reference-prompt.ts:46,52` adds `even lighting, detailed texture`; `image-generation-v2.ts:45,67` adds `consistent lighting, detailed texture, no text`. | Confirmed. Authored lighting may coexist with generic, conflicting lighting cues. Complete-frame V10 has authored lighting fields/overrides but no dedicated shared lighting resolver. |
| Reference word-budget ordering is heuristic | Fixed `wordBudget=120`, field order, clause-splitting and omission loop (`reference-prompt.ts:5,11-16,63-76`). | Confirmed. No semantic importance/provenance or omission diagnostics beyond omitted field labels. |
| Temporal filtering is keyword-based rather than state resolution | `reference-prompt.ts:32-40,69-76` only filters a few temporal words/phrases. | Confirmed. It does not resolve an active identity state. Native reference `requirementPrompt()` passes identity fields and requirement text but not per-shot state (`engine.mjs:478-487`). External reference flow has a separate state-options resolver (`engine.mjs:490-515`). |
| Complete-frame data is richer but still prose-based at compilation | `sequences.ts:21-30` has structured `subjectStates` and state directions; `visual-spec.mjs:41-57` resolves selected state, visibility, style and continuity. Yet values are flattened into labeled fragments and negatives are assembled from static compatible-looking lists (`visual-spec.mjs:71-88`). | Confirmed. The compiler preserves useful scope/provenance at resolution but does not perform general semantic normalization or compatible positive/negative validation. |
| Reference style formatting is shallow for model-specific behavior | `reference-prompt.ts:42-47,53,86-93,102-110` uses common descriptive text and adds `masterpiece, best quality` for Animagine; full-frame gets `formatCheckpointPrompt()` after model routing (`visual-spec.mjs:179-189`). | Confirmed. Both paths are deterministic; actual checkpoint behavior and artistic gain have not been established by these code facts. |
| Actual native prompt is routed through authoritative recipe | `engine.mjs:556-577` returns `recipe.dispatched`; `workflow.mjs:31-38` consumes positive/negative; parity tests assert equality. | Confirmed and must be preserved. Prompt inspection calls checkpoint/capability metadata endpoints through local Comfy client; it does not submit a generation. |
| Retry preserves recorded request and refuses changes rather than recompiling silently | `engine.mjs:1135-1160`, `assertRecipeCurrent()` at `:333-356`, and retry checks at `:1079-1089`. | Confirmed. This is a deliberate historical/current-recipe separation, not a prompt-compilation bypass. New retries revalidate against current resolver and are refused if incompatible. |
| Compiler changes affect fingerprints/approvals | `planAssets()` fingerprints include the effective compiled positive/negative, style, format, refs and occurrence (`assets.mjs:121-159`); shot approval is based on compiled shot signature (`production.mjs:1340-1366`). | Confirmed. Versioning/rollout must be explicit and should avoid broad unrelated approval invalidation. |

## Current baseline prompt outputs

### Native reference golden fixture

`tests/fixtures/reference-prompt-cases.json` has 162 authored deterministic cases; `tests/fixtures/reference-prompt-native.snapshot.json` has 324 outputs (162 × SDXL/Animagine XL). The currently run `reference-prompt-profiles` test compares all outputs byte-for-byte. Selected current SDXL, Illustrated outputs follow; the complete exact fixture remains the source of truth.

**Sato Ren / character-basic**

Positive: `Japanese, East Asian, Early 30s, Narrow face, dark almond eyes, clean-shaven with light stubble, Faded indigo cotton work jacket over a grey shirt, dark trousers, straw sandals, Illustrated, digital illustration, clear composition, expressive subjects, Shoulder-length black hair tied back, Lean, medium build, one person, full body head to toe in frame, standing, neutral pose, plain studio background, warm dusk light, even lighting, detailed texture, no text`

Negative: `unwanted photographic rendering, multiple people, duplicate person, character sheet, multiple views, cropped body, scenery, deformed anatomy, extra fingers, collage, comic panels, lowres, watermark, text, blurry`

**Grandmother Shige / face reference**

Positive: `Late 70s, Round face, deep nasolabial lines, heavy-lidded eyes, The elderly woman who welcomes the traveler, one person, head and shoulders portrait, front view, face clearly visible, plain studio background, Illustrated, digital illustration, clear composition, expressive subjects, even lighting, detailed texture, no text`

Negative: `unwanted photographic rendering, multiple people, duplicate person, character sheet, multiple views, full body, hidden face, scenery, deformed eyes, collage, comic panels, lowres, watermark, text, blurry`

**Village lane / environment reference**

Positive: `A stone lane between wooden houses, moss on the walls, Thatched wooden houses, Stone lanterns, fallen leaves, Late afternoon, Muted ochre and grey, empty location, no people, wide establishing view, Illustrated, digital illustration, clear composition, even lighting, detailed texture, no text`

Negative: `unwanted photographic rendering, people, person, character, figure, split screen, multiple views, collage, comic panels, lowres, watermark, text, blurry`

**Paper Lantern / object reference**

Positive: `Paper Lantern, A paper lantern with a bamboo frame, glowing from inside, Washi paper, bamboo, Cream and rust, only the object, entire object in frame, plain studio background, Illustrated, digital illustration, clear composition, even lighting, detailed texture, no text`

Negative: `unwanted photographic rendering, person, people, hands, fingers, face, holding, room, scenery, multiple objects, collage, comic panels, lowres, watermark, text, blurry`

These examples demonstrate the default conflicts described above. They are generic committed reference test data, not the missing approved “Village Lane” or “Paper Lantern” story plans. The identity snapshot includes no transformed Sato Ren state; no current native reference test establishes state-specific reference fidelity.

### Current native opening/keyframe outputs from a synthetic regression fixture

To establish a current complete-frame baseline without project artwork, a temporary project was built from `benchmarks/sequence-v3/plan.mjs` through `tests/helpers/sequence-control-fixture.mjs`, with Anime style, a full-frame animated shot, and a mock ComfyUI. A read-only frame inspection returned zero submissions. The fixture is a generic forest/traveler test case, not a supplied production sample.

**Opening — `Traveler faces the trail`**

Positive: `Current visual state: Traveler faces the trail, Complete artwork direction: Forest journey: distant-forest, Visible subjects: Traveler, Framing: Full-body side view, Rendering style: Anime; anime artwork, expressive character design, clean linework, detailed backgrounds, Character identity if visible: Traveler; An adult traveler with an olive hood, russet wool coat, leather boots and warm lantern light.; Clothing: Olive hood and russet coat, Location appearance: Ancient forest; Ancient cedars, blue-green dusk, low mist and amber lantern glow., Perspective: side profile, Single finished full-frame cinematic shot, not a reference sheet, Camera direction: Tracking, Preserve identity, established clothing, camera perspective, location and unaffected details; current state only., Shot continuity: Preserve rightward travel, pace, coat and lantern light, Project continuity: Preserve the coat and the orange lantern., Color palette: Deep teal, slate and amber, Lighting style: Moonlit backlight and amber lantern, masterpiece, best quality`

Negative: `photographic rendering, comic panels, storyboard grid, character sheet, expression sheet, collage, duplicate subjects, split screen, multiple views, lowres, watermark, deformed anatomy, unwanted text`

**Keyframe 1 — `Traveler crosses the trail`**

Positive: `Current visual state: Traveler crosses the trail, Complete artwork direction: Forest journey: distant-forest, Visible subjects: Traveler, Framing: Full-body side view, Rendering style: Anime; anime artwork, expressive character design, clean linework, detailed backgrounds, Character identity if visible: Traveler; An adult traveler with an olive hood, russet wool coat, leather boots and warm lantern light.; Clothing: Olive hood and russet coat, Location appearance: Ancient forest; Ancient cedars, blue-green dusk, low mist and amber lantern glow., Perspective: side profile, Single finished full-frame cinematic shot, not a reference sheet, Camera direction: Tracking, Preserve identity, established clothing, camera perspective, location and unaffected details; current state only., Shot continuity: Preserve rightward travel, pace, coat and lantern light, Project continuity: Preserve the coat and the orange lantern., Color palette: Deep teal, slate and amber, Lighting style: Moonlit backlight and amber lantern, masterpiece, best quality`

Negative: `photographic rendering, comic panels, storyboard grid, character sheet, expression sheet, collage, duplicate subjects, split screen, multiple views, lowres, watermark, deformed anatomy, unwanted text`

The state description differs, while other resolved fields repeat. This demonstrates the current string output, not that the image result expresses a distinct visible state. No full-frame golden snapshot file exists; the exact outputs above are newly captured from the temporary deterministic test fixture and can serve as review evidence, not as an approved project baseline.

### External copy baseline

External reference prompts use `compileExternalReferenceImage()` and frame prompts use `compileExternalFrameImage()` with shared planned state data. External video uses coverage resolvers then a video formatter. V2.2 tests cover representative compiler/profile behavior and exact Actual ComfyUI Prompt parity. No live external-provider syntax or artistic quality comparison was made. The project-specific external prompt for “Guest House Interior” is unavailable, so its prompt is not claimed as captured.

## Existing automated test evidence

Executed on Node `v24.22.3`, against `87739ff`, with local fixtures only:

```text
node --test tests/reference-prompt-profiles.test.mjs \
  tests/actual-comfyui-prompt.test.mjs \
  tests/external-prompts.test.mjs \
  tests/external-prompt-frame.test.mjs \
  tests/generation-recipe.test.mjs \
  tests/regeneration-reliability.test.mjs \
  tests/regeneration-matrix.test.mjs

52 passed, 0 failed, 0 skipped
```

This includes 324 exact native reference snapshot comparisons, native reference/opening/keyframe workflow parity, Animagine routing/manual override coverage, external frame/video behavior, 18 style routing checks, saved recipe evidence, and regeneration/retry checks. The full repository suite, typecheck, production build, browser suite and live ComfyUI were not run for Phase 0. Prior project CI baseline failures are recorded in `PROGRESS.md`; this targeted run did not exercise CI or those known failures.

## Proposed semantic context contract

Implement as an in-process typed value resolved from existing approved plan/identity/state structures. It is not a second plan, database, service, selector or lifecycle. Each included requirement should carry source provenance and status so formatters do not have to guess.

Illustrative TypeScript contract (field names are for review, not an approved API):

```ts
type DetailStatus = 'required' | 'optional' | 'unresolved';
type SourceScope = 'project' | 'identity' | 'scene' | 'shot' | 'sequence' | 'state' | 'asset' | 'manual-prompt';
type VisualDetail<T = string> = {
  value: T;
  status: DetailStatus;
  source: { scope: SourceScope; id?: string; field?: string };
  authored: boolean;
};
type ResolvedVisualContext = {
  contractVersion: 1;
  asset: { type: string; id?: string; name: string; purpose: string };
  state: { sequenceId?: string; occurrenceId?: string; description?: VisualDetail; index?: number; count?: number };
  subjects: Array<{
    identityId: string;
    name: string;
    kind: 'character' | 'environment' | 'object' | 'other';
    canonical: Record<string, VisualDetail>;
    activeAppearance: Record<string, VisualDetail>;
    visibility: VisualDetail<'visible' | 'partially-visible' | 'concealed' | 'unspecified'>;
    placement?: VisualDetail;
    relationships: VisualDetail[];
  }>;
  composition: Record<string, VisualDetail>;
  lighting: Record<string, VisualDetail>;
  atmosphere: Record<string, VisualDetail>;
  style: { name: string; registryVersion: number; direction: Record<string, VisualDetail>; checkpoint?: string };
  constraints: { positive: VisualDetail[]; negative: VisualDetail[]; requiredText: VisualDetail[] };
  continuity: VisualDetail[];
  provenance: Array<{ field: string; source: SourceScope; id?: string; authored: boolean }>;
  ambiguities: Array<{ code: string; subjectId?: string; field?: string; source?: string; detail: string }>;
};
```

Review boundaries:

1. Adapters read approved plan/legacy structures and preserve the source; state resolution chooses only explicit active IDs/occurrences. An unresolved conflict remains a diagnostic, not a guess.
2. Semantic normalization is deterministic, scoped to a subject/state/field, and does not promote missing data to creative instruction.
3. Composition, occupancy, lighting, style, and visual constraints are resolved before model formatting. Native model assemblers consume the same context but remain distinct for SDXL and Animagine.
4. External formatters can consume relevant resolved context but cannot affect native prompt strings.
5. The native request resolver remains authoritative; its final dispatched strings are the Actual ComfyUI Prompt values.
6. Keep context ephemeral unless proven necessary to persist. If a schema extension later becomes necessary, it must be additive, optional, versioned, idempotent and separately reviewed.

## Backward compatibility and approval impact

No database migration is justified by this audit. Existing plan schema already has identity field maps, project/shot style direction, shot fields and per-state overrides (`creative-v2.ts:19-25`, `sequences.ts:21-44`). The adapter should support these versioned/legacy forms and leave approved plan JSON untouched. Missing semantic distinctions in legacy data should yield unresolved findings.

Current reference fingerprints and full-frame fingerprints include prompt/compiler-derived values. A future compiler change can therefore make affected reference requirements or frame approvals stale. Saved result metadata retains requested/effective style, prompt strings, generation recipe, actual checkpoint, workflow dispatch evidence and version (`engine.mjs:692-698`). V3 must preserve these historic records, add explicit compiler/version provenance for new outputs, and avoid changing approvals or recipes in place. A current compiler retry already checks saved dependencies and refuses a changed recipe; historical evidence remains reproducible.

No rollout default, migration, prompt rewrite, or approval invalidation is authorized in Phase 0.

## Candidate implementation file inventory after approval

Final scope remains subject to this review; do not treat it as permission to start a later phase.

| Responsibility | Candidate files |
|---|---|
| Creative source-data adapters and compatibility validation | `app/shared/creative-v2.ts`, `app/server/creative/schema.mjs`, relevant creative plan normalization/persistence modules |
| Shared semantic context types and resolver | New small `app/shared/visual-context.ts` or `app/shared/visual-context/` module; likely server adapter near `app/server/sequence/visual-spec.mjs` |
| Identity/appearance resolution | `app/shared/sequences.ts`, `app/shared/external-prompts/appearance.ts`, `app/server/imagegen/requirements.mjs`, `app/server/imagegen/engine.mjs`, `app/server/sequence/assets.mjs` |
| Composition, occupancy, visibility, object and lighting policies | resolver modules under `app/shared/visual-context/`; integration in `app/shared/reference-prompt.ts`, `app/shared/image-generation-v2.ts`, `app/server/sequence/visual-spec.mjs` |
| Rendering style resolution | Extend `app/shared/rendering-styles.ts`; preserve its ID/name registry and version semantics |
| Validation and prompt assembly | New shared deterministic semantic validation/SDXL/Animagine assemblers; integration at `app/server/imagegen/engine.mjs` and `app/server/sequence/visual-spec.mjs` |
| Existing Actual ComfyUI Prompt integration | `app/server/imagegen/engine.mjs`, `app/server/sequence/production.mjs`, `app/server/index.mjs`, `app/client/external-prompt-workspace.tsx`; preserve `app/server/imagegen/workflow.mjs` behavior |
| Regeneration and history | `app/server/imagegen/engine.mjs`, `app/server/sequence/production.mjs`, existing generation recipe/evidence modules |
| Regression fixtures and tests | `tests/fixtures/reference-prompt-*`, new diverse synthetic semantic fixtures, `tests/reference-prompt-profiles.test.mjs`, `tests/actual-comfyui-prompt.test.mjs`, generation, regeneration and browser suites |
| Verified documentation | The V3 roadmap and audit; later architecture, semantic context, style, model assembler, validation, benchmark and rollout docs only as their phase gates are reached |

Phase 0 did not modify any application file or test fixture.

## Phase 0 review gate

Review the confirmed findings, fixture limitations, semantic context contract and candidate implementation inventory. Phase 1 and subsequent work remain unstarted. No live generation is authorized. The supplied project samples are a blocking evidence gap for project-specific acceptance, but do not prevent implementation of generic deterministic contract tests after the audit itself is approved.
