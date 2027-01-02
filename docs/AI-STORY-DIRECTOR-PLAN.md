# AI Story Director plan

Status: partially implemented on `feature/wander-autopilot` as of 2027-01-02. The default Autopilot flow stops before rendering; first-viewer screenplay review, a bounded pacing rewrite, an initial continuity ledger, targeted revision impact previews, and export-time prop conflict checks have focused coverage. Selective prop dependency invalidation, post-render storyboard review, and scoped scene, shot and narration corrections are implemented, while character knowledge is now explicitly recorded per scene but has not been validated against a live screenplay; all media dependencies and a real multi-scene native video acceptance remain unverified or unimplemented. The simplified Video and Export views show integrated planning review and saved export measurements. Saved-export timestamp feedback maps a paused frame to its original shot and opens scoped Director Chat. Desktop and phone layout smoke tests passed with an offline fixture. A follow-up user-started render and live provider acceptance remain unverified. See [PROGRESS.md](../PROGRESS.md) for the exact scope. This plan extends [the story pipeline review](STORY-PIPELINE-PLAN.md) and preserves the existing renderer, Autopilot, approvals, versions, audio, and 3D place work.

## Product goal

The user enters a story idea. AI writes the story, plans screenplay and shots, selects supported characters and locations, plans audio, and prepares validated production data. The user decides when to render on a slower laptop. A completed render is reviewed, and AI Fix targets the affected work. Save as Draft is available from the start.

The primary path is Story, Storyboard, Ready to Render, Video Review, and Publish. Advanced production controls remain available. Target duration and artwork style may be selected by the user or proposed by AI. Show the proposed runtime and scene count before extensive work.

## Manual render boundary

AI preparation and preflight stop at **Ready to Render**. There is no automatic full-video render in the default flow. The button to start the native HyperFrames render belongs to the user. Show estimated output duration, resolution, frame rate, remaining blockers, known unsupported actions, available disk information where measurable, and any prior measured render time. Label estimates. Save the prepared plan and media so the user can close the app and render later. The user may render a selected short scene or low-resolution preview first. A full render can be started later without repeating story or storyboard AI work. Rendering and scene checks expose real progress, cancellation, recovery, and a clear failure state.

After a user-started render, run technical video checks and offer AI visual/audio review where the configured provider supports it. AI Fix proposes or applies scoped repairs within the user's configured budget. A repair marks affected output stale and returns to Ready to Render for another user-started render. Never silently start a full render.

## One authoritative film plan

Use a versioned director's plan as the shared record for story, screenplay, storyboard, sound, continuity, and render intent. Reuse and extend the existing creative plan and shot data through an adapter where practical. Do not create a competing rendering engine.

Every character, household, place, important object, clue, secret, line, scene, and shot has a stable ID. Record what a character knows, what the viewer has seen, who owns or holds an object, where people and objects are, the purpose of each shot, and the links between story beats and shots. AI describes changes. The app resolves and checks the resulting state. AI supplies validated data, never drawing code or invented coordinates. Changing an upstream fact invalidates only dependent work.

The plan supports optional story shapes including mystery, family drama, and quiet character stories. An old project can retain its existing production data until the user elects to replan it. Approved versions remain recoverable.

## Story and screenplay

The story pass records motives, conflict, audience questions, clues, reveals, character change, and resolution. The screenplay pass writes dialogue, narration, actions, reactions, and deliberate silence. Plan dialogue in each speaker's voice, then narration around what the image and dialogue already convey. Respect Filipino speech patterns when the selected language calls for them.

Before shot planning, check causal logic, clue placement, reveal order, character knowledge, scene purpose, dialogue, narration, pauses, and speech fit. A first-time viewer review receives only the scenes seen so far and reports what it can infer. Use bounded AI improvement passes. Report unresolved creative findings without claiming a guaranteed artistic pass. Show proposed major plot or identity changes and their dependent scenes before replacing approved work.

## Storyboard and capability preflight

Each scene card shows purpose, preview when available, duration, dialogue and narration, actions, status, and findings. Each shot stores what the viewer should notice, required visible subjects, acting intent, named action target, resolved location, camera intent, and audio cues.

Select reusable places, rooms, and world paths from Wander's existing world and design library. Connected travel is used when needed. The current drawn character rigs in 3D environments remain the production baseline. Validate action targets, reachable seats and props, character visibility, timing, and supported motion before rendering. When an action cannot be performed convincingly, show the limitation and a supported staging proposal for review. Do not silently substitute an unrelated action or claim exact physical interaction from a projected drawing. Keep object ownership and placement continuous across shots.

## Audio Director

