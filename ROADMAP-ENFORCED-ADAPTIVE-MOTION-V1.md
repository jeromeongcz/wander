# WanderHub — Enforced Adaptive Motion Planning V1 (with World Physics & Observable Motion)

> **Status (2026-12-17): planned, not started.** Do not begin any phase until the owner says so.
>
> Revised after a review against `main` at `affe6ad`. Changes from the first draft:
> 1. The timed external video prompt is built first.
> 2. Motion states are separated from required artwork before any state counts are raised.
> 3. Balanced targets about 2 states per second of sustained movement.
> 4. Review is required for a missing movement or a long stretch with no change, not for the state count alone.
> 5. "World Physics & Observable Motion Enhancement V1" is merged into this roadmap (section 16). It is one build on one branch, `feature/enforced-adaptive-motion-v1`; there is no separate `ROADMAP-WORLD-PHYSICS-V1.md` or `feature/world-physics-v1`.

## 1. Objective

Improve WanderHub's existing Adaptive Motion Planning so animated shots contain sufficient meaningful visual states based on movement type, duration and complexity.

Currently, a five-second animated shot can contain only one movement and two visual states, even when the shot involves continuous walking and environmental movement.

Technical validity does not necessarily mean adequate motion coverage.

Improve the existing implementation rather than introduce a separate motion-planning system.

## 2. Repository Instructions

- Read `AGENTS.md` and all required project documentation.
- Start from the latest `main`.
- Review the existing implementation before changing anything.
- Create `ROADMAP-ENFORCED-ADAPTIVE-MOTION-V1.md`.
- Use branch `feature/enforced-adaptive-motion-v1`.
- Reuse existing schemas, components, validation, settings and repair mechanisms.
- Support macOS and Windows.
- Keep Wander Studio untouched.
- Follow the existing phased implementation and approval requirements.
- Do not merge into main without my explicit approval.

## 3. Existing Implementation

Inspect the following files and their related consumers:

- `app/shared/motion-planning.ts`
- `app/shared/motion-planning-policy.ts`
- `app/shared/motion-scene-planning.ts`
- `app/shared/motion-coverage.ts`
- `app/shared/visual-state-timing.ts`
- `app/shared/visual-state-checks.ts`
- `app/server/creative/staged.mjs`
- `app/server/creative/sequences.mjs`
- `app/server/creative/motion-intent.mjs`
- `app/shared/external-prompts/video.ts`

Previous source review found that adaptive state recommendations already exist, but inadequate state counts are primarily advisory.

Verify these findings against the latest main before implementation.

## 4. Adaptive Visual-State Density

Enhance the existing Limited, Balanced and Detailed animation settings.

| Animation detail | Target states per second of sustained movement |
|---|---:|
| Limited | about 1 |
| Balanced | about 2 |
| Detailed | about 3–4 |

Balanced remains the default.

Apply these targets to sustained physical movements, not to every shot. Use the existing action-aware recommendations (`motion-planning-policy.ts`) together with the duration-based target. Do not add the two together.

### Continuous movement examples

| Duration | Limited | Balanced | Detailed |
|---|---:|---:|---:|
| 1s | 1–2 | 2–3 | 3–4 |
| 2s | 2–3 | 4–5 | 6–8 |
| 3s | 3–4 | 6–7 | 9–12 |
| 5s | 5–6 | 10–12 | 15–20 |
| 8s | 8–10 | 16–20 | 24 (ceiling) |
| 10s | 10–12 | 20–24 | 24 (ceiling; review) |

These are planning targets and warnings. They never block approval on their own (see section 7). Action-specific minimums still apply to short actions.

For reference, `main` currently recommends 6–8 states for a Balanced walk up to 4 seconds and 8–10 for a 5-second one.

Retain the existing 24-state ceiling. When the target exceeds it, show a review warning. Do not silently discard required movement phases.

Intentional stills remain valid with one visual state. Animated frame-based movements must continue satisfying the existing technical minimum. Simple one-time movements use action-specific progression instead of duration-based states.

## 5. Movement-Aware Planning

The AI must identify every significant intended physical movement within a shot.

Examples include:

- Walking and running.
- Head turning.
- Facial expressions.
- Hand gestures.
- Object interactions.
- Fighting and complex physical actions.
- Environmental movement.
- Camera movement.
- Simultaneous character and environmental actions.

Each significant movement must have:

- A registered subject or environment.
- A clear visible action.
- Start and end timestamps.
- Required or optional importance.
- Appropriate physical progression.

Do not create separate movement records for every minor incidental motion, such as clothing movement or hair movement, unless narratively important.

Preserve fictional world physics and unusual movement directions.

