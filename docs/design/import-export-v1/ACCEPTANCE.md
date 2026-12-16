# Design acceptance and comparison record

Status: source-based interactive prototype ready for review; rendered acceptance pending.

## Authoritative sources

The user supplied these screenshots on December 17, 2026. Their visible images were inspected in the conversation; local-byte reads were unavailable. No image hash is asserted.

| Source | Saved identity | Governs |
| --- | --- | --- |
| image.webp | libfile_fde3_f-a6fcba1290288191b1d3ba23a971f6ba_8148f499d4b481918f1f01589260f4ad | Landing: labels, section descriptions, icons, card outlines, two buttons per section and History disclosure |
| image(1).webp | libfile_fde3_f-146d1c1e19b081919c949044e39bb559_8148f499d4b481918f1f01589260f4ad | Shared popup: All/Select Specific, search, Select All/count, four project rows, circular choices, dependencies, Reset and white confirmation |

Exact labels supersede the earlier “Everything” wording. Other unshown states and the full original roadmap were not recovered. Additional original design sources are not necessary to implement these two visible states; mobile adaptation and new module labels still require review.

## Source-to-prototype comparison

This table compares the visible source specification with the authored structure/styles. It is **not** a rendered screenshot comparison or a pixel-accuracy claim.

| Visible source feature | Candidate implementation | Verification |
| --- | --- | --- |
| Three sections; two equal buttons each | Three .transfer-section elements; six data-open controls, two-column actions | Static count/labels verified |
| Exact titles/descriptions, including full workspace scope | Source wording copied into index.html; Backup labels retained | Text verified |
| Dark panel, subtle outlines, rounded cards | #181818 background, #343434 panel, #484848 outlines, 16/12 px radii | Authored approximation from visible source; render review pending |
| Heading/body hierarchy and compact spacing | System font, 28 px page title, 24 px popup title, 14/13 px content, 12–16 px section spacing | Authored from visible source; exact font metrics unverified |
| Film/book/database/history line icons | Embedded local icons sized 16 px | Source shapes followed; rendered comparison pending |
| Popup starts with Village/Empty Bus selected | Two of four matching sample Projects initially selected | Code inspected; browser execution pending |
| One popup for all six buttons | One native dialog; context supplies title, labels and sample rows | Static structure verified |
| Circular selection, search/count and asset note | Custom-styled real checkbox/radio inputs and filtered selection count | Code inspected; keyboard/browser execution pending |
| Right-aligned Reset and white confirmation | Matching footer hierarchy and dependency note | Styles inspected; render review pending |
| History beneath three cards | Expandable details/summary, no extra primary transfer section | Static structure verified |

## Interactive prototype behavior

- All / Select Specific; searches preserve selected records hidden by the filter.
- Select All affects visible search matches and exposes mixed state; accessible label states the filtered scope.
- Counts include every selected sample record; confirmation is disabled for an empty specific selection.
- Reset clears selections/search and returns to Select Specific.
- Escape/close use a native modal and return focus to the opener; rebuilding a checked row preserves its keyboard focus.
- Import contexts show a labelled sample package rather than uploading a file. Confirmation reports a design preview, never fabricated transfer success.
- Desktop hierarchy follows the sources. Below 600 px, help text wraps beneath each radio option; below 360 px, action buttons stack. These mobile adaptations have no supplied mobile screenshot oracle.

## Screenshot acceptance still required

Capture source and candidate with matching viewport, scale, font and state; retain originals and separate comparisons. Report measured deviations, not invented percentages. Proposed acceptance viewports: 1440×1000, 1024×768, 390×844 and 375×667; match supplied source sizes for the two desktop comparisons.

| State | Source | Candidate capture | Comparison |
| --- | --- | --- | --- |
| Desktop landing | Supplied and visually inspected | Not captured | Pending |
| Export Projects, two of four selected | Supplied and visually inspected | Not captured | Pending |
| Other five contexts | Shared popup reference | Not captured | Pending adaptation review |
| Phone/short-height layouts | No mobile oracle supplied | Not captured | Pending adaptation review |
| Actual transfer inspection/conflicts/progress | Later runtime phases | Not implemented here | Pending |

The shell browser launch was blocked. The in-app browser rejected local-file navigation under its URL policy; no workaround was attempted. No screenshots/comparison images were fabricated.

## Checks performed

- Passed: six exact entry-button labels, one native dialog, three primary sections and local resource/documentation links.
- Passed: JavaScript syntax using installed Node 24 and diff whitespace checks.
- Earlier baseline: 112 static table source locations and documentation links verified.
- Not verified: browser execution, focus/accessibility behavior, responsive overflow, pixel comparison, real import/export, production continuation, native video output or Windows behavior.

Do not mark visual acceptance or the complete V1 implementation finished on the strength of static checks.

## Runtime implementation follow-up

The approved reference is now integrated in `app/client/import-export.tsx` / `import-export.css` under Settings. A CI browser check covers the six entry labels, three sections, shared popup, search/filter/count/reset, Escape/focus return and narrow overflow. CI can retain candidate screenshots at 1280 and 390 px. This test was not run successfully in the restricted local environment; no pixel comparison or UI pass is claimed until its actual result is available. See `docs/IMPORT-EXPORT-V1-ACCEPTANCE.md` for final scope and open gates.
