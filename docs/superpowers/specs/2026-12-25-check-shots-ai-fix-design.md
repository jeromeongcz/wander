# Check shots: find details that look wrong, and fix them with AI

Approved by the owner in chat on 2026-12-25 ("Build it").

**Why.** Faults such as a person sitting on nothing or an almost bare place were only seen in the finished video. They should be found, and put right, before an export.

## What it does

1. Free checks, on this device: people inside each other (also in the 3D world); something a shot shows that has no design; a drawing with a visible fault (`designProblems`).
2. The AI look answers a sixth check, *details*: nobody sits, leans or holds on to nothing, nothing floats, and the place has the things the story gives it. Each remark says whether the shot or the drawing of the place must change.
3. "Fix with AI" beside every finding an AI can change, and "Fix all with AI". One yes, after the number of requests is shown, then it works through the list with progress. One request for each shot or drawing, however much is wrong with it.
4. Every change is checked. One that adds a fault that must be fixed, or does not help, is taken back. Before and after pictures, and Undo.
5. What could not be fixed stays on the list with the reason.
6. Create with AI uses the same checks, inside its limit of 8 changes and the agreed number of requests.

## Limits

- The AI changes scene data and drawings, never the app's own code. Changed shots and drawings need approval again.
- No image generation, no silent provider change, nothing sent without a yes.
- An AI look remark can only be confirmed by looking again, so such a shot is called "Changed", not "Fixed".

## Approaches

- **One yes for the list (chosen):** fast, and the number of requests is known first.
- A yes for every fix: more control, many more clicks.
- The browser runs the loop: less server code, but closing the popup would stop it halfway.

## Parts

- `app/shared/shot-check.ts`: lines `apart` and `drawn`; `fixItems(findings)`: one entry for each shot or drawing.
- `app/client/scene-production/shot-quality.ts`: `inEachOther(shot,nameOf)`.
- `app/server/creative/shot-look.mjs`: check `details`, `about: shot|place`.
- `app/server/shot-fixes.mjs`: the run, take-back and undo, on the helpers of `autopilot.mjs` (turns, requests, opening and approving the plan). Table `shot_fixes`, one row for each project.
- `app/client/scene-production/shot-fixes.tsx`: buttons, progress and before/after pictures.

## Must hold

- The app closed or a run cancelled halfway: the plan is approved again and nothing is left locked open.
- The shot was changed by hand after the fix: Undo refuses instead of losing that work.
- Two runs, or a run beside Create with AI, on one project: the second is refused.
- The AI limit is reached: what was done is kept and said.
