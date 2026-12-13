# External Prompt V2.2 — Verification

## Changes

- Added `Actual ComfyUI Prompt` to the existing Target Generator select for image prompts only. Existing external image/video profiles and saved profile behavior remain available.
- Added a read-only reference prompt resolver in `app/server/imagegen/engine.mjs`, routed through `GET /asset-list/:id/actual-comfyui-prompt`. It runs the native reference resolver and returns the `recipe.dispatched` positive/negative strings and resolved settings without creating an inspection record or generation job.
- Opening-frame and keyframe prompt loading uses the existing sequence `POST /projects/:id/sequences/inspect-generation` request, scoped to the selected frame and its current model choice. The workspace displays `recipe.dispatched` unchanged.
- The shared workspace renders the actual prompts as read-only text and offers Copy Positive, Copy Negative and Copy Both. Settings, checkpoint and native warnings/blockers appear through existing Details and Review disclosures. Approved reference attachments remain available. Successful copying leaves the popup open.
- Added deterministic native request parity tests and a browser interaction check. No generation dispatch code or workflow builder was changed.

## Verification

- `node --test tests/actual-comfyui-prompt.test.mjs tests/external-prompts.test.mjs tests/external-prompt-appearance-v2.1.1.test.mjs tests/external-prompt-warnings-v2.1.1.test.mjs tests/reference-prompt-profiles.test.mjs` — 21 passed, 0 failed.
- `WANDERER_BROWSER=/usr/bin/chromium node --test --test-force-exit tests/browser-external-prompts.mjs` — 1 passed. It verifies the selector option, exact positive/negative display, exact clipboard text for all three copy actions, Details checkpoint, and that copying keeps the dialog open.
- `WANDERER_BROWSER=/usr/bin/chromium node --test --test-force-exit tests/browser-external-prompt-v2.1.1.mjs` — 1 passed. Mobile internal overflow and collapsed/revalidated Review remain intact at 375px, 390px and 430px; the prior desktop/tablet checks in that test also pass.
- `npm run typecheck` — passed.
- `npm run build` — passed. Vite reports the existing large JavaScript chunk warning.
- Both native parity fixtures check the returned text against `buildWorkflow`'s positive/negative `CLIPTextEncode` payload fields. Reference, opening-frame and keyframe inspections submitted zero ComfyUI generation jobs. The reference check also confirms saved manual positive/negative overrides and Animagine XL 3.1 checkpoint resolution.

## Limits

- No live ComfyUI instance, AI provider, paid API or image generation was used. Tests use the local mock ComfyUI service for checkpoint/capability metadata.
- Reference prompt inspection displays the native reference-generation request, whose appearance comes from the saved reference requirement. A shot-specific appearance state is shown for opening/keyframe requests through their selected frame; it does not alter a native reference request because that pipeline has no per-shot appearance selector.
- The full repository suite was not run. No project artwork, approval state or creative plan was changed by prompt inspection.

Browser screenshot: `docs/EXTERNAL-PROMPT-V2.2-actual-comfyui-popup.png`.
