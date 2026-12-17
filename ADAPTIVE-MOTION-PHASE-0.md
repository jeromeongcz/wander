# Enforced Adaptive Motion Planning V1: Phase 0 review

Reviewed `main` at `0973643` on 2026-12-17. No app code was changed. Measurements were taken on a copy of a real workspace.

## Summary

- The roadmap can be built as written. No schema redesign is needed and there is no blocker for Phase 2.
- The copied video prompt is worse than the roadmap assumed: it has no timestamps, **and it never reads the shot's movement records at all.**
- World rules reach the prompt only by accident, inside state wording and the art direction.
- One live bug was found: every video prompt uses the "Illustrated" style, whatever the project's rendering style is.
- Two parts of the roadmap need a rule added before they are built (see "Changes to the plan").

## What is planned today

| Video | Shots | Animated | Stills | Movements | Visual states |
|---|---:|---:|---:|---:|---:|
| The City Where Rivers Run Uphill | 19 | 17 | 2 | 24 | 71 |
| The Village Without Children | 15 | 14 | 1 | 25 | 75 |
| The House That Appears in the Rain | 30 | 16 | 14 | 16 | 53 |

(A fourth project has no approved plan.)

The roadmap's example is real. Shot "Water Climbs the City": 5s, **1 movement** (Sela walks, 0–4.6s), **2 visual states** (0s and 2.5s), 2 pictures required. The water has no movement record.

## Findings

### 1. The video prompt ignores movement records and timing

`videoPrompt` (`app/server/sequence/production.mjs:742`) builds "Required subject movement" from the start state, the end state and the `subjectStates` of each picture in the interval, joined and deduplicated.

- `motionIntents` is not read. "Sela walks along the canal path, advancing toward the gate" is not sent.
- No timestamps are sent. Each picture already has one.
- Middle state descriptions are not sent. For the 7-state shot "The Note Returns", states at 2, 4, 6, 8 and 10 seconds are missing, and roughly 30 untimed `action/pose/expression/placement` fragments are sent in their place, many near-identical.
- "Environmental movement" comes only from separate non-full-frame sequences. Creative Studio plans have none, so the section is always empty for them.

Phase 1 fixes all four with data that already exists.

### 2. Bug: the project's rendering style never reaches the video prompt

`production.mjs:776` passes `plan.renderingStyle ?? 'Illustrated'`. The plan object has no `renderingStyle`, so the fallback always wins. "The City Where Rivers Run Uphill" is set to **Stylized 3D** and its copied video prompt says:

> Use digital illustration, clear composition, expressive subjects as the rendering direction.

and lists "photographic rendering" under Avoid. Image prompts are not affected (they compile with `visual.renderingStyle`). `externalFramePrompt` reports the same wrong value in its result metadata (`production.mjs:663`).

Proposed: fix in Phase 1, pass the resolved project style, add a regression test.

### 3. Where world rules live

| Source | Reaches script writing | Reaches scene/shot planning | Reaches copied video prompt |
|---|---|---|---|
| Discovery "World rules" (saved into the project premise) | Yes, via premise | No. `scenePlanningContext` has no premise | No |
| Series bible `world` | Yes, via `seriesContext` | No | No |
| Art direction "Visual restrictions" | n/a | Yes, via `style` | Only as one item in the long Artistic Direction line of the interactive wrapper |
| Story arc, scene text, state descriptions | n/a | Yes | Only where a state description happens to mention it |

So in the uphill-rivers video the rule survives because the art direction and the states mention it. Nothing states it as a rule, and nothing says what it does not affect.

### 4. Policy, validation, repair, approval

