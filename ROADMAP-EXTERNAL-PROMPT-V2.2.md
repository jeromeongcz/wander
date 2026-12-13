# External Prompt V2.2 — Actual ComfyUI Prompt

**Status:** Implementation prepared for review
**Base:** `68f5902` (merged PR #152)
**Branch:** `feature/external-prompt-v2-2-comfyui-copy`

## Objective

Add the exact native ComfyUI positive and negative prompts to the existing Target Generator dropdown in the unified Copy Prompt workspace. The option is a read-only view of the prompt text and resolved settings that the native image pipeline would use. It never starts generation.

## Scope

- Keep all existing image and video generator profiles and the single shared popup.
- Resolve reference assets through the native reference request compiler, including its configured SDXL or Animagine checkpoint, saved prompt override, style guidance and settings.
- Resolve opening frames and keyframes through the existing read-only sequence `inspect-generation` path, preserving the selected frame, visual state, frame model and current settings.
- Show the positive and negative strings unchanged; provide Copy Positive, Copy Negative and Copy Both.
- Show resolved checkpoint, model, dimensions, seed, sampler, scheduler, style and other applicable request settings inside the existing Details disclosure.
- Keep native review findings, attachments, saved external profile preferences and the opaque responsive workspace behavior.
- Do not change `buildWorkflow`, generation dispatch, project content, artwork or approval records.

## Review gates

1. **Native request resolution:** reference and sequence prompt strings must be exactly equal to the corresponding `buildWorkflow` text node inputs for identical resolved inputs. The read path must submit no generation jobs.
2. **Workspace behavior:** the native option remains inside Target Generator; the popup presents immutable positive/negative text, Details settings, existing attachments and Review, exact copy actions and remains open after copy.
3. **Regression:** native prompt snapshots and current external compiler tests remain unchanged; typecheck and production build pass.

## Implementation boundary

The new reference endpoint uses `itemFor` and `resolveItems`, then returns `item.recipe.dispatched`; it does not persist a generation inspection. Sequence frames use the established `inspect-generation` endpoint and its `recipe.dispatched` values. Both values feed the same `buildWorkflow` prompt fields used by dispatch. This feature adds no model/provider calls, generation jobs, dependencies or native compiler edits.

See [V2.2 verification](docs/EXTERNAL-PROMPT-V2.2-VERIFICATION.md) for implementation details and actual results.