Multiple movements may share the same full-frame visual states.

Do not sum independent movement-state recommendations unnecessarily.

## 6. Meaningful Physical Progression

Visual states must describe actual visible changes.

For walking, consider:

- Foot contact.
- Weight transfer.
- Passing position.
- Opposite foot advancement.
- Continued forward progression.

For object interactions, consider:

- Preparation.
- Approach.
- Contact.
- Physical change.
- Outcome.

For environmental movement, consider:

- Starting condition.
- Movement direction.
- Intermediate displacement.
- Continuing or final condition.

Avoid duplicate poses, generic descriptions, filler states and changes that exist only in wording.

Do not mistake camera movement for physical character movement.

## 7. Enforced Motion Coverage

Improve the existing motion validation and review workflow.

Review is **required before shot approval** when:

- A significant intended movement has no record or no visual states representing it (for example, the script says water climbs and nothing in the plan moves the water).
- A continuous movement has a stretch of more than about one second with no meaningful physical change.
- A required movement fails the existing technical coverage checks.

These are **warnings only** and do not block approval:

- Visual-state count below or above the recommended range.
- Duplicate or generic-looking state descriptions.

A state count is not evidence of coverage: a plan can have 15 states and still leave a required movement out.

Also validate, as today:

- Simultaneous movements are represented within shared states.
- Timestamps remain valid at 24 and 30 FPS.
- The final state appears strictly before the shot ends.
- Intentional stills remain supported.

Use the existing warning, repair and approval mechanisms. Allow the user to explicitly accept intentionally limited animation when technically valid. Do not allow an artistic override to bypass existing technical validation or unresolved mandatory movement requirements. Do not automatically invalidate previously approved projects.

## 8. Visual States Versus Video Frames

Keep these concepts separate:

**Movement:** A continuous intended action.

**Visual state:** A meaningful physical pose or motion-planning anchor.

**Video frame:** An actual rendered frame.

At 30 FPS:

- 1 second contains 30 video frames.
- 5 seconds contains 150 video frames.
- 10 seconds contains 300 video frames.

A five-second Balanced continuous movement may require approximately 10–20 planned visual states, but this does not mean the user must generate 10–20 separate images when producing an external video.

External video generators produce intermediate video frames.

**Known limitation on current main:** every visual state of a full-frame sequence is also a keyframe that needs artwork. Raising a shot from 2 states to 10 would today ask for 10 pictures, and Copy Entire Shot Prompt would request all 10. Separating motion states from required keyframe artwork (Phase 2) must therefore land **before** planning starts producing more states (Phase 3).

Preserve the existing artwork requirements for native frame-based playback.

Reuse the existing external-video production route so text-only motion planning does not unnecessarily increase mandatory artwork requirements.

If the current architecture cannot support this distinction without significant redesign, report the limitation before implementing a workaround.

## 9. External Video Prompt Enhancement

Improve the existing Copy Video Prompt functionality.

On current main the compiled prompt (`app/server/sequence/production.mjs`, `videoPrompt`, and `app/shared/external-prompts/video.ts`) has the starting state, the ending state and a deduplicated list of subject poses with no timestamps. The intermediate states and their timing already exist in the plan and are not sent. This is the first thing to fix, and it needs no new planning data.

The copied prompt keeps the interactive brief added in PR 279 (`app/shared/interactive-prompt.ts`).

Include all relevant timed visual states within the requested video interval.

The generated prompt should include:

- Requested duration and aspect ratio.
- Approved artistic direction.
- Starting visual state.
- Required subject movements.
- Environmental movements.
- Timed intermediate progression.
- Camera instructions.
- Ending visual state.
- Reference consistency.
- Continuity and negative instructions.

Use timestamps relative to the requested video interval.

Support existing opening-frame, keyframe-interval and entire-shot prompt workflows.

Avoid unnecessary repetition and excessively long prompts.

Preserve specific movement directions and fictional physical rules.

Do not introduce another AI request just to compile video prompts.

## 10. Example Acceptance Scenario

### Water Climbs the City

Duration: 5 seconds.

Aspect ratio: 9:16.

Rendering style: Stylized 3D animated film.

Animation detail: Balanced.

Current reported plan:

5s · Draft · Animated shot · 1 movement · 2 visual states

Expected improved example:

5s · Draft · Animated shot · 3 movements · 10 visual states

### Significant movements

1. Sela walks naturally along the canal path.
2. Water continuously travels from lower elevations toward higher elevations.
3. Sela gradually turns her head toward the elevated canal gate.

### Example visual progression

