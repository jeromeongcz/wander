# External Prompt Compiler V2 architecture

Status: Phases 1–3 merged in PR #146; Phases 4–6 implemented on `feature/external-prompt-v2-p4-6`. See [image templates](EXTERNAL-PROMPT-V2-TEMPLATES.md), [Phase 4–6 evidence](EXTERNAL-PROMPT-V2-PHASE4-6.md) and [verification limits](EXTERNAL-PROMPT-V2-VERIFICATION.md). Video V2, profiles, deterministic validation and the unified prompt workspace remain later phases.

## Boundary

The external compiler formats already resolved project information. It does not plan creative content, resolve shot timing, choose references, modify approvals, or call a model/provider. Existing approved project data, asset planning and style registry remain authoritative. Native SDXL, Animagine XL and ComfyUI compilation remain on their existing paths.

## Package

`app/shared/external-prompts/` is the public deterministic formatter boundary:

- `types.ts` defines asset kinds, the universal profile, warning/attachment records, input sections and the result contract.
- `context.ts` normalizes formatting-only whitespace and removes empty sections. It preserves authored text and does not impose a word or character limit.
- `styles.ts` resolves the existing rendering-style registry, keeps registry guidance separate from explicitly approved project direction, filters people-specific phrases for person-free assets, and preserves unknown historical styles with a warning.
- `index.ts` exports `compileExternalPrompt()` and `externalPromptCompilerVersion`.
- `appearance.ts` filters base character fields only when an existing explicit per-shot appearance/clothing override replaces them; it never saves or infers a state.
- `frame.ts` formats the authoritative resolved full-frame visual specification and scheduled state as opening/keyframe external prompts.

The compiler returns the complete positive prompt, a separate negative-instructions string, asset type, universal profile, style name, authoritative aspect ratio when supplied, optional resolved duration, attachment manifest, warnings, version and manual-override state. `positive`/`negative` aliases are retained for the current copy API while downstream routes transition.

The interface allows a null aspect ratio when the caller has no authoritative value. It does not fabricate duration or attachments. Manual text bypasses templates and exclusions and is preserved exactly, including the separate negative instructions.

## Style direction (Phase 2)

`styles.ts` resolves the selected name through the shared `rendering-styles.ts` registry. Registry guidance and exclusions are copied as registry defaults and retain the registry version. Optional approved project direction is labeled separately. For subject-free references, the shared resolver filters people-specific phrases. An unknown historical style remains named as saved, receives no substitute style language, and returns a review warning. This formatter does not convert one style to another or add style traits absent from the registry or approved project direction.

## Determinism and compatibility

Given identical input, the compiler returns identical output. It performs no network request and mutates no project data. The base native snapshot remains the regression guard: `tests/reference-prompt-profiles.test.mjs` compares all saved native reference outputs across the registry styles and SDXL/Animagine XL. The external reference, full-frame prompt and attachment-manifest paths are connected to existing copy surfaces; the populated manifest download flow is not yet verified in a browser.

## Planned extensions

Phase 4–6 reuse existing per-shot appearance overrides, the full-frame planner and shot-aware reference IDs. Explicit reference-state selection is available through the prompt endpoint using an existing sequence/occurrence ID; a UI picker is deferred to Phase 9. Later work may add video scopes, generator profiles, validation and the unified prompt workspace, reusing the current timing and asset lifecycle systems.
