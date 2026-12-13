# External Prompt V2.1 Architecture

## Responsibilities

The approved project plan, existing appearance-state data, rendering-style registry, and sequence coverage resolver remain authoritative. The external compiler formats resolved information for copying; it does not plan creative content, rank references, mutate project data, call an AI service, or change native ComfyUI compilation.

The existing shared workspace is the single external prompt UI. Reference cards and sequence opening/keyframe menus provide entry context, then use the workspace's loader and profile/state reload path. Native generation inspection and correction remain on their existing path.

## Data flow

1. A reference or sequence action identifies the asset and requested output (image or video scope).
2. Existing server resolvers load the current prompt and approved coverage. Reference prompts attach only the selected available, current approved version; video prompts use the coverage resolver's duration.
3. The deterministic formatter returns final text, profile, style/aspect/duration metadata, warnings, and attachment manifest.
4. The workspace stores temporary edits locally in UI state. Profile/appearance reloads commit only after successful load; failures retain the last valid result. Copy writes exactly the displayed final text and leaves the workspace open.
5. Attachment downloads use the manifest's actual assets. Clipboard copying itself does not attach files.

## Presentation and validation

`app/shared/external-prompts/` remains the external formatting layer. Style registry/provenance stays in compiler details; copied text contains direct style wording. Positive and exclusion instructions are assembled once and formatted by the selected profile. Validation is deterministic and preserves authorship: advisory conflicts are shown for review, while an empty prompt or a video duration mismatch blocks copying.

The workspace uses theme surface/control/foreground/border/accent tokens with opaque dialog, header, editor, content and footer backgrounds. Header/footer remain available while the internal content scrolls; the mobile layout uses safe-area insets.

## Native compatibility boundary

Native reference prompt snapshots are unchanged. The V2.1 changes are isolated to external formatting, external entry points, external prompt API metadata, and the shared external workspace. Native Inspect, generation records, ComfyUI, SDXL and Animagine XL behavior remain separate.
