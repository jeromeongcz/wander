# Prompt Engineering V3 — Phase 13 comparison preparation

## Status

**Preparation complete; controlled image generation and artistic acceptance have not run.** This PR contains offline prompt pairs and a run protocol only. No ComfyUI request, image inference, new model, or screenshot was produced. The V3 plan requires separate explicit authorization for live generation.

## Offline prompt pairs

`benchmarks/prompt-engineering-v3/prompt-pairs.json` records exact positive and negative prompt strings from:

- Baseline: `c47cf85`, the initial Phase 0 source baseline.
- Candidate: `9f5c15e`, Phase 12 merged V3 compiler.

Included synthetic regression fixtures are Sato Ren arrival, Grandmother Shige face, Village Lane environment, and Paper Lantern object, all using the SDXL profile and Photorealistic style. These records establish what text would be compared; they do not establish artwork quality or production-plan fidelity.

## Required cases and availability

| Case | Current source in this checkout | Status |
|---|---|---|
| Grandmother Shige | Generic face reference regression fixture, authored age and facial fields | Prompt pair prepared; no approved artwork or actual generation result |
| Sato Ren arrival | Generic reference regression fixture | Prompt pair prepared; no approved artwork or actual generation result |
| Sato Ren transformed | No approved transformed appearance fixture or project plan | Blocked; do not author or infer a substitute |
| Underground Cellar | No matching approved location/state plan in the checkout | Blocked; do not invent occupancy or lighting |
| Shimenawa Ropes | No matching approved object plan/artwork in the checkout | Blocked; do not invent components or construction |
| Broader unrelated genre/style cases | Generic compiler test fixtures exist, but no approved artwork | Prompt tests only; add to visual acceptance only when valid source assets exist |

The approved project fixtures and their approved source images are required to satisfy the full comparison matrix. Do not silently substitute similarly named synthetic fixture data for those approved plans.

## Controlled comparison protocol (not executed)

For each case and checkpoint, create a baseline and V3 candidate with the same:

- Exact approved identity, appearance/visual state, reference image versions and reference-conditioning values.
- Checkpoint filename/version and license, workflow, sampler, scheduler, steps, CFG, dimensions, seed, denoise and relevant conditioning.
- Generation order and host state; use sequential generation on the Mac mini M1 and do not overlap image inference with video rendering.

Change only the compiler output. Store both request payloads, prompt/compiler versions, settings, source asset IDs/versions, seed, generated images, wall time and observed memory measurements. If a setting or reference is unavailable for either side, record that pair as non-comparable rather than changing only one side.

Blind-review the paired images in randomized order. Score identity, appearance state, facial readability, clothing, composition, required content, occupancy, lighting, style, object construction, continuity and artifacts independently on a fixed 1–5 scale, with written evidence per score. Record disagreements and inconclusive cases; automated tests do not establish artistic improvement.

Before any request, inspect the installed ComfyUI/checkpoint and current system memory. Use only already installed models. No model downloads, automatic generation batches, retry loops, or unapproved costs. Stop at the user's established memory-pressure warning threshold. This checkout has no measured M1 process/MPS threshold, so it must be supplied or confirmed before a run; the older system-free-RAM observation in `benchmarks/image-generation-v2/README.md` is not a process/MPS threshold.

## Gate

Phase 13's image-quality evidence remains **pending**. Phases 14–18 expand the compiler to more native artwork/regeneration paths; the roadmap requires controlled comparison results to be reviewed before that expansion. No live generation was authorized by the broad implementation instruction because the plan specifically requires separate authorization for image-generation tests.
