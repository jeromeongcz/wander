# External Prompt Compiler V2 architecture

Status: Phases 1–3 implemented on `feature/external-prompt-v2-p1-3`. See [image templates](EXTERNAL-PROMPT-V2-TEMPLATES.md) and [verification limits](EXTERNAL-PROMPT-V2-VERIFICATION.md). Full-frame/video integration, attachment manifests, profiles and the unified prompt workspace remain later phases.

## Boundary

The external compiler formats already resolved project information. It does not plan creative content, resolve shot timing, choose references, modify approvals, or call a model/provider. Existing approved project data, asset planning and style registry remain authoritative. Native SDXL, Animagine XL and ComfyUI compilation remain on their existing paths.

## Package

`app/shared/external-prompts/` is the public deterministic formatter boundary:

- `types.ts` defines asset kinds, the universal profile, warning/attachment records, input sections and the result contract.
- `context.ts` normalizes formatting-only whitespace and removes empty sections. It preserves authored text and does not impose a word or character limit.
- `styles.ts` resolves the existing rendering-style registry, keeps registry guidance separate from explicitly approved project direction, filters people-specific phrases for person-free assets, and preserves unknown historical styles with a warning.
- `index.ts` exports `compileExternalPrompt()` and `externalPromptCompilerVersion`.

The compiler returns the complete positive prompt, a separate negative-instructions string, asset type, universal profile, style name, authoritative aspect ratio when supplied, optional resolved duration, attachment manifest, warnings, version and manual-override state. `positive`/`negative` aliases are retained for the current copy API while downstream routes transition.

The interface allows a null aspect ratio when the caller has no authoritative value. It does not fabricate duration or attachments. Manual text bypasses templates and exclusions and is preserved exactly, including the separate negative instructions.

## Style direction (Phase 2)

`styles.ts` resolves the selected name through the shared `rendering-styles.ts` registry. Registry guidance and exclusions are copied as registry defaults and retain the registry version. Optional approved project direction is labeled separately. For subject-free references, the shared resolver filters people-specific phrases. An unknown historical style remains named as saved, receives no substitute style language, and returns a review warning. This formatter does not convert one style to another or add style traits absent from the registry or approved project direction.

## Determinism and compatibility

Given identical input, the compiler returns identical output. It performs no network request and mutates no project data. The base native snapshot remains the regression guard: `tests/reference-prompt-profiles.test.mjs` compares all saved native reference outputs across the registry styles and SDXL/Animagine XL. The new compiler currently has a separate unit test; it does not yet replace the copied-reference endpoint.

## Planned extensions

Later phases may add state selection, approved attachments, full-frame prompts, video scopes, profiles and UI; each must reuse the existing plan and lifecycle systems.