| Time | Character | Environment |
|---|---|---|
| 0.0s | Initial walking pose | Leaves in lower pool |
| 0.5s | Left foot contact | Current approaches first step |
| 1.0s | Weight transfer | Water rises along stone step |
| 1.5s | Right foot advances | Leaves cross first step |
| 2.0s | Right foot contact | Foam enters middle pool |
| 2.5s | Begins turning head | Leaves reach middle terrace |
| 3.0s | Left foot advances | Water climbs second step |
| 3.5s | Continued stride | Leaves pass beneath bridge |
| 4.0s | Looks toward gate | Water enters higher canal |
| 4.5s | Continues walking | Leaves reach higher elevation |

The ten states are illustrative planning anchors, not a rigid requirement for every five-second shot.

The AI must preserve the intended walking progression and water direction in the external video prompt.

## 11. Existing UI and UX

Retain the existing interface.

Continue displaying shot duration, approval status, movement count and visual-state count.

Example:

5s · Draft · Animated shot · 3 movements · 10 visual states

When motion coverage is inadequate, use existing warning components to show:

- Current visual-state count.
- Recommended range.
- Missing or insufficient movement progression.
- Available repair or review action.

Reuse existing motion-planning readouts and repair buttons.

Do not create new screens, dashboards, timelines, settings panels or separate motion editors.

## 12. Implementation Roadmap

### Phase 0 — Existing Implementation Review

- Trace where a story's world rules live today (story brief, discovery `worldRules`, series `world`, art direction) and whether they reach scene planning and the video prompt.
- Read required documentation and re-verify the findings above against the latest main (other work is landing in parallel).
- Review motion policy, AI planning, validation, repair, approval, artwork requirements and external prompt compilation.
- Propose how a visual state is marked as motion-only versus a keyframe to draw, without a database schema redesign. Report a blocker if that is not possible.
- Document findings and proposed changes. Stop for review.

### Phase 1 — Timed External Video Prompt

- Include the existing intermediate visual states with timestamps relative to the requested interval.
- Include significant character and environmental movements, story-critical first.
- Include the relevant world rule, with what it affects and what it does not (section 16).
- Resolve the conflict with the copied prompt's "preserve the environment" continuity rules for affected subjects (section 16).
- Support opening-frame, keyframe-interval and entire-shot prompts.
- Avoid unnecessary repetition. No new AI request.
- Works on existing projects without replanning.

### Phase 2 — Motion States Separate From Required Artwork

- Allow a visual state to be a text-only motion anchor that does not require an uploaded picture for external-video production.
- Keep existing states, approved artwork and approved projects exactly as they are.
- Preserve the artwork requirements for native frame-based playback.
- Copy Entire Shot Prompt (Image) requests only the states that need a picture.

### Phase 3 — Creative Studio Planning

- Only after Phase 2.
- Improve existing AI planning instructions to identify all significant movements (walking, environment, head turns and so on) and describe meaningful intermediate states.
- Identify fictional physical rules from the approved story, keep them scoped to the affected subjects, and write movements as observable evidence with direction and destination (section 16).
- Apply the density targets from section 4. Handle simultaneous movements in shared states.
- Preserve approved scripts, durations, references and story intentions.
- Check the effect on scene-generation output size, time and failure rate.

### Phase 4 — Review Warnings and Repair

- Require review for missing movements and for continuous movement with no change for about a second; keep state counts as warnings.
- Extend existing repair functionality to add missing movements and progression.
- Add story-specific movement review questions and motion suggestions to the existing visual review's copyable corrections (section 16).
- Allow explicit acceptance of intentional limited animation.
- Preserve existing technical blockers, approval hierarchy, unaffected shots and approved artwork.

### Phase 5 — Testing and Documentation

Test:

- Intentional still shots.
- One-second walking shots.
- Five-second continuous walking.
- Running and complex physical movement.
- Simple head turning.
- Object interactions.
- Continuous environmental movement.
- Multiple simultaneous movements.
- A missing required movement.
- Continuous movement with a long unchanged stretch.
- Technical state ceiling.
- Motion-only states requiring no artwork on the external-video route.
- Existing approved projects.
- Existing repair and approval workflow.
- External video prompt compilation.
- Uphill water, reverse gravity, floating objects and reversed events, including that unaffected subjects stay normal.
- A story with no fictional rule produces no world-physics text.
- macOS and Windows compatibility.

Update the relevant existing documentation and `PROGRESS.md`.

## 13. Acceptance Criteria