- Density guidance exists and is advisory (`motion-planning-policy.ts`). Balanced walk: 6–8 states up to 4s, 8–10 at 5s. Confirmed.
- It only applies when `config.motionPlanning` is set. Older projects get none, which is what we want to keep.
- What blocks today is technical only: a required movement needs at least one distinct state transition inside its interval, valid at 24 and 30 fps (`motion-coverage.ts`).
- A long-hold check already exists as a warning, at `max(1, min(2, duration/3))` seconds, continuous movement only.
- "Missing movement" detection today fires only when a shot has **no** movements at all (`missingMotionDirection`). A shot with walking recorded and water missing passes.
- Scoped shot repair already regenerates movements and states for one shot and preserves required movements. Phase 4 can extend it.
- Shot approval fingerprints include `motionIntents` (`production.mjs:2083`). Editing the movements of an approved shot asks for that shot to be approved again; untouched shots are unaffected.
- The visual review with copyable corrections exists for pictures only. There is no equivalent on an uploaded video clip, so Phase 4's motion suggestions need a small entry point there or stay picture-side.

### 5. Every visual state is a picture

Confirmed in `app/server/sequence/assets.mjs`: one required asset per full-frame pose. Raising states without Phase 2 would raise required pictures one for one.

## Proposed design for Phase 2: motion-only steps

Store in-between steps on the movement record. Leave `poses` alone.

```json
{
  "id": "…", "type": "walk", "start": 0, "end": 4.6,
  "visible": "Sela walks along the canal path, advancing toward the gate.",
  "steps": [
    {"at": 0.5, "visible": "left foot lands on the path"},
    {"at": 1.0, "visible": "weight shifts onto the left leg"}
  ]
}
```

- A **visual state** stays what it is today: a keyframe with a picture.
- A **step** is text only. It goes into the video prompt with its time and is never a picture.
- Optional field inside existing draft JSON. No table or column changes.
- Native frame playback ignores steps, so its artwork requirements do not change.

**Checked:** on the workspace copy, steps were added to all 24 movements of the uphill-rivers video and the app restarted. Required pictures stayed at 71 and all 71 picture IDs were identical, so no uploaded or approved artwork would be orphaned.

Work needed: allow `steps` in `validateMotionIntents`, the provider schema, `compileScene` and scoped repair (each rebuilds movement records from an explicit field list and would drop it today), and count pictures plus steps where coverage and density are measured.

## Changes to the plan

1. **A world rule must not override the shot.** In the uphill-rivers story the current stops halfway through ("The Window Current Stops", "The Open Gate, the Dry Channel"). Adding "water flows uphill" to every shot would tell the generator to move water that must be still. Rule for Phase 1: state the rule as a direction that applies *when water moves*, and let the shot's own states win.
2. **The one-second review rule must apply to newly planned shots only.** Of 65 movements in the existing approved plans, 34 have more than a second between visual states. Applied retroactively it would flag about half of all finished work. Older shots should keep today's warning.

Also worth knowing for Phase 4: "a movement is missing entirely" cannot be detected reliably by code, because it means understanding the script. The planner can be told to list every movement (Phase 3) and a conservative check can ask "nothing here moves the water, is that intended?", but it should be dismissible, not a hard block.

## Proposed scope by phase

| Phase | Changes | Main files | Visible result |
|---|---|---|---|
| 1 | Timed states, movement records and world rule in the video prompt; style bug fix | `production.mjs`, `external-prompts/video.ts`, `interactive-prompt.ts` | Better Copy Video Prompt on existing videos, no replanning |
| 2 | `steps` on movement records; prompt includes them | `motion-intent.ts/.mjs`, `staged.mjs`, `scoped-repair.mjs` | None on its own |
| 3 | Planner writes all movements and their steps at the roadmap's densities | `staged.mjs`, `motion-scene-planning.ts`, `motion-planning-policy.ts` | New plans include water, head turns and so on |
| 4 | Review rules for new plans, repair, review questions | `motion-coverage.ts`, scoped repair, existing warning UI | Warnings and a repair button on weak shots |
| 5 | Remaining tests, real-video check, docs | tests, `PROGRESS.md` | None |

Phase 1 is independent and delivers most of the visible value. One phase per PR.

## Not verified

- No external video generator was run. Whether timed prompts produce better video is untested.
- Phase 3's effect on planning time and failure rate has not been measured. It needs real provider requests.
- Windows was not run.
