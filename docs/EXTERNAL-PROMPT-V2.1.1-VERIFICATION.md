# External Prompt V2.1.1 Verification

Base: `ddd65b0` (merged V2.1 PR #151). Implementation branch: `fix/external-prompt-v2-1-1-mobile`.

## Changes

- The dialog content is a shrinkable single-column grid. Its header and footer are siblings of the independently scrolling prompt content. Controls, details, preview text, and attachment cards are constrained to the dialog width; mobile sizing uses dynamic viewport height and safe-area insets. Surfaces remain theme-token based and opaque.
- Appearance choices come from explicit character `appearance` and `clothing` overrides only. Pose, expression, placement, action and shot descriptions cannot create options. Equivalent states are deduplicated while the chosen sequence/state IDs remain intact. Labels use the approved appearance/clothing wording and stay at or below 60 characters; additional approved appearance details are shown below the selector. A sole override equivalent to canonical appearance is omitted.
- Age and hair checks are scoped to a character/face reference, normalize compatible age groups and `gray`/`grey`, and keep genuine conflicting values reviewable. Review findings are deduplicated across compiler and validation layers; temporary edits discard stale content-specific warnings and revalidate the edited text. Actionable review is collapsed by default, blocking issues expand it and remain enforced, and informational notes appear in Details.
- Clipboard feedback is concise. Existing profiles, temporary edit/restore, attachments, downloads and copy behavior remain covered.

## Verification results

- Focused prompt/reference suite: **57 passed, 0 failed**. Includes native prompt snapshots, Shige/Sato appearance fixtures, age/hair normalization, conflict detection and warning deduplication.
- New browser regression: **1 passed**. It checks long prompt content, short appearance labels, warning disclosure/revalidation, blocking validation, profile switching, attachment retention, exact clipboard text, opaque dark/light surfaces, footer placement, and child element bounds.
- Existing shared-workspace browser regression: **1 passed**; reference Copy Prompt browser regression: **1 passed**.
- Chromium mobile internal measurements: 375px content `365/365px`, select `345px`; 390px content `380/380px`, select `360px`; 430px content `420/420px`, select `400px`. No child crossed the content edge; header and footer remained visible after the content was scrolled.
- Tablet 1024px and desktop 1440px checks passed. Light and dark dialog surfaces were computed opaque. `npm run typecheck` and `npm run build` passed; Vite reports the existing large JavaScript chunk advisory.
- `git diff --check` passed.

## Before/after evidence

- [Before, 390px](EXTERNAL-PROMPT-V2.1.1-before-mobile.png): the outer dialog is inside the viewport (382px wide), but the appearance select is 1,731px wide and the content has 1,741px `scrollWidth` due to full shot descriptions in its options.
- [After, 390px](EXTERNAL-PROMPT-V2.1.1-after-mobile.png): appearance labels are concise, the dialog children fit, and the scrollable content remains contained.
- [After, scrolled mobile](EXTERNAL-PROMPT-V2.1.1-after-mobile-scrolled.png), [tablet](EXTERNAL-PROMPT-V2.1.1-after-tablet.png), [desktop](EXTERNAL-PROMPT-V2.1.1-after-desktop.png), and [light theme](EXTERNAL-PROMPT-V2.1.1-after-light.png).

The before screenshot and measurement use the merged `ddd65b0` application with a local fixture that supplies verbose Shige shot descriptions as appearance options. The after scenario uses approved Shige/Sato appearance-state fixtures and long prompt content. No AI, ComfyUI, paid API, live generation, project mutation or approval change was used.

## Limits

WebKit/Safari is unavailable in the Linux environment (`safaridriver` and Playwright WebKit were not installed), so mobile browser measurements are Chromium only. No real project plan/artwork was changed.
