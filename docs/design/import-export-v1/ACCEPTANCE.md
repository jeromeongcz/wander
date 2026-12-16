# Design acceptance and comparison record

Status: blocked on the approved illustration pixels, original interactive references and complete approved roadmap.

## Source authority

Use the original approved illustrations and interaction references as the visual oracle. Retain each source filename, source link/ID, version, dimensions and SHA-256 alongside screenshots. Do not use current app screenshots, an AI-generated substitute or a newly designed mockup as a replacement oracle. Record how the latest “two buttons and All / Select Specific popup” decision amends earlier illustrations.

Known illustration metadata: image(20261216-222640).webp; Library ID libfile_fde3_f-a807ffc299008191b338f95ee4b1e1a9_8148f499d4b481918f1f01589260f4ad; 12,456 bytes; version 0. Pixels/dimensions/hash unavailable; authorized download failed with DNS.

## Acceptance checklist

- [ ] Three sections under Settings → Import & Export; exactly six primary buttons.
- [ ] Exact source labels, section illustrations, icon shapes, colors, spacing, typography, borders, alignment and button order preserved. Record source measurements rather than inventing token values.
- [ ] One shared dialog implementation for all six buttons; context changes data/title only.
- [ ] All and Select Specific are visible and accurately named for the selected content/module scope.
- [ ] Import file inspection occurs before presenting the package's selectable contents; export selections come from the local workspace.
- [ ] Selection uses stable IDs, search and select-all semantics clear for filtered results; selected count and mandatory dependency reasons stay visible.
- [ ] Empty selection disables continuation; source/package errors keep choices available for correction.
- [ ] Complete backup includes every registered persistent module and browser-state disclosure, not only two content categories.
- [ ] Conflict/dependency/approval preview is reviewable before writing; supported cancel/back preserve choices.
- [ ] Dialog has labelled heading, keyboard focus containment/return, Escape behavior safe for the current stage, focus visibility and screen-reader selection/progress feedback.
- [ ] Async stages use existing Jobs/header/notices, real progress and retry; no invented percentages or demo transfer success.
- [ ] Desktop/tablet/phone and short-height layouts retain source hierarchy with no clipped controls, horizontal page overflow or inaccessible footer.
- [ ] Dark/light/custom appearance and reduced motion respect approved tokens. No unapproved icon/layout substitutions.

## Screenshot comparison protocol

Capture source and candidate at matching viewport, browser scale, font availability, theme and state. Keep unmodified originals; use separate comparison output. Report visible deviations with coordinates/measurements and pass/fail per state. Responsive widths below are proposed test viewports, not claims about approved source dimensions: 1440×1000, 1024×768, 390×844, 375×667. Verify final sizes against the supplied references.

| State | Source | Candidate screenshot | Comparison |
| --- | --- | --- | --- |
| Settings landing, desktop | Missing approved pixels | Not captured | BLOCKED |
| Settings landing, phone | Missing approved responsive reference | Not captured | BLOCKED |
| All / Select Specific, six contexts | Missing interaction reference | Not captured | BLOCKED |
| Selected records/module dependencies | Missing interaction reference | Not captured | BLOCKED |
| Import inspection/conflicts | Missing interaction reference | Not captured | BLOCKED |
| Progress, completion, failure/cancel | Missing interaction reference | Not captured | BLOCKED |

No comparison images have been fabricated. The evidence viewer's screenshots, if captured, cannot establish product visual acceptance. The requested approved-source responsive product prototype and screenshot comparisons remain unfinished until these sources are available.

## Phase 0 verification performed

- Passed: 112 table candidate names resolve to the recorded source lines; all four local HTML documentation links resolve; git diff whitespace check.
- Passed: inline HTML script parses with installed Node 24 (syntax only).
- Not run successfully: browser responsiveness, image preview/clear and runtime JavaScript checks. The default Node binary could not start (missing Homebrew libsimdjson.29.dylib). The installed Node 24 binary starts, but Chrome exits during headless launch under the session restrictions. No browser assertion ran and no screenshots were captured.
- Not verified: approved product design, all six product dialogs, package import/export, production continuation, native video output or Windows behavior. No application source was changed, so no app build/full suite was run.

