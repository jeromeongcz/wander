# External Prompt V2.1 — Phase 0 Baseline Audit

**Baseline:** `e5aaf31121496c2da708eb012121c142d70e6962` (approved `main`, PR #149)
**Branch:** `feature/external-prompt-v2-1-p0`
**Scope:** Read-only source and behavior audit. No application code changed.

## Summary

The V2 compiler and shared `ExternalPromptWorkspace` are present, and the native prompt snapshot still passes. The main V2.1 work is to route every external prompt action through the workspace, correct its visual surfaces, and resolve compiler and reload/attachment issues without modifying the native compiler or approved project data.

The mandatory sample set is incomplete in the available workspace: the 12 supplied reference samples and the “Guest House Interior” external prompt were not found. Therefore those specific fixtures and expected outputs cannot yet be captured or asserted. Existing deterministic tests and fixtures are used as the available baseline; the missing materials remain a Phase 0 review blocker for accepting sample-specific contracts.

## Baseline verification

- `node --test tests/reference-prompt-profiles.test.mjs tests/external-prompt-image.test.mjs tests/external-prompt-v2-validation.test.mjs`: **19 passed, 0 failed**.
- The native snapshot test compared all recorded cases, styles and both SDXL/Animagine profiles byte-for-byte against `tests/fixtures/reference-prompt-native.snapshot.json`.
- The current fixture set includes reference cases and identity fixtures, external image/frame/video/profile/validation tests, attachment manifest tests and browser prompt tests. No live generator, provider API or ComfyUI generation was used.
- Existing V2 verification reports typecheck/build and focused prompt tests passing at merge. Browser/mobile behavior and populated attachment downloads were not verified there.
- Available local repository head and `origin/main` both resolved to `e5aaf31` before audit.

## Required inputs not found

Searches of the repository, workspace library files and `/tmp/codex-remote-attachments` found no 12 V2.1 reference sample images or expected prompt text, and no “Guest House Interior” external prompt fixture. The older V2 audit contains examples such as Sato Ren, Grandmother Shige, Headman Tetsuo, village lane and paper lantern, plus a forest sequence. The trapdoor tests mention a guest room, but are not the specified Guest House Interior fixture. These older examples are useful regressions, not substitutes for the requested samples.

To complete the mandatory fixture baseline, provide the 12 sample files and the exact Guest House Interior prompt and, if available, the approved plan/expected output that should govern it. Do not derive or invent the missing creative details.

## Observed current behavior and source map

### UI entry points

- `app/client/imagegen-inspector.tsx`: reference cards expose both **Copy prompt** and **Inspect & edit prompt**. The former fetches and writes directly to the clipboard. If clipboard access fails, it opens a second selectable-text popup. The latter opens `ExternalPromptWorkspace`.
- `app/client/sequence-production.tsx`: image/video quick-copy actions fetch and copy directly; successful copying reports a toast. The failure fallback opens the workspace but its profile reload callback returns prompt text without restoring attachment data. The separate `viewPrompt` path opens the workspace and loads attachments.
- Opening/keyframe menus include duplicate inspect items (“Inspect Image Prompt & Attachments”, “Inspect Opening Video Prompt”, “Inspect Keyframe Video Prompt”) beside Copy Image/Video items. The workspace is already a reusable component, but the routes do not consistently share loading/copy behavior.
- Sequence workspace `onCopied` closes the dialog after success. This prevents subsequent attachment downloads or additional copies in that same session.
- Native ComfyUI inspection and targeted correction are separate controls in the same reference inspector. The prompt inspector, final generation request, generation history/details and correction flow have distinct behavior and should remain intact.

### Popup appearance

`app/client/studio.css` styles `.external-prompt-dialog`, its header and mobile footer with `background:var(--panel); color:var(--text)`. Repository theme variables define `--surface`, `--surface-top`, `--control`, `--fg`, `--muted`, `--border`, `--bg`, and related tokens; `--panel` and `--text` are not defined. The browser baseline used a dark theme at 1280×900 and measured:

| Surface | Computed background |
| --- | --- |
| Dialog | `rgba(0, 0, 0, 0)` |
| Header | `rgba(0, 0, 0, 0)` |
| Content | `rgba(0, 0, 0, 0)` |
| Prompt editor | `rgb(17, 17, 29)` |
| Footer | `rgba(0, 0, 0, 0)` |

The dialog opacity is 1, but opacity does not make a transparent background opaque. Its measured desktop bounds were 760×724px at x=260, y=88. The backdrop is dimmed (`#07071299`). A baseline screenshot is saved as [EXTERNAL-PROMPT-V2.1-baseline-popup.png](EXTERNAL-PROMPT-V2.1-baseline-popup.png). This audit verified the dark desktop computed style; light/custom themes and tablet/mobile were not measured yet.

### Prompt formatting and creative context

- `app/shared/external-prompts/index.ts` builds an `Avoid` section from exclusions and separately forms `negativeInstructions` from draft negatives, registry exclusions and the same exclusions.
- `app/shared/external-prompts/profiles.ts` appends negative instructions as a second inline `Avoid` block for inline profiles. This can duplicate exclusions and produce repeated `Avoid` sections. Separate-negative profiles keep the exclusion text in the negative field.
- Manual positive/negative overrides intentionally bypass generated formatting. Preserve that behavior; do not silently rewrite user-authored text.
- The style registry name is used as the rendering-style field, with style direction in external output. V2.1 should keep registry metadata/provenance in Details and render actionable direction without losing an explicitly approved style.
- The environment template currently supplies an empty/no-people composition and people exclusions by default. That can contradict authored occupancy or story-essential figures. Object references are isolated, with scene placement filtered heuristically; the audit did not find a structured guarantee for compound-object components or emissive/unlit conditions.
- Existing image tests cover authored fields, appearance conflict warnings, manual overrides, style compatibility, lettering and empty references. They currently assert empty environment behavior, so those tests/contracts need to be updated with the supplied occupancy fixture rather than simply removed.
- Existing appearance conflict detection warns for conflicting age/hair values but does not silently resolve them. Reference appearance states are an existing input and should be resolved before the external formatter composes the prompt.

### Frames, video, validation and attachments

- `app/server/sequence/production.mjs` and `app/shared/external-prompts/video.ts` use the established opening/keyframe/shot coverage resolver. Existing tests assert duration/coverage, starting and ending state, stillness and missing-movement warnings. Preserve this resolver and authored timing.
- `app/shared/external-prompts/frame.ts` compiles full-frame prompts from visual-state fragments and exclusions. Current sequence video prompts use structured sections and exact resolved duration. Review for redundant image-generation directions and ensure each movement/state remains authored; do not add timing or motion.
- `ExternalPromptWorkspace` supports temporary text editing, restore, profile selection, appearance selection, warnings, duration, attachments and individual/batch download controls. Its batch-download implementation clicks one anchor per item without confirmation that every file downloaded; browser reliability is unverified.
- Sequence `viewPrompt` loads attachments for image/video prompts. The quick-copy clipboard-failure fallback does not reload/populate attachments. Reference prompts combine API attachments with a synthesized chosen-asset attachment; version is assigned from the asset ID and filename is hard-coded `.png`, which needs checking against actual asset metadata before claiming exact version/MIME provenance.
- The current workspace profile reload changes selected profile and saves preference before the load finishes. On failure, the old compiled text is retained with a warning, but the visible selected profile may now disagree with it. There is no confirmation before replacing temporary edits. Temporary edits are copied from the editor state, but the audit found no deterministic validation pass on the edited text before copying.
- Clipboard failure is kept in the same workspace for workspace-originated copies; direct quick-copy uses a separate fallback popup. The external sequence dialog closes on success. V2.1 should copy exactly what the visible editor represents and keep the workspace open after success.

## Phase 1–11 implementation contracts proposed for review

1. **Consolidate controls:** retain one Copy Prompt action per applicable card/menu; all external prompt routes open the shared workspace with the same fetch/profile/attachment loader. Keep native generation inspection, generation details and correction untouched.
2. **Opaque workspace:** use theme tokens that exist in the shared design system, provide solid dialog/header/content/editor/footer surfaces and dim the backdrop. Keep header/copy action available with internal scroll; center a 760–900px desktop dialog and use a safe-area-aware near-full-screen mobile layout.
3. **One exclusion source:** compile one canonical exclusion list. Inline profiles receive one inline `Avoid` section; separate-negative profiles receive one negative field. Keep the manual-override contract. Move compiler metadata/provenance out of paste-ready text.
4. **Context-aware templates:** use resolved appearance state and approved authored occupancy, visibility, lighting, atmosphere and object conditions. Keep essential figures/components, compound parts and emissive/unlit state. Isolated objects should exclude irrelevant narrative scenery without discarding object components.
5. **Frame/video state:** describe the intended opening/keyframe state and only authored changes. Video remains organized around resolved duration, start, subject/environment movement, camera, end, continuity and constraints. Preserve intentional stillness and simultaneous movements; no generated direction.
6. **Attachments:** carry the same approved, available manifest across every route/profile; expose exact metadata and purpose; downloads must map to actual files. Clipboard text must say references are separately attached/downloaded, not automatically attached.
7. **Profile/edit recovery:** respect saved preference; update preference only after successful compile/load; preserve last-good prompt/profile on failure; confirm before discarding temporary edits; restore compiled text; do not mutate plan/manual overrides.
8. **Validation/copy:** validate edited content before copy; block only genuinely ambiguous/invalid required target input and keep advisory findings copyable. Clipboard success is reported only after success; failures retain the same workspace and selectable text, attachments and findings.
9. **Verification:** use the supplied 12 reference samples and Guest House Interior prompt as mandatory deterministic regressions once available; retain native snapshots; verify UI entry points, populated downloads, light/dark/custom theme, desktop/tablet/mobile and clipboard failure/success. No external render acceptance is authorized by this scope.

## Phase 0 decision gate

Source findings and proposed contracts are documented. The baseline screenshot and native/external deterministic test results are available for review. The required 12 sample files and Guest House Interior fixture are still missing, so those fixture-specific findings and expected prompt contracts remain unresolved. Phase 1 must not start until the user reviews the audit, supplies those required fixtures or explicitly revises that fixture requirement, and approves the implementation scope.