Plan speaker, language, voice identity, pronunciation notes, delivery, pauses, ambience, effects, music cues, ducking, captions, and lip movement with the screenplay and shot plan. New projects without recordings may use the existing Edge online voices, including Blessica and Angelo for Filipino and Rosa and James for Philippine English, while retaining user voice choices and existing recordings. Edge sends line text to Microsoft and may fail. Report failure without silent voice replacement. Provide voice audition and line-level pronunciation correction, especially for Filipino names and child roles. Check missing lines, speech overflow, overlap, clipping, balance, unwanted silence, lip movement, and caption timing. A line repair updates its audio and dependent timing, captions, and shots. Preview the actual sound before approval.

Use existing authorized music assets or local supported composition workflows. Plan cues without inserting protected music or requiring a paid service.

## Quality review and AI Fix

Run checks at five points.

| Point | Check | Repair target |
| --- | --- | --- |
| Story plan | Motive, cause, clues, reveal, resolution | Affected beats |
| Screenplay | Dialogue, narration, pauses, speech fit | Affected scenes and lines |
| Storyboard | Targets, continuity, timing, framing, supported actions | Affected shots |
| User-rendered scene | Visible acting, contact, speech, captions | Affected shots or lines |
| User-rendered film | Cross-scene continuity, pacing, audio, export integrity | Affected scenes |

Rules can verify technical constraints. AI can suggest artistic improvements. A human judges emotional effect, pronunciation, and whether the reveal is earned. The review report distinguishes verified fault, AI suggestion, and unverified concern. Every AI Fix identifies what changed, reruns applicable checks, and asks the user to inspect the resulting preview or new user-started export. A successful AI response alone is insufficient.

Director Chat accepts feedback at the story, scene, shot, line, or video timestamp. Before substantial changes, show the understood request, affected work, expected provider usage, stale render outputs, and restorable version. A local camera or hand fix preserves unrelated scenes. A changed ending updates dependent clues, lines, audio, captions, and shots. Stop at budget or provider limits, with no silent fallback.

## Long videos and recovery

Produce and validate long stories in saved scenes. Reuse completed scenes and assets. Support pause, resume, targeted retry, and a later full assembly requested by the user. Check pacing and continuity across the final assembled video. Record scene status, plan version, media version, approvals, stale dependencies, real progress, actual provider route, and usage when reported. Preserve drafts and recover after interruption. Report measured render time and resource use where available, without promising a laptop-specific time from a fixture.

## Review decisions

Routine bounded repairs can proceed automatically within the agreed budget. Plot, ending, character identity, voice changes, and revisions to approved work show the impact first. The user chooses when to start video rendering, when to accept a major creative revision, and when to publish. Exported clips remain tied to the plan version that produced them.

## Phases and video gates

1. **Story and screenplay quality.** Improve story planning, first-time viewer review, speech and pause planning, and bounded AI repair. Compare a revised Tuwing Ika-Labimpito screenplay against its current script for doubt, clue placement, narration, and payoff.
2. **Shared director's plan.** Add stable identities, knowledge, continuity, shot purpose, and dependency tracking using existing production data. A changed fact marks only dependent shots stale.
3. **Location, action, and camera staging.** Resolve named targets in existing places and validate supported movement and framing. Verify short native exports of a seated action, prop interaction, and travel between rooms.
4. **Audio direction and acceptance.** Verify a Filipino exchange with directed pauses, pronunciation review, ambience, captions, and balanced music in an actual video.
5. **Ready to Render workflow.** Prepare and preflight a project, save a draft, stop before rendering, then let the user start a short preview and native export on their laptop. Verify no AI work is repeated unnecessarily.
6. **Director Chat and selective repair.** Show impacted work and versions. Verify a local correction preserves unrelated scenes and a story revision updates dependent scenes. Return to Ready to Render after changes.
7. **Integrated quality review and simple interface.** Surface technical findings and creative suggestions in one review. Verify the main Story, Storyboard, Ready to Render, Video Review, Publish path on desktop and mobile.

Acceptance progresses from a 15-second acting and prop scene to a two-minute Filipino drama, then a longer story. Review actual playable native exports for story, performance, contact, voices, captions, continuity, and preview/export parity. Record the initial fault, the proposed fix, and the visible or audible result in a subsequent user-started render. Fixture checks alone do not prove artistic quality.

Follow AGENTS.md: documentation only until implementation is explicitly authorized, one phase at a time, dedicated feature branch, PR to main, and no merge without explicit approval. Maintain PROGRESS.md during implementation. No new image generation, engine, model, paid route, or GPU-heavy requirement is introduced by this plan.