- Intentional still shots remain valid with one state.
- One-second Balanced walking receives approximately 2–3 meaningful states, subject to action-specific requirements.
- Five-second Balanced continuous walking receives approximately 10–12 meaningful states.
- Simple actions are not unnecessarily expanded.
- A missing significant movement, or continuous movement with no change for about a second, requires review. A low state count alone is only a warning.
- Significant environmental movements are explicitly represented.
- Simultaneous movements share visual states when appropriate.
- Duplicate and meaningless states are discouraged.
- Existing 24-state ceiling remains enforced.
- Exceeding the ceiling produces a review finding rather than silent simplification.
- External video prompts contain timed intermediate progression.
- Existing approved scripts, references and projects remain preserved.
- No new mandatory artwork generation requirements are introduced for external video production.
- Existing approval, repair and production functionality continues working.
- No unrelated functionality is changed.

## 14. Strict Scope Limitations

DO NOT overcomplicate the implementation.

Do not introduce:

- New application modules.
- New settings.
- New screens.
- Database schema redesign.
- New animation engines.
- Procedural character rigs.
- Frame interpolation engines.
- New image or video generation engines.
- ComfyUI integration.
- Mandatory additional AI requests.
- Unnecessary dependencies.
- Unrelated refactoring.
- Automatic rewriting of approved scripts.
- Automatic invalidation of existing approved projects.
- Unrelated UI/UX redesign.

Prefer compact, maintainable changes to existing functionality.

## 15. Execution Instructions

Begin with Phase 0.

Present the findings, affected files, implementation scope and any genuine blockers before proceeding according to AGENTS.md.

Implement incrementally using the dedicated feature branch.

Run targeted tests rather than unnecessary repeated full builds.

Record actual implementation results and limitations.

Do not mark unverified functionality as complete.

Request my approval before merging into main.

## Final Principle

The objective is not simply to increase visual-state counts.

The objective is to ensure sufficient meaningful physical progression for the intended movement, while keeping WanderHub simple, efficient and suitable for external video generation.

Reuse what already exists. Change only what is necessary.

## 16. World Physics & Observable Motion

World physics says how movement behaves. The sections above decide how much visual progression represents it. This is built inside the same phases; it is not a separate system.

### Rules

- Take fictional physical rules only from the approved story and direction. Never invent one. A story without one gets no extra text.
- Use existing project, story and shot direction fields. No world-physics database, module or settings screen.
- Every rule has a scope: what it affects and what it does not. If water flows uphill, the canal water, foam and leaves climb; characters, buildings and bridges behave normally.
- A fictional rule by itself never increases the number of states or pictures.

### Observable movement

Describe what the audience sees, with direction and destination where they matter.

| Weak | Observable |
|---|---|
| Water flows uphill | Floating leaves drift from the lower pool up into the higher canal |
| Character walks | Boots alternate contact with the path as the character advances |
| Object floats | The object rises off the table and the gap beneath it grows |
| Time reverses | Scattered fragments slide together and rebuild the cup |
| Character is frightened | Eyes widen, shoulders rise, the body pulls back |

Screen direction and physical elevation are different. Keep both when relevant: moving toward the top of the frame is not the same as climbing uphill.

### Video prompt

- Put the world rule and the primary movement in the first lines, then the timed progression, then what stays unaffected.
- Keep it short. Fold these into the existing prompt sections where possible; do not add six new sections or repeat the same instruction.
- Compile deterministically from existing creative data. No extra AI request.
- **Known conflict on current main:** the interactive brief (`app/shared/interactive-prompt.ts`) tells the generator to preserve the environment, architecture, layout and stationary objects. When an approved rule moves one of those (buildings that move, furniture that floats), the prompt must except the affected subjects from that line, or it contradicts itself.

### Review and correction

- Offer review questions from the authored direction, for example: "Do the leaves move toward the higher terraces?", "Does Sela walk normally?", "Does the bridge stay still?"
- Keep three things distinct: the movement is planned, the video file is technically valid, the generated movement looks right. Only a person confirms the last. No pixel analysis.
- There is no "Request Motion Correction" feature on main. Add motion suggestions (wrong direction, not enough displacement, walking, surroundings should stay still, world rule not followed) to the existing visual review's copyable suggested corrections. Do not build a new correction workflow.
- Never regenerate or replace approved artwork automatically.

### Deferred

- **Motion-reference illustrations** (arrows, paths, pose diagrams). Copied prompts currently treat every attached image as an appearance reference, so a diagram could be drawn into the video. This needs its own design and is not part of this roadmap.

### Acceptance

- A rule such as "rivers climb to the mountains" appears in the video prompt of every relevant shot, as observable movement, without affecting unrelated subjects.
- A shot whose rule moves architecture or stationary objects does not tell the generator to keep those still.
- Movement direction stays consistent across the timed states.
- Projects without fictional rules get the same prompts they would get without this section.
- Do not claim external generators will reliably follow unconventional physics because the prompt says so.
