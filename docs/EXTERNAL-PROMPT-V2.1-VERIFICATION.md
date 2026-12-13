# External Prompt V2.1 Verification

## Automated checks

- Focused compiler/reference/upload suite: **50 passed, 0 failed**. Includes all 18 style registry entries, exclusions, composition/occupancy conflicts, appearance states, video duration, manual overrides, approved attachment selection and native compiler snapshot assertions.
- Browser external workspace: **1 passed**. Covers shared Copy Prompt entry points, redundant-control absence, native Inspect retention, opaque surfaces, exact clipboard text, stays-open success, clipboard denial in the same dialog, ZIP download, profile/state reload recovery, attachment persistence, desktop/tablet/mobile, light/custom accent, and opening/keyframe/full-shot/interval scopes.
- Browser reference card entry point: **1 passed**. Confirms reference Copy Prompt opens the same editable workspace.
- `npm run typecheck`: passed.
- `npm run build`: passed. Vite reports the existing large JavaScript chunk warning (about 947 kB minified); this does not fail the build.
- `git diff --check`: passed.

## Visual evidence

- Baseline transparent dialog: [baseline](EXTERNAL-PROMPT-V2.1-baseline-popup.png).
- Updated desktop: [desktop](EXTERNAL-PROMPT-V2.1-after-desktop.png).
- Updated mobile: [mobile](EXTERNAL-PROMPT-V2.1-after-mobile.png).
- Updated light theme: [light theme](EXTERNAL-PROMPT-V2.1-after-light.png).

Browser checks assert fully opaque computed backgrounds for dialog surfaces and a dim backdrop. Screenshots are local browser fixture evidence, not screenshots of a deployed user project.

## Not run / remaining limits

- The full repository test suite was not run; the focused suite and browser flows above were run.
- The requested 12 reference samples and Guest House Interior fixture were not available, so their specific regression outputs and acceptance remain outstanding.
- No external image/video rendering, provider API, paid API, model download, or ComfyUI generation was performed. Artistic quality against rendered outputs is therefore unassessed.
- Provider-specific syntax/capability claims were not expanded; profiles only format text locally.
