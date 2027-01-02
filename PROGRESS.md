## 2027-01-03: Sculta objects in the web preview

- The static preview now displays the bundled lunch box and mug in Assets → Artwork & Media → Objects, with interactive 3D viewing and GLB downloads.
- Preview objects are read-only. Saving and linking project assets still require local WanderHub.
- TypeScript, the preview build and a mobile Chromium test loading the actual GLB passed.

## 2027-01-03: Lunch box and mug in Objects

- Bundled the validated Sculta lunch box and mug, including GLB files, source scripts and reference views.
- Assets → Artwork & Media → Objects installs the bundled models into the local object library on first visit. Both can be viewed in 3D and selected from Storyboard.
- Installation verifies file hashes and is repeatable. Focused server tests and a mobile Chromium save, selection and 3D viewer test passed. The static Vercel preview cannot run the local library.

## 2027-01-02: Reusable Sculta objects

- Added Save to Assets in the Storyboard Sculta editor. Saved models remain available after their source project is deleted.
- Assets → Artwork & Media → Objects shows saved Sculta models with interactive 3D viewing and GLB downloads. Storyboard can select saved 3D objects and approved object reference images.
- Registered the shared models for backups and protected their files from deletion. TypeScript, production build, focused server and transfer tests, and mobile Chromium save, reuse and viewer checks passed. Direct GLB rendering in exported video remains unavailable.

## 2027-01-02: Sculta story object references

- Added local Sculta generation for phones, cups, chairs, tables, shoe boxes and books. Storyboard → Visual identity → Story object references → Sculta model opens the editor.
- Autopilot creates and links supported objects before shot planning when no reference is already linked. Unsupported objects retain the existing workflow.
- Models include a downloadable GLB, five reference views, geometry checks and revision history. Approved reference images use the existing storyboard conditioning workflow. GLB meshes are available for inspection and download and are not rendered directly in exported shots.
- Registered model records and files for project backups. TypeScript, the production build, focused Sculta and transfer tests, and a mobile Chromium generation and approval test passed. Live provider conditioning and a full video export were not verified.

## 2027-01-02: Clearer Autopilot navigation and timing

- Projects offers Open in Create and Open in Create Video. Compatible project cards open in Create by default; older projects remain available in Create Video.
- Storyboard now separates scene overviews and expandable shots, with camera, action, continuity and shot-scoped Director Chat controls.
- Audio has visible sections for narration and voices, speech timing, music and effects, and captions. Its scene and shot scope is independent of Create Video.
- Made the speech planning instruction explicitly prohibit overlapping narration and dialogue.
- TypeScript, the production build, 61 focused tests and mobile navigation and identity browser tests passed. Live AI generation and native rendering were not exercised.

## 2027-01-02: Storyboard visual identity and object references

- Added a Visual identity section to Autopilot Storyboard with story objects, characters, locations and project art direction.
- Added scoped object creation, visual specification editing and approved image selection from the asset library. Linked images appear on the reference cards.
- New objects are saved as specifications. Drawing generation and shot placement remain separate production tasks.
- TypeScript, the production build, focused server tests and a mobile Chromium test passed, including image selection and persistence. Live AI generation and native rendering were not exercised.

## 2027-01-02: Show Autopilot steps before creating a project

- The initial Create screen now shows Story, Script, Storyboard, Audio, Video and Export above the story form. Story is active and the remaining steps are pending.
- The mobile layout uses two rows so all six steps are visible. Saved projects retain editable step navigation with production status labels as Autopilot runs.
- TypeScript, the production build, two status tests and a Chromium smoke test at 1280, 390 and 320 pixels passed. The browser test also saved a draft and opened Script. No live AI or video rendering was used.

## 2027-01-02: Integrated Autopilot production review

- Video and Export now show a shared review of saved plan blockers, creative suggestions and unverified checks. It includes first-viewer concerns, prop continuity, shot and audio checks, and available measurements from the latest full export.
- Review findings link to the relevant workspace. A shot finding or feedback marked in a saved full video opens Director Chat scoped to that shot. The user reviews the proposal before applying it and starts any subsequent render.
- The Video workspace can review a saved full export using its original timing map. Earlier exports are labeled as stale and cannot directly submit changes to the current shot.
- TypeScript, the production build, 40 focused server tests and a Chromium review smoke test at desktop and phone widths passed. The browser test used an offline fixture. No live AI provider, native video render or audible acceptance was exercised in this slice.

## 2027-01-02: Six-step Autopilot workspace

- Added Story, Script, Storyboard, Audio, Video and Export views over the shared project data.
- Added contextual Director Chat, character cards, scoped change review, export settings and optional Guided checkpoints. Native rendering remains user-started.
- TypeScript, the production build and 54 targeted tests passed. Live provider calls, native rendering and phone interaction remain unverified.

## 2027-01-02: Mobile Autopilot layout and preview worlds

- Display visual choices in two responsive columns on phones, with more space for labels and touch controls.
- Serve read-only built-in worlds and designs in the static preview so the world picker loads without a simulated-action error.
- TypeScript, the preview build, and targeted navigation and preview-world tests passed.

## 2027-01-02: Separate Create and Create Video

- Added Create as the simplified Autopilot entry point, including saved storyboard review and links to Creative Studio.
- Restored the full Creative Studio and production stepper under Create Video. Saved project links retain the selected workspace.
- Navigation tests, TypeScript, and the static preview build passed. Live AI generation was not exercised.

## 2027-01-02: Simplified Autopilot storyboard

- Made Autopilot the default view for saved video projects, with Creative Studio available through an explicit advanced-tools button.
- Added a storyboard to Create Video and the Autopilot workspace. Saved scenes and shots appear as planning progresses. The static preview includes a labeled sample.
- TypeScript, the production build, and the storyboard rendering test passed. Live AI generation was not exercised.

## 2027-01-02: Smart object furniture fixes

- Fixed saved furniture positions being read as arrays and included furniture moves in the smart-action plan cache key.
- Added regression tests for rotated houses and moving furniture. All 27 targeted tests and TypeScript checks passed.

## 2027-01-02: Compact visual choices in Autopilot

- Added the existing two character style previews and reusable 3D world picker to the new-video Autopilot form. Style and world selections are saved in the same creative config as the detailed planner; the character style dropdown was replaced by thumbnails.
- Autopilot-specific CSS caps preview tiles at 180px wide and keeps the two choice sections responsive. Existing planner previews are unchanged.
- TypeScript `npx tsc --noEmit` passed in the local mirror. No live visual or provider acceptance was run from this environment.

## 2027-01-02: Standalone Audio Production hidden

- Removed Audio Production from the sidebar and page routing for now. An older saved navigation choice returns to Home; the Assets voice library no longer links to the hidden page.
- Autopilot audio preparation, project audio, voice assets and existing files remain available. No audio data was removed.
- TypeScript `npx tsc --noEmit` passed in the local mirror. This navigation change was not visually exercised in the user's checkout.

## 2027-01-02: Autopilot video setup layout

- The new-video language, character style and format controls are now equal-width cards with clear labels, short hints and focus treatment. The simple Autopilot form uses the full studio width and collapses responsively.
- TypeScript `npx tsc --noEmit` passed in the local mirror. Live visual inspection was not available in this environment.

## 2027-01-02: Simplified new-video Autopilot entry

- New videos now open on a compact story form with language, 3D character style, aspect ratio, optional title, Save as draft and Create with Autopilot. Length, scene and shot counts default to AI choice.
- Creating with Autopilot saves the brief, opens its project card and immediately presents the provider, budget and stop-before-render confirmation. No AI request or video render starts before the user's confirmation. Video rendering remains user-started.
- The detailed planner remains available through Advanced controls. Its footer also has Create All with AI / Autopilot. The quality, workflow mode, research mode and visual production mode switches are removed from the visible editor; the new flow uses cinematic, guided and automatic research defaults. Research sources are hidden for new videos, while older projects retain their source review.
- TypeScript `npx tsc --noEmit` passed in the local mirror. Autopilot repair tests: 30 passed, 1 could not connect to a loopback server because this sandbox denied 127.0.0.1 access. No live provider run or visual browser acceptance was performed here.

## 2027-01-02: Earlier export label after edits

- The Autopilot project card now uses the existing native export staleness result. When the saved video no longer matches the current production version, it labels Watch earlier video and offers Render updated video after preflight. The prior file remains watchable for comparison.
- TypeScript passed. This is a UI connection to the existing export version check; it has not been exercised in a live browser or native re-render in this sandbox.

## 2027-01-02: Ready summary rechecks current blockers

- The prepared-film summary now derives current blocking shot and audio findings from the saved production sheet plus prop continuity. If a recording is later missing or a shot loses approval, the primary action changes to Continue preparation instead of presenting the film as ready to render.
- Focused recovery tests and TypeScript passed. The summary is deterministic plan preflight, not a substitute for listening to rendered audio or inspecting physical acting in a video.

## 2027-01-02: Environment revision impact

- The visual identity impact preview now resolves the saved environment ID for each scene and counts its shots. Refining a location no longer reports zero affected shots merely because it is neither a character nor a prop.
- Seven focused continuity tests and TypeScript passed. This reports impact before AI dispatch; saved media invalidation continues to rely on existing shot and composition fingerprints and has not been verified with a live location refinement.

## 2027-01-02: Explicit scene knowledge record

- New story outlines ask which named character learns which fact in each scene and from what event or line. The derived ledger resolves names to saved character identity IDs after the script exists and accumulates only explicit learned facts.
- The same review shows viewer questions, clues already seen, revealed answers, and first-viewer suspicions at each scene. A character knowing a secret does not mark it revealed to the viewer. Unknown character names and fact entries without a source are reported by story-plan validation. Older outlines without knowledge entries remain readable.
- Three focused story-plan tests and TypeScript passed locally. The older pacing assertion was aligned with the current narration direction; the browser-backed story generation fixture still cannot connect to its local test server (127.0.0.1 EACCES). No live provider response, artistic judgment, or rendered film was used to verify whether the AI wrote accurate knowledge entries.

## 2027-01-02: Cross-scene continuity and prepared film review

- The derived continuity record now follows explicit prop instance IDs across scene boundaries. Reusing an ID for a different model blocks a full native export. Holder changes without a shown transfer are surfaced as review notes in Creative Studio.
- When a saved shot changes the model or holder of an explicit prop instance, later scene planning receipts that reuse it become stale; unrelated scene plans retain their receipts and approvals. The creative approval reopens when dependent scenes need planning, and both Autopilot export-only and normal full native export refuse stale scene plans. This is selective scene-level invalidation, not complete dependency tracking for every story fact, voice, asset, or render.
- Ready to Render now shows saved scene and shot counts, duration, current output settings, a compact storyboard of shot purpose, camera, actions and speech cues, and deterministic audio plan findings. A selected scene can carry a written change request into Creative Studio's scoped AI refinement form. Each shot can carry a written fix request to the existing targeted shot repair route, and a scene can request a targeted rewrite of its saved narration. Both open the provider confirmation before dispatch. Approved plans show a waiting message until unlocked; no AI request is sent on navigation. The Ready summary refreshes when the creative plan version changes and stays available after export for review. A changed plan that lost approval or has stale scenes offers Continue preparation; completed runs can ask the AI to recheck and fix with a new confirmation. The user still starts rendering.
- Six continuity tests, 42 staged planning tests, focused Autopilot tests including a stale-scene export block and TypeScript passed locally. The export fixture could not reach its local server (127.0.0.1 EACCES) in this sandbox. No live provider, native video export, audible Filipino acceptance, desktop/mobile UI inspection, or process-restart recovery was performed in this slice.

## 2027-01-02: Autopilot recovery and manual render regression

- Added a focused interrupted-run test: a temporary music failure stops the run after voice recording, Continue retries music without rerecording audio, and neither run starts rendering. The separate export-only action starts one render.
- The export-only path now rechecks duplicate prop instance IDs after later shot edits and stops before rendering until the conflict is fixed.
- Three focused recovery and export tests plus TypeScript passed locally. These are stubbed flows; they do not prove process-restart recovery, a live provider, a multi-scene project, or a native video export.

## 2027-01-02: Identity revision impact preview

- Targeted AI visual identity refinement now shows the number of planned shots using the selected character or object ID. Project style refinement counts all planned shots. This is a review aid before dispatch, without touching approvals or saved media.
- TypeScript and four focused continuity tests passed. The existing plan fingerprint and Check video signature mechanisms were inspected; end-to-end invalidation through an actual saved project remains unverified. No native export or provider request was made.

## 2027-01-02: Scene revision impact preview

- The derived continuity record now identifies the shots directly in a selected scene and later shots that reuse its explicit prop instance IDs. Creative Studio's scene AI refinement confirmation shows those counts and asks for review of shared-prop shots. This is a preview, not automatic invalidation or regeneration.
- TypeScript and three focused continuity tests passed. No native video or live provider request was made.

## 2027-01-02: Derived prop continuity checks

- Added a continuity ledger derived from the saved creative shots. It records stable scene, shot, character, object and explicit prop instance IDs. Autopilot blocks duplicate prop instance IDs in one shot and rechecks that before a user-started export. Between adjacent shots in a scene it records holder changes and surfaces those without a visible pickup, putdown or give action as review notes. An intentional cut is allowed.
- TypeScript and two focused continuity tests passed, alongside focused Autopilot tests. No full saved-project or native video acceptance was run. This is an initial continuity record; persistent cross-scene physical state and dependency invalidation remain unimplemented.

## 2027-01-02: Bounded screenplay pacing rewrite

- Careful script generation now offers one additional screenplay rewrite when a complete first-viewer review reports boredom. It preserves the story outline and checks every scene of the candidate again. The candidate is retained only if the full review has fewer bored scenes; otherwise the original draft is saved with an explanation. The Autopilot budget reserves up to one rewrite plus a second viewer pass.
- TypeScript, syntax, a pure selection check, and focused Autopilot tests passed. The rewrite has not been exercised with a live provider or a native export. Attention signals are subjective and a no-boredom reading is not artistic acceptance.

## 2027-01-01: Incomplete screenplay review blocks Autopilot approval

- Autopilot checks whether the saved first-viewer review covered every scripted scene before approving the script. An interrupted review now stops with the provider-limit and regeneration action stated, preserving the draft and skipping render.
- TypeScript and three focused Autopilot tests passed. This handles an incomplete check, not automatic repair of a weak screenplay. No live provider call or native render was performed.

## 2027-01-01: Story viewer concern opens scoped AI scene refinement

- A first-viewer boredom finding in Story Plan now offers Improve scene with AI. It selects the affected scene and fills the existing scene refinement form with the reported reason and continuity constraints. The user reviews and submits the request through the existing provider and approval flow.
- TypeScript passed. This is an assisted fix, not the proposed automatic screenplay repair and re-review loop. No provider call or rendered video was run.

## 2027-01-01: Story reader concerns shown in review

- Story Plan now opens and reports a first-viewer review that flagged a boring scene or did not cover every scene. These are review signals, not an automatic screenplay repair or an artistic pass.
- TypeScript and three focused story plan tests passed. A separate older story prompt assertion still fails because its expected wording no longer matches the current prompt. Full browser and native video acceptance remain pending.

## 2027-01-01: Autopilot manual render boundary, first implementation slice

- Autopilot now stops at Ready to Render by default after preparation, shot checks, Video Fix, and approvals. The Create with AI confirmation explains that the user starts the render later. The separate Render the video action retains export-only recheck and does not repeat creative AI work.
- Three focused server tests passed, including default no-render and later user-started export. TypeScript passed. The broader Autopilot repairs suite had two assertion failures corrected for the new wording and explicit legacy auto-render path; one browser-backed fixture remains blocked by local 127.0.0.1 EACCES in this sandbox. No live provider call or native video was run.
- Remaining phases in `docs/AI-STORY-DIRECTOR-PLAN.md` are not complete. Story and screenplay checks exist but are not yet a full bounded auto-fix cycle. Director Chat, one authoritative continuity plan, long-video recovery and end-to-end acceptance remain pending.

## 2027-01-01: AI Story Director proposal with manual render

- Added `docs/AI-STORY-DIRECTOR-PLAN.md` on a documentation branch. It consolidates story, screenplay, storyboard, existing 3D places and characters, Edge voice direction, quality checks, AI Fix, drafts, and revision dependencies.
- Added the six review gaps: an authoritative film plan, capability preflight, review of major changes, voice audition, long-video recovery, and measurable before/after video quality. AI prepares production, then waits at Ready to Render for the user to start native video rendering on a slow laptop. Repairs return to that boundary.
- Documentation only. No runtime change, provider request, test, or video export. Implementation and video acceptance remain pending phase review.

## 2027-01-01: Correct depth-walking legs and ground contact

- The Cinematic Cartoon 3D character uses a separate storybook drawing rig. Its knees now bend along the direction of travel and project onto separate tracks for front/back walks. Feet retain alternating lift and a small depth-dependent projection.
- Routed characters and carried items now follow world floor heights at houses, steps and bridges. The porch height matches the actual geometry.
- Focused gait, contact, door and navigation tests and TypeScript passed. A native 8-second 720p/24 fps export produced 192 frames. Sampled leg frames were reviewed and black detection found no black interval. Video is at `C:/Awesome/wander-door-grounded-final/render/result.mp4`.
- Depth gait remains a projected 2D drawing and does not provide exact 3D foot planting. The test is a local fixture.

## 2027-01-01: Door approach walking correction

- World routes now finish at the requested clear point instead of the nearby grid cell. The drawn figure faces the current route direction, including movement away from the camera. Depth walking compresses lateral foot and arm swing.
- Added walking direction and endpoint tests. The focused navigation, door, collision and contact checks passed. A replacement native 8-second 720p/24 fps export produced 192 frames. Sample frames were reviewed and no black interval was detected.
- Video is at `C:/Awesome/wander-doors-walk-final/render/result.mp4`. The figure remains a camera-facing cut-out with discrete front, side and back views, so turns are approximate.

## 2027-01-01: Animated world doors - phase review

- Standard three-room houses now have hinged front door leaves. Named walking routes and automatic object approaches open the appropriate door ahead of the character, hold it at the threshold and close it after passage. Preview and native export use the same timing.
- Added three door tests. Ten focused door, navigation and collision tests passed, along with TypeScript.
- A native local door fixture produced 192 H.264 frames at 1280 × 720, 24 fps. Sample frames were reviewed and black detection found no black interval. Video is at `C:/Awesome/wander-doors-acceptance/render/result.mp4`.
- Door motion is proximity-driven for standard house front doors. Explicit hand-on-handle actions, other door types and door-leaf collision remain unverified or unimplemented. Movable furniture, broader physical collision, outdoor interactions, fixed family portraits, saved-project acceptance, and two-handed and phone-to-ear video verification remain pending. No provider requests or dependencies were added. Stopping for phase review.

## 2027-01-01: World reach and collision checks - phase review

- Added a scaled reach envelope for automatic object approaches. Routes now check continuous clearance against the world's solid footprints and water, and preflight checks moving characters against each other, including pauses. Warnings appear in scene production and block export for selected shots.
- Added focused tests for reach, crossing paths, pauses, rotated furniture and blocked routes. TypeScript and 20 focused tests passed.
- A native local plate pickup and placement fixture produced 144 H.264 frames at 1280 × 720, 24 fps. The frame montage was reviewed and black detection found no black interval. Output is `C:/Awesome/wander-collision-acceptance/render/result.mp4`.
- Checks use conservative footprints and a reach envelope. They do not establish exact 3D hand contact or general mesh collision. Authored movement outside resolved world routes and moving furniture still need coverage. Animated doors, movable furniture, outdoor interactions, fixed family portraits, full saved-project acceptance, and native two-handed and phone-to-ear verification remain pending. No provider requests or dependencies were added. Stopping for phase review.

## 2027-01-01: Portable object grips - phase review

- Corrected plate pickup by selecting the nearer hand at the approach endpoint, leaning toward the surface and drawing the reaching arms over the table when the character is behind it.
- Bound portable objects now use their saved drawing and grip shape for pickup, carrying and placement. Handles, round objects and wide two-handed grips have separate grip points. A held object stays with its selected hand.
- TypeScript and 18 focused tests passed. Native local exports for a world plate and a drawn cup each produced 144 H.264 frames at 1280 x 720 and 24 fps. Frame montages were reviewed and neither export contained a black interval. Outputs are at `C:/Awesome/wander-plate-contact-acceptance/render/result.mp4` and `C:/Awesome/wander-cup-contact-acceptance/render/result.mp4`.
- These are local fixtures. Physical contact still uses the camera plane, and automatic approach does not yet combine with authored walking or sitting. Phone-to-ear and two-handed handling have not been verified in a native video. Doors, movable furniture, full collision, outdoor interactions and fixed world portraits remain open. Full saved-project acceptance is pending. No provider requests or dependencies were added.

## 2027-01-01: Correct supplied plate approaches

- The earlier two-second fixture placed the actor about two metres from the plate. The plate slid to the hand and the camera could crop the actor during the transfer.
- Supplied plate interactions now plan walkable approach and carry paths, keep the actor at the last surface, and frame the route with a fixed camera. Interactions without a reachable route or enough time report a warning and block export.
- The six-second local native export produced 144 H.264 frames at 1280 x 720, 24 fps. A frame montage was reviewed at `C:/Awesome/wander-plate-interaction-review/montage.png`. The final framing margin was widened after review.
- Focused contact, navigation and interaction tests and TypeScript passed. Automatic approach currently excludes actors with authored walking, sitting or standing actions. General movable objects and full saved-project verification remain open. No provider requests were made.

## 2027-01-01: World hand contact and plate carrying - phase review

- Supplied world plates stay at their assigned surface until pickup contact, follow the rendered hand during carry, and settle at the assigned destination on release. Preview and native export share the same pose and placement calculation.
- The hand aims at the projected world contact point while preserving arm segment lengths. This is camera-plane contact for supplied plates. General physical collision, two-handed handling and other world objects remain open.
- TypeScript and seven focused contact/navigation tests passed. A local native HyperFrames export produced 48 H.264 frames at 1280 x 720 and 24 fps. A frame montage was reviewed at `C:/Awesome/wander-hand-contact-check/contact.png`. Video is at `C:/Awesome/wander-hand-contact-check/render/result.mp4`.
- The fixture uses local scene data. Full saved-project acceptance and physical reach validation remain unverified. No provider requests or new dependencies were used. This phase is based on the named-navigation work awaiting review.

## 2026-12-31: Named 3D action destinations — documentation

- Clarified in `docs/STORY-PIPELINE-PLAN.md` that Creative Studio already plans actors, actions and scene settings, while explicit world target IDs for named houses, doors, seats and objects remain a gap. Recorded validation, continuity, manual override and video acceptance requirements. No runtime change or test.

## 2027-01-01: World-provided references and cast pictures

- References now lists recognized world environments and stationary room furnishings as 3D world provided. These entries do not request a separate design. The same checks apply to design requests and Autopilot. Room matching includes common Filipino names such as “plato”.
- Pictures in the object references can be linked to one or more cast members. A uniquely named picture uses that character automatically. The renderer uses the selected characters’ saved designs and looks. An unassigned picture has a plain interior.
- Furnishings used in an action remain separate props until a world-object interaction can bind them to a specific instance. Fixed frames built into world geometry do not yet have cast links. General surface anchors, collision checks and cross-shot object continuity remain open.
- TypeScript and focused reference, household and 3D export tests passed. A four-second native portrait export produced 96 H.264 frames at 1280 × 720 and 24 fps. A frame was reviewed at `C:/Awesome/wander-portrait-reference-check-20270101/render/result.mp4`. No provider requests were made. The live saved project was not changed.

## 2027-01-01: Video reference groups and preview reload

- Video Production now has a References sidebar toggle below Teaser, with separate Characters, Environments and Objects toggles. Choose existing designs, then use Save and Reload Preview to save the choices together and rebuild the selected preview.
- Choices apply to the video independently of Scene Production. Uploaded clips retain their appearance. Locations drawn by a 3D world retain the world geometry, as noted in the panel.
- TypeScript, two focused server tests and the desktop/mobile browser test passed. The browser test used local responses and checked selection, batch save, preview request and restore.
- A local native export with a substituted object produced an eight-second 1280 × 720, 24 fps H.264 video (192 frames). A frame was reviewed. Output is `C:/Awesome/wander-reference-check-20270101/render/result.mp4`. The fixture used local designs, with no provider requests. A full saved-project browser/export run remains unverified.

## 2027-01-01: Video character sidebar and reference connection

- Moved Character References below Teaser as an expandable sidebar section. Sidebar headings now share a consistent style.
- Connected Video Production to the same saved character descriptions, designs and settings used by Scene Production. Choose opens once the scene references are loaded, with a retry on failure.
- TypeScript and focused reference tests passed. Desktop and mobile browser tests verified distinct character drawings, clickable Choose and restore, including a reference-loading fallback. The live saved project was not changed or tested in the browser.

## 2027-01-01: Video character picture cards

- Video Production now shows character picture cards across the page. Each card offers Choose, which opens existing scene characters, saved designs and ready-made looks. Restoring the scene look is available in the picker.
- The cards draw the saved video selection. Choosing a look leaves scene references unchanged. No design generation was added.
- Focused reference tests and TypeScript checks passed. A browser test verified the cards, selection and restore at 1280 and 390 pixels using local responses. A full saved-project browser run remains unverified.

## 2026-12-31: Two-family video check — phase 4 review

- The native export exposed a missing import in the shared house drawing. Fixed it so rooms render without a browser error.
- A local two-family story fixture uses the script compiler and town placement to assign Ben to Amber 1 and Mia to Amber 3. It checks each room and that a returning scene resolves to the same home.
- Native HyperFrames exported an eight-second, 1280 × 720, 24 fps H.264 video with 192 frames. Reviewed frames show the kitchen and living room in the selected homes and the window entrances.
- The fixture supplies the story and simple shot staging locally. A live Create with AI run, provider routing and a full automatically planned production were not tested. No provider requests or dependencies were added.
- Output on this computer is `C:/Awesome/family-homes-story-check/render/result.mp4`. Ready for review on the feature branch.

## 2026-12-31: Midday lighting in 3D towns

- Mapped the shot editor's midday time to the 3D town's day palette; sunset continues to use afternoon. Unknown times now use day rather than night. Removed the separate sunset remapping in the town adapter so the renderer owns the mapping.
- A focused test checks all six shot times. The town-story tests (12) and TypeScript and whitespace checks passed. Live visual and video export checks were not run.
- Implemented on `fix/san-isidro-midday-light` for review. No provider request, dependency installation or merge.

## 2026-12-31: Show San Isidro house names in the preview

- The Worlds look-around preview now draws labels above up to 12 nearby houses when the camera is close enough. A Show/Hide house names button controls them. The whole-town overview keeps the existing street and landmark labels readable. The Find house selector still moves to a specific address.
- House labels are enabled only for the interactive preview, not story rendering or saved world pictures. Live visual and phone checks remain open. No provider request or merge.

## 2026-12-31: San Isidro street and house names (feature/san-isidro-addresses)

- Named the 19 roads with distinct gemstone street names. Assigned each of the 199 ordinary houses to its nearest road and numbered it within that road; the green story house and old house keep descriptive names. Names are saved as validated world data, including in copies.
- The whole-town map shows street names with the existing landmark labels. Assets → Worlds → Look around offers Find house, which moves the camera to a named house. The list displays the selected name.
- Focused address and world tests passed (5/5), TypeScript and whitespace checks passed. The initial address assignment uses the road centerline and may not match a preferred postal address where two roads meet. Live browser display, mobile layout and video output were not checked.
- This is the naming and finding phase. Editing an individual house in the app is separate work. No provider request or merge.

## 2026-12-31: Main review fixes — request budgets, usage and saved worlds

- On `fix/main-review-budget-worlds-usage`: story planning, its optional improvement, script writing and viewer reading each consume one request before provider dispatch. The Autopilot estimate includes the extra requests; reaching the agreed budget stops the run without sending another request.
- Creative jobs persist aggregate reported usage with each response receipt, including partial and failed jobs. Missing token fields remain unknown; individual receipts retain their own reported metadata. An ordinary optional-reader failure still saves the script.
- A world used by a saved story cannot be deleted. An already-missing saved town blocks preview/export with an explicit error, while Scene Production stays available to choose a replacement.
- Checked: 37/37 affected integration tests and 56/56 accounting/staged-planning/world tests passed (the groups overlap), plus the existing story-plan, continuity, follow and sweep tests. TypeScript and whitespace checks passed. All provider responses used offline fixtures.
- Reconciled with the newer production fixes on main (`72378ba`), retaining per-scene viewer checks, full dispatch accounting, world revision fingerprints and dependency checks. The combined branch passed 81/81 affected tests and TypeScript checks. The user authorized commit, push and merge; PR #3 is the review path. No live provider request, dependency install or video export was performed for this change; the missing-town alert was not checked in a browser.

## 2026-12-31: Remove unused Scene Production 3D look selector

- Removed the unused “3D look” selector and its import from Scene Production. Character art style and the 3D world/town selector remain available; saved rendering settings are unchanged.
- Checked: TypeScript (`npm run typecheck`) and whitespace checks passed. No new tests for this small UI removal. Live browser display and video output were not checked.
- Changed only `app/client/scene-production/stick-production.tsx` and this note on `feature/remove-scene-production-3d-look`, in an isolated checkout to preserve the existing work. No provider requests, dependencies installed or merge.

## 2026-12-31: Production review fixes

- Prevent a project’s world from being deleted in Assets. Render from the same saved world drawings used by the viewer. Include the world revision in shot approval and video checks, and reopen review when a scene’s staging changes.
- Match specific places ahead of generic outdoor and room terms. Validate manual assignments, preserve per-scene setting fallbacks, and seat a named driver at the controls. Keep independently handled props distinct through their stable instance IDs.
- Validate story scene numbers, clue uniqueness and reveal order. Pass the scene’s outline to the shot planner, keep later scenes out of each reader check, preserve the outline on cached reuse, and mark it stale when script content changes. Count each Creative Studio dispatch against Autopilot’s agreed budget.
- Preserve holds, discoveries and reactions during silence trimming. Allow dialogue-first shots, clip captions to the actual source range, and invalidate the final review when the compiled shots, video timeline or audio mix change.
- Bound 3D scene resources to renderer lifetime. Load Creative Studio and the Worlds picker on demand. Recover ambiguous Facebook uploads conservatively and require encrypted production upload connections.
- Verified with mocked providers and publishing, local Chromium, and native HyperFrames export. No live provider calls or Facebook posts were used for acceptance. Fully rigged characters, persistent navigation between scenes and a full user-project acceptance run remain separate work.

## 2026-12-31: Bayan ng San Isidro — status check

- Checked the current checkout on `main` (`a2c3c50`): San Isidro is the first built-in world. Its validated data contains 963 items, including 201 houses (two story houses), 40 vehicles (29 marked for traffic), two waterways and 12 fields. Revalidating that data leaves it unchanged.
- `node --test tests/worlds.test.mjs`: all three tests passed. These cover world validation, built-in protection/copying and selected buildings/vehicles in new towns; they do not establish visual quality or collision correctness.
- Live visual inspection was blocked: Computer Use denied access to the Chrome window. A read of the default local worlds endpoint (`127.0.0.1:4318/api/worlds`) also failed to connect. No live rendering, performance, walking, dialogue or video export was verified in this check.
- The app still describes worlds as unavailable for videos. No implementation changed; no provider requests, builds or exports were run. Earlier branch labels below are historical notes.

## 2026-12-31: Bayan ng San Isidro (on `feature/world-sample`, not merged)

- A second world that comes with WanderHub, laid out after the person's own map and listed first: river, creek, two bridges, national road, plaza with gazebo and flag, church, market, barangay and municipal halls, cemetery, health center, police, fire station, school and playground, terminal, bus stop, waiting shed, gas station, about 125 houses, and the province side with huts, chapel, farms, rice fields, lookout and mountains. All stories are meant to share it.
- Brought closer to the map: daylight, a winding river and dirt roads, sidewalks and crossings, more and two-storey homes, plaza lawns, forests, small people, more vehicles, and place names that show from high up.
- The remote province side was refined: nipa houses on posts with yards and lanes, a chapel, footbridges, carabaos, hens, haystacks, rows of vegetables and corn, people in the paddies, barns and steps up the lookout.
- In San Isidro the story's house is drawn on its own (story-house.mjs): a green home with capiz windows, a porch and yard, and a furnished kitchen. The characters and the table keep their places, so scene 1 plays as before.
- Trees, palms, bananas, bushes and the forest are redrawn with leaf textures and fuller shapes. Roads have asphalt, sidewalks, curbs, lane lines and manholes; dirt roads have wheel tracks and pebbles. Whole-town view fell from about 47 to 38 frames a second on this computer.
- The story's house now has four rooms: bedroom, living room, and the dining table with the kitchen, under one roof with a porch along the front. One neighbouring home made way for it. The "Living room", "Bedroom" and "Whole house" views show them.
- Walking follows rules (`worlds/walk.mjs`): never through walls, furniture or water; in by the doorways, up the porch and lookout steps, across rivers on bridges, keeping to streets when that is about as short.
- In the phone sample you can walk (joystick, keys or tap) and ride any parked or passing vehicle; traffic drives itself on the straight streets and waits for whoever is in the way. 105 of the 199 other homes now face a street with a paved walk to the door. Riding is not in the app's Worlds view or in videos yet.
- The solid 3D figures are gone at the user's request (the 3D Lia, the townspeople, the drivers): people are the story's drawn characters. A rider shows only on a bicycle, motorcycle or tricycle; passing traffic shows nobody.
- The roof now stays on when looking into a house; and so does the front wall now: it has real open windows, and the room views and scene 1 fly the camera in through them. The lens widens indoors.
- Fixed flickering floors and roads: flat surfaces millimetres apart are now told apart at any distance (logarithmic depth).
- Fixed the flickering kitchen floor in scene 1: the house's stone footing reached exactly the floor's height.
- Buildings and vehicles are simple solid shapes drawn by the app; only the story's house has an inside. Parts that never move are joined by material so the town draws fast.
- Checked in the desktop browser and at phone size; speed on a real phone is not checked. Videos still cannot use a world.

## 2026-12-31: The town (on `feature/world-sample`, not merged)

- The world that comes with WanderHub is now one town built from the outside drawings saved in Assets (16 buildings and the story's house) and the app's jeepney, tricycle and motorcycle, with streets, a plaza, rice fields and a cemetery. All stories are meant to share it.
- Assets, Worlds has "New world": name, time of day, and which buildings and vehicles. The app lays them out.
- A building is its drawing standing before plain walls and a roof; vehicles are flat drawings set a car's width apart. Only the story's house has an inside.
- Videos still cannot use a world. Speed on a phone is not checked.

## 2026-12-31: Story worlds, first step (on `feature/world-sample`, not merged)

- A world is data (`app/shared/worlds/`): streets, houses, a store, a market, trees and poles, built in 3D. A house gets an inside only when the world asks for one.
- Assets has a Worlds tab: look around, copy, rename, delete. One world comes with WanderHub. Videos cannot use a world yet, and worlds cannot be edited.
- `prototypes/world-sample/` shows the same world with the characters of "Tuwing Ika-Labimpito" (needs a local `story.json`).
- The main house now shows the saved "Harap ng berdeng bahay" and "Berdeng bahay: Kusina" drawings; without them it is a plain house.
- 3D character test (`app/shared/worlds/person.mjs`), shown only in the sample beside the drawn one. Videos still use the drawn characters.
- The sample plays scene 1 of "Tuwing Ika-Labimpito" in the 3D kitchen: the app's acting, the saved voices and sounds, captions and a new camera (a dive in from above the town, swings between shots, quick close-ups, a warm flash, fades) (`scene.mjs`, local `scene.json`). No music; the camera and positions are set by hand for this one scene.
- No video was exported.
- `tests/api.test.mjs` has 4 failures that also happen without this change.

## 2026-12-30: Restart no longer crashes while closing the old server (merged 2026-12-30)

- npm start stopped with an error when Windows could not close one of the old server's helpers, even though the server itself was stopped. It now says so and carries on, and still stops if the port stays taken.

## 2026-12-30: A passed video is not checked again (merged 2026-12-30)

- Check video no longer goes through every shot again when the video already passed as it is now, such as after Create with AI or on another device. Check again still does.
- tests/browser-video-check.mjs already fails on main at its first check; not fixed here.

## 2026-12-30: Continue carries on (merged 2026-12-30)

- Continue on a stopped or paused video goes straight on, without asking again.
- A shot kept as it is no longer stops Create with AI.

## 2026-12-30: One table in a room that has its own (merged 2026-12-30)

- A kitchen or dining room with its own table no longer gets a second one from the app.

## 2026-12-30: Something held by a seated person stays at their seat (merged 2026-12-30)

- A cane held by somebody sitting was drawn far from them, as if they stood. It is now drawn at their seat.

## 2026-12-30: Keep a flagged shot as it is in Check shots (merged 2026-12-30)

- What Check shots saw in a drawn shot (too dark, face out of frame and so on) has a Keep as it is button. It holds until that shot changes, and Check video uses the same list. Missing files cannot be kept.
- Show what I kept brings them back.

## 2026-12-30: Plates are one plate repeated, and a room's own table is the only one (on `feature/plates-and-one-table`, not merged)

- "Four plates", "Apat na plato" and the like are drawn as one plate and repeated that many times along the table, like cups and spoons. In hand they are stacked in one place. Stored designs are read this way too; nothing is redrawn.
- A place with a table of its own gets no second table in front of the people.
- Not finished: the plates on the table are still small in the close-ups of "Tuwing Ika-Labimpito", and things on the room's table in a reference view are not checked for every shot.
- Compared in scene 1 and 10 of "Tuwing Ika-Labimpito". No video was exported.

## 2026-12-30: Wiping a table really wipes it (merged 2026-12-30)

- "Ingat sa Pagtawid": Nanay moved a cloth through the air with her back to the table. In a reference view, whoever wipes now stands at the end of the room's table, turned to it, and the cloth goes over its top. Somebody behind a counter stays behind it; a place chosen by hand stays.
- A short wipe in a shot where somebody cries or is sad dries tears and stays as it was. The AI is told not to use wipe for tears or a face.
- Not covered: tables too high for the person (Mang Dado in "Ang Tatay sa Gate"), places without a reference view, and sweeping or washing, which have no movement of their own.
- Compared in six shots of three projects. No video was exported.

## 2026-12-30: Create with AI can stop at References (merged 2026-12-30)

- The popup has "Stop at References so I can choose them". The run stops once, after the story and the characters and before anything is drawn or any shot is planned. The project card then has "Choose references", which opens the References panel.
- After Continue, what was chosen is used as it is and what was left empty is drawn new, without looking through the saved designs. Without the checkbox nothing changes.
- An object that only comes up while the shots are planned is not offered at the stop; the AI handles it as before.
- Tried in a temporary app with a stand-in AI, at 1100 and 390 wide. Not tried with a real AI.

## 2026-12-30: A child stands in front of the grown-up who gives them something (merged 2026-12-30)

- "Bawal Umutang" was not exported because Aling Nena hid the face of Jun (boy) in "Gabi-gabi": while the pandesal is handed over the two stand close together, and the grown-up stood nearer to us.
- In a reference view a child who gets something from a grown-up, gives them something or holds their hand now stands just in front of them. Places set by hand stay.
- Measured with the check of Check video on that shot: 86% of the face was covered at the opening, now nothing, and 7% at most. No AI request, no video exported.

## 2026-12-30: The synopsis of the notes on a project card (merged 2026-12-30)

- A paragraph that begins with "Synopsis:" in the notes of a project is what its card shows, also before there is a plan. Without one the card shows the hook and the story arc of the plan, as before.
- Looked at with the real projects, without changing them: 18 of 20 have one; the other two have neither a plan nor a synopsis in their notes.

## 2026-12-30: No blur (merged 2026-12-30)

- The whole picture is always sharp. Before, the 3D styles showed the place behind a medium or close shot out of focus, and in a change of focus also whoever was not looked at. The user found that it looks off, and the AI look called people "blurred and faded".
- Removed with it: "Focus moves to" in the shot settings, and the rule that told the AI to plan it. Plans that have one stay valid and keep both people in one picture.
- The cooler colour behind the people, the glow and the darker corners stay.
- Compared in four shots of "Bawal Umutang". No video was exported.

## 2026-12-30: A synopsis on every project card (merged 2026-12-30)

- A card in Projects has a "Synopsis" that folds open: the hook and the story arc of the plan, ending included. It follows the plan and is changed there, in Creative Studio. A project without a plan has none.
- No AI request. The text of projects that are not open is read once for each version of their plan.
- Looked at in a temporary app with copies of three plans, at 1280 and 390 wide.

## 2026-12-30: Stories are told, not only summarised (merged 2026-12-30)

- The script instructions now ask drama, family, romance, mystery and horror stories for a first-person teller, short lines, a repeated sign, planted clues, two turns and an ending that answers the opening. A brief that asks otherwise comes first.
- It is also told which homes, places and things Wander has drawn, and to use the closest instead of inventing one.
- Not tried: a new script with a real AI.

## 2026-12-30: Check video stops only for what a viewer would notice (merged 2026-12-30)

- Small differences are shown as notes and can still be fixed; the video goes on. Everything else stops it until fixed or kept.
- The AI look is told the rules and marks each remark. Remarks saved earlier still stop the video until the scene is looked at again.
- Not tried: a new AI look with these rules, and the Check video window by eye.

## 2026-12-30: A hug looks like a hug (merged 2026-12-30)

- In a drawn place (Cinematic Cartoon 3D) two who hug now stand body to body, face the viewer and have their near arm across the other. Before, they held their hands out without touching.
- With something in the hands they stay at arm's length, as before.
- Arms cross in front; they do not go behind the back.

## 2026-12-30: Feelings, clothes, outdoor places and big things, for every video (merged 2026-12-30)

- Faces: a person keeps the feeling the plan gives them for the whole shot, also while they do something else or speak. Whoever is sad, afraid or angry no longer smiles in between and has a small speaking mouth. Without a planned feeling the face stays as it was. Only in the 3D styles (`app/shared/stick/shot-people.mjs`).
- Clothes: when a character has clothes for home, school, work, church, hospital or a ceremony, each shot takes those of its place, or the ones the shot itself names.
- Outdoor places: a yard, a porch, a doorway or a street never takes a saved room. It is made from the front of that house, or drawn new. One that was already made from a room is reported ("It is outdoors, but drawn as a room…") and drawn again once, with about one AI request; the old drawing comes back when no usable one arrives.
- Ground: a street, a lawn, a yard or a mat always lies under whoever stands on it. The AI sometimes planned it nearest to us, and then it covered people up to the chest.
- Check video now looks at a shot in the framing it shows. Before, a close shot in a reference view was checked as the whole place. It also reports a vehicle or a thing of the place that covers more than 60% of what shows of somebody below the chin; tables, counters, riders and people who lie down do not count.
- A vehicle in front of whoever the shot is about goes behind them, before the framing is changed. No AI request.
- The strict rule stays: every open remark stops the video, and the AI changes at most 8 shots in a run.
- Shots whose faces or clothes changed need their approval again and a new AI look.
- Not checked: how the three outdoor places of "Ang Bahay sa Kabilang Kanto" look once they are drawn again, because that needs AI requests. No video was exported.

## 2026-12-30: Ground that is drawn again stays behind the people (merged 2026-12-30)

- In "Ang Bahay sa Kabilang Kanto" the street of Scene 1 cut the picture in two and hid the lower half of everybody. The AI had drawn the path of the saved house again as a concrete street that stands on the floor at the very front, and the app put it there.
- A thing that was painted behind everybody now stays there when it is drawn again, whatever the answer says. Only furniture says itself where it stands.
- The street in that project was moved behind the people and otherwise kept as it was. The place and four shots of Scene 1 have to be approved again.
- The yard of "Bangko sa Harap ng Bahay ni Aling Pilar" in the same project has the same mistake and was not changed. No video was exported.

## 2026-12-30: A baby and a toddler for Cinematic Cartoon 3D (merged 2026-12-30)

- Two people after the sheets of the user, drawn as shapes in four views: a baby wrapped in a blue blanket, and a barefoot toddler in yellow dungarees. Next to a boy (0.75) the toddler is 0.6 and the baby 0.45 of a grown-up's scale.
- A story gives them by age (under one year, one to three years) or by words such as newborn, baby, sanggol, toddler and paslit. Other clothes or another blanket colour of the story win; a cap on a baby is not drawn. By hand they are "Cinematic baby" and "Cinematic toddler" in Assets.
- A baby has no arms and legs: beside a grown-up with free hands, standing or sitting, it is carried, asleep, in the new drawing; alone it stands as a bundle. A close-up of either is aimed at the face, which is lower than that of others.
- Storybook Cartoon 3D and the 2D styles draw an ordinary child instead.
- The joint check of the toddler still reports up to 2 outline points under the seat while sitting; the outline the app draws around a person covers them. The baby has no joints to check. No video was exported.

## 2026-12-30: Nobody and nothing stays in front of a face (merged 2026-12-30)

- Where the floor of a reference is narrow, people stand nearer to us and spread over the whole width instead of in one spot. Places the plan chose may be moved a little when a face is covered; places set by hand stay.
- People also step out from behind a gate, a tree or another thing of the place, and all moments the check looks at are looked at while they are arranged.
- A ladder is at most as high as a roof and stands behind everybody. Hats come off in bed, blankets held up stay below the mouth, and the head of a short person lies on the pillow.
- Whoever falls to the ground outside lies in front of the others and above the captions. Two people who each hug the other now step together.
- Whoever lies in bed in a building of which the story has only the front is now in the saved room with a bed of that same building: "Clinic: Street front" leads to "Clinic: Check-up room". The place in the story itself is not changed.
- A baby (somebody planned very small, beside a grown-up who stands with free hands) is carried in both arms, in a blanket. Shots drawn without a reference keep the old drawing.
- On a bed seen from its foot end people have their real size and a blanket that falls towards us. Nobody turns round in bed to look at somebody, and no wide skirt sticks out of the blanket.
- The check no longer counts long hair, shoulders under a blanket or lamp light as something that covers a face.
- Not part of this: small remarks of the AI still stop a video, and it may change only 8 shots at a time. No video was exported.

## 2026-12-30: Project filters fit a phone and tell every state (merged 2026-12-30)

- The tabs of Projects are now Running, Continue, Review, Drafts, Finished and All, each with its number of videos in a colour of its own. The numbers follow the name and date filters. "In progress" is gone: it is split into Running, Continue and Drafts.
- Continue holds what stopped, was paused or was cancelled, also when every shot is approved. An exported video stays under Finished until it changes.
- The six tabs share one row and the search shares one with a Dates button, which unfolds the two dates. On a phone this is about 106 pixels high instead of 193. An empty date says "Any day".
- Not checked on a real iPhone.

## 2026-12-30: A lost reply no longer leaves "Load failed" on a project (merged 2026-12-30)

- When a phone lost the reply to Continue, Pause or Cancel, the card kept the raw browser error ("Load failed") until the page was reloaded, although the press had arrived.
- The card now says in plain words that the connection was lost, and drops the message once it shows that the press went through. A press that did not arrive stays told.
- Why the reply was lost is not known. `/api/state` is still about 32 MB and was slow while two videos were made.

## 2026-12-30: The final video is drawn with the graphics chip (merged 2026-12-30)

- An export was drawn by the processor, one frame at a time. It now uses the graphics chip where there is one, two frames at a time (`withChip` in `app/server/export/native.mjs`).
- When that breaks off before every frame is there, the processor draws the video once more, as before. Not after a cancel, without disk space or without the needed programs.
- Single 1080p frames of two shots of "Ang Bahay sa Kabilang Kanto", with the settings of the renderer: 4.8 frames a second instead of 1.3, and the pictures look the same.
- Not checked: a whole video, its length and its sound. No video was made.

## 2026-12-30: Create with AI skips unchanged shots in its checks (merged 2026-12-30)

- The shot check and Check video look at the same pictures. A run now remembers what it saw of each shot and draws it again only when something it is drawn from has changed: people, place, drawings, words, captions, camera, length or style. Any difference in that data counts as a change.
- A redrawn object counts only for the shots that show it. Moving a shot to another time in the video counts only when it has a shake, a scrolling layer or an effect.
- Recordings are still listened to in Check video every time. A new run, also after Continue, starts with a full look. Check shots and Check video opened by hand work as before.
- Compared on a copy of "Ang Bahay sa Kabilang Kanto", all 50 shots: 38 seconds instead of about 2 minutes when nothing changed. After changing a caption, a time of day and a drawing, 9 shots were drawn again in 57 seconds instead of 128, with the same remarks for every shot as a fresh check. No whole run was timed.

## 2026-12-30: The checks draw with the graphics chip (merged 2026-12-30)

- The hidden browser that checks shots, looks for framings and draws pictures for the AI look was told to draw with the processor. It now uses the graphics chip where there is one (`app/server/page-checker.mjs`).
- When the chip fails, also halfway, the same question goes to the processor, which stays for the rest of that check. A chip that stopped working is not counted as a fault of the shot.
- Compared on a copy of "Ang Bahay sa Kabilang Kanto", all 50 shots: 2.0 minutes instead of 8.8, the same remarks for every shot, and the same new framings for the 6 shots tried (76 seconds instead of 396).
- The final video is still drawn by the processor. A real failure of the chip was only tried with stand-ins.

## 2026-12-30: Objects that no saved design fits are drawn (merged 2026-12-30)

- Once a workspace has a saved object, Create with AI first asks whether a saved design fits. The answer "none" was kept for places but thrown away for objects, so the same question was asked again and the object was never drawn. Check video then refused the video.
- "None fits" is now kept for objects too, and the object is drawn next (`app/server/creative/saved-homes.mjs`).
- Checked with the real last answers of "Ang Bahay sa Kabilang Kanto" (9 objects) and "Ang Tatay sa Gate" (8): all go on to be drawn, and earlier drawings stay as they are. No new AI request was sent and no whole run was made with the fix.

## 2026-12-30: Create with AI checks only the changed scenes again (merged 2026-12-30)

- After moving captions off faces or changing a camera, the shot check looked at every scene and listened to every recording again. Now it looks again only at the scenes that were touched and keeps what it found in the others.
- The first check still covers everything. So do the check before an export by itself, and Check video before the final video.
- Compared in the real browser on a copy of "Ang Bahay sa Kabilang Kanto": two scenes and the recordings, captions of one scene moved. Kept results plus that one scene are the same as checking all of it again (caption remarks 8 before, 5 after).
- Its real run moved captions in 3 of 10 scenes, so a repeat check now draws 3 scenes instead of 10. A whole Create with AI run was not timed.

## 2026-12-29: Sign in to Claude from the AI Provider page, also on a phone (merged 2026-12-29)

- When Claude Code is signed out, its card shows Sign in: open the Claude page on the device you are using, approve, paste the code it shows, Finish sign-in. The computer itself is not needed.
- Check status said "Available" while Claude was signed out, because Claude Code lists its models anyway. It now checks the sign-in too, also when the page opens with Claude as the active provider.
- The code goes straight to Claude Code (`app/server/creative/claude-sign-in.mjs`). It is never saved, logged or repeated. Only Claude's own address is shown as a link. An unfinished sign-in ends after 10 minutes.
- Coming back to a reloaded page keeps the open sign-in. A wrong code ends it, and Sign in starts a new one.
- Codex sign-in is unchanged: it opens on the computer.
- Tested with a stand-in for Claude Code at phone size, and with the real one up to a made-up code, which it refuses. A real code was not tried: only the account owner can get one.

## 2026-12-29: The three largest server files are split by job (merged 2026-12-29)

- Code was only moved, not changed. `sequence/production.mjs` 2,969 to 737 lines, `creative/engine.mjs` 1,545 to 363, `app/server/index.mjs` 1,466 to 611.
- Scene production (`app/server/sequence/`): `tables`, `shot-video`, `pictures`, `sounds`, `captions`, `voices`, `takes`, `line-timing`, `approvals`, and `common` for shared helpers. Loading a plan, the overview, building the shots and the preview stay in `production.mjs`.
- Creative planning (`app/server/creative/`): `tables`, `plan-repairs`, `plan-approvals`, `rejected-answers`, `generation`, `ai-questions` and `common`. Reading, saving and the settings stay in `engine.mjs`.
- Addresses (`app/server/routes/`): `transfers`, `stories`, `audio`, `media`, `scenes`, `sequences`, `projects`, tried in the same order as before. Reading and answering a request is in `app/server/http.mjs`.
- Checked: every old line is still there, no undefined names, a new workspace gets the same 324 tables and indexes, 481 read requests on a copy of the real data and 252 changing requests on a test project answer the same (only the free disk space differs).
- Tests: 1,268 results compared before and after in 190 files. 1,101 pass both times, 136 are skipped both times, and 29 fail both times for the same reason (mostly Windows file locks and `python3` missing). Two change from run to run (below, and "a draft can be cancelled"). Typecheck clean.
- Not run after the split: four tests that make a real video.
- Known, also on the old code: the test "the music is lowered while the voice speaks" fails now and then, because it asks for the second mix before the first has let go.

## 2026-12-29: A complete backup works again for long projects (merged 2026-12-29)

- A complete backup, and the export of a long project, stopped with "Structured record exceeds dependency scan limits". One record could hold 500,000 values; the longest plans hold 1.5 million, mostly numbers of their drawings.
- The limit in `app/server/transfers/records.mjs` is now 20 million. The size of all records together stays limited (400 MB; 325 MB used here).
- Checked on a copy of the real data: backup 1.4 GB in 80 s (17 projects, 8,125 records, 1,296 files). Restored into an empty workspace: every media and export file identical, all record tables the same except the rows about the backup and restore themselves.
- Known: while a backup or restore works, the app does not answer for a few seconds at a time (up to 8 s for a backup, 34 s for a restore). No other work can run at that time.
- Not in a backup, as before: voice engines and models, the OpenRouter key and Facebook sign-in, and files WanderHub did not make (`workspace/backups`).

## 2026-12-29: Saved plan versions store each drawing once (merged 2026-12-29)

- Every saved version of a plan kept its own copy of all place drawings: 728 of 782 MB of history here, for 28 MB of different drawings.
- Now each different drawing is stored once for a project (`creative_history_drawings`), and a version names the ones it uses (`app/server/creative/saved-versions.mjs`). Versions that still hold their drawings read the same.
- The first start copies the database once to `workspace/db-backups/before-smaller-history.sqlite`, then changes old versions one by one, each only when it reads back exactly the same. On a full disk it is skipped and the app still starts.
- Measured on a copy of the real data: database 1,039 MB to 345 MB, all 390 versions identical, first start 63 s once, later starts about 1 s. The safety copy (1,039 MB) stays until it is deleted by hand.
- Restoring a version, project packages (also older ones) and deleting a project handle the drawings.
- Found, not fixed: a complete backup of this data is refused, on main too. The records were too large (975 MiB, the limit is 400; now 325), and single long plans exceed the 500,000 value scan limit in `transfers/records.mjs`. That second limit still stops it, and also the export of a long project.
- Pre-existing on main (Windows): `tests/retire-generation.test.mjs` 4 failures, a busy file while cleaning up.

## 2026-12-29: Fixes from the whole-repo audit, part 1 (merged 2026-12-29)

- The studio's state reply leaves out the stick designs of the approved plan the review compares (about 12 MB less for a long project). The server keeps them.
- The Audio Clone page asks for names only (`/api/project-list`), not the whole state (60 MB for 17 projects).
- `stick3d-cutout` "animal body" test compared a whole-picture box that the floor and light change. It now compares the figures' outlines. Finding: with a clean measure, an animal's torso is the same size as a person's in the 3D cut-out, so animals are not wider yet.
- Finding: Edge voice lines failed ("did not answer") because the app itself froze for 5 to 25 seconds at a time, so connecting to the service ran out of time. Repeated freezes in a small test gave the same failure.
- The freezes: every refresh parsed every long plan several times and walked through all saved versions (hundreds of MB), and a changed project copied the whole plan, drawings included, once for every shot.
- Now: one plan version is parsed once and shared (`app/server/creative/plan-cache.mjs`, read only), two indexes answer the version lists, drawings are not copied for each shot, and a take that waits for review no longer makes every shot be worked out again.
- Pages that ask at the same moment share one answer, and it is compressed off the main thread.
- How loud each recording is, is kept in `workspace/loudness.json`. The first start after this update measures all recordings once (up to 20 seconds).
- Measured on a copy of the real data, longest freeze: first refresh after a start 81 s before, 7 s now; normal refresh 3.8 to 5 s before, 0.3 to 0.7 s now; after a real change 1.5 s. The project data in the replies is identical. Under heavy page load 8 of 8 real Edge lines were recorded.
- A failed Edge line now says why (took too long to connect, refused, cut, no internet), without the line's text.
- Not done: creative history keeps full copies of the drawings (about 780 MB here), and `app/server/sequence/production.mjs` is not split.
- Pre-existing on main: `tests/api.test.mjs` 4 failures (media replacement, startup restore, project deletion).

## 2026-12-29: Three camera moves in the two 3D styles (merged 2026-12-29)

- Cinematic Cartoon 3D and Storybook Cartoon 3D only. Other styles, and shots without a move, are drawn exactly as before.
- Focus change: one person is sharp and the other soft, then the focus goes over in .3 seconds, at the first word of that person's line when it is near.
- Strong move in: on the person in focus when they cry, get angry, are afraid or surprised (intensity .5 or more), or when chosen.
- Pull back: starts close on one person and shows quickly who else is there.
- Medium and close shots lean in about twice as fast and have a soft background. Everybody stays inside the picture. This also reaches shots seen from a reference view, where the camera stood still before.
- The AI planner knows the moves. Shot editor: Camera has "Strong move in" and "Pull back"; "Focus moves to" with a time for two or more people.
- New: `camera-moves.test.mjs`; `browser-stage3d-editor` uses the controls. No video was exported. Not tried on an iPhone or with a real AI plan.
- Known: the animal shape test in `stick3d-cutout` fails on main too.

## 2026-12-29: A compact Info popup with toggles (merged 2026-12-29)

- Projects → Info: the ring is smaller, and scenes, video length, characters and AI requests are one row in the same card.
- Every step with details is a toggle. Done steps are closed; the step it works on, or stopped at, is open. A step stays the way the user left it and closes by itself when it is done.
- The same note from a run that was continued is shown once.
- `browser-pause-run` checks the toggles on a phone and a computer. Live after the next restart.

## 2026-12-29: Pause and Info while a video is made (merged 2026-12-29)

- Projects: a running video has "Pause" beside "Cancel". The answer the AI is working on is finished and saved, then nothing new starts. Scene planning and the AI look stop between two scenes. Voice recording and the render stop at once and are done again later.
- A paused video stays paused after a restart. "Continue" goes on from there and asks to confirm the AI requests, as before. "Cancel" still stops at once, also while pausing.
- "What it did" is now an "Info" button beside Cancel or Refresh. Its popup shows a progress ring, what is done now and for how long, scenes, video length, characters and AI requests, each step with its results and times, what is still to do, and every AI request and job. It stays current while it is open.
- The run now tells the names of what it draws and when each thing was done. Notes from before this change have no time.
- New: `run-info.tsx`, `GET /api/projects/<id>/autopilot/made` (counts of one project), tests `pause-run` and `browser-pause-run` (phone and computer), one more in `two-videos-at-once`. 40 related tests pass. Not tried with a real AI yet.

## 2026-12-29: Stories with long descriptions, and a larger idea box (merged 2026-12-29)

- A script was thrown away with "Invalid description." when the AI described a place in more than 600 characters. It was never told that limit, and a new try did not say what was wrong.
- A character, place or prop may now have 1,200 characters. The AI is told the length of every text before it writes a script, missing scenes or cutaways.
- After a refused script, the next request says why it was refused. The message names the text and its length.
- Requests that carry a saved story, such as shot planning, may be 60 KB instead of 28 KB. Half of 28 KB was the app's own rules, so a longer story would have failed there next.
- Five stories that were refused for this now pass the check. On a copy of the data a refused story loaded through "Review saved AI result" without a new AI request. Not tried with a real AI yet.
- Creative Studio → Project: the idea box is five lines tall, and the title and the idea are under each other at full width on a computer too. Checked at 390, 820, 1366 and 1920 pixels.
- New test: `long-descriptions`. Related tests pass, except six older ones: four in `api`, one in `planned-motion-repair` and one in `openrouter-connection`.

## 2026-12-29: A safer last step before the export (merged 2026-12-29)

- From a review by Codex, checked against the code; the second point was found while checking.
- Projects → "Export the video" and "Export again" only export. They ask no AI and change nothing. When the video changed since Check video passed, it is checked first; what is wrong is said and nothing is exported. "Let the AI fix it" starts the full run. Before, the button ran every step again and could change the reviewed video.
- Create with AI and "Trim silent time" leave alone what somebody marked "Keep as it is".
- "Keep as it is" belongs to the shot's picture and length. A change by hand or by the AI asks again; the app's own small fixes carry the choice along. Choices saved before count for the shot as it is now.
- The server remembers which version passed Check video (`video-check.mjs`, table `video_check_passed`) and refuses the export of a whole video without it. One scene can still be exported. Every finished project needs one new check before its next export.
- New tests: `video-check-gate`, `browser-export-only` with a stand-in renderer, and four in `autopilot-repairs`. Related tests pass. Three older tests fail, before this too: one in `facebook`, `timeline`, and "a face the picture never shows" in `browser-autopilot`. Six slow tests that render real videos were updated and not run. No video was exported and no real AI was used.

## 2026-12-29: Less text in Format and Workflow (merged 2026-12-29)

- Shots per scene: the first choice says "AI decides" only. "Usually 2-3" was out of date; the older plan instruction that still said "normally 2 or 3" now says "as many as the scene needs".
- Workflow no longer shows "Production model: Full-frame shots". It was a fixed label that controlled nothing.
- The Length and Format browser test at phone and computer size and 108 related tests pass. Two lines of `tests/browser.mjs` that looked for the label were taken out; that long test was not run. No plan was made with a real AI.

## 2026-12-29: Longer lengths and an automatic length in Creative Studio (merged 2026-12-29)

- Format → Length now lists 6, 7, 8, 9 and 10 minutes too.
- "Automatic (depends on the story)" lets the AI choose the length while it writes the script, up to 10 minutes. The video is then as long as its scenes add up to, also after a scene is edited or a new script is written (`autoLength`, `storyLength` in `schema.mjs`). A fixed or custom length must still match exactly. New videos still start at 30 seconds.
- Create with AI says "as long as the story needs" until there is a script. Its number of AI requests is then a guess from about 12 scenes, so a long story can stop and ask for more.
- New server tests with a stand-in for the AI, the browser test of Length at phone and computer size, and 164 related tests pass. Not tried with a real AI.

## 2026-12-29: A custom length in Creative Studio (merged 2026-12-29)

- Format → Length has "Custom length" at the end of the list, with a box for minutes and one for seconds. Any whole number of seconds from 3 seconds to 10 minutes can be used, the limit the server already had.
- A length that cannot be used, or that has fewer seconds than scenes, is explained there and the last good length stays. Projects that already had an unusual length show it in the two boxes.
- A new browser test types, checks, saves and reloads a custom length at phone and computer size. Two older browser tests (`browser-studio-defaults`, `browser-world3d-selectors`) fail, on the version before this too. No AI plan was made with a custom length.

## 2026-12-29: Sound and lag of the preview on an iPhone (merged 2026-12-29)

- The user's iPhone showed "No sound is coming through" and lagged in the scene "Pag-uwi". That scene has 28 sounds from 9 files, up to 18 of them open at once, each with a player of its own. This is the likely cause of the silence; it could not be proven without the phone.
- On an iPhone each sound file is now fetched and decoded once and played from memory on one sound path (`phone-sounds.ts`), handed over up to 8 seconds ahead. The picture follows the clock of that path. It waits, 3 seconds at most, only for the first sounds after Play or a jump. Other browsers play sound as before.
- What stands still in a room is laid down again instead of painted for every picture, as long as the camera stands still. Before, a shadow made anew cost the whole house. The preview draws at most 30 pictures a second.
- Measured on a simulated phone, the 28 seconds of "Pag-uwi": 29.0 s instead of 34.6 s when slowed 2 times, 29.5 s instead of 40.9 s when slowed 4 times; all 28 sounds were handed over in time.
- Known limits: the number of pictures a second did not rise in that simulation (about 5), so movement may still look choppy. On an iPhone, a playback speed other than 1 also changes the pitch.
- 449 drawing and story tests pass, and so do the Audio Mixing, intro, livelier and Video Production tests in a browser. Three older browser tests (`browser-scene-12s`, two in `browser-scene-navigation`) fail, on the version before this too. Not tried on a real iPhone. No video was exported.

## 2026-12-29: School shoes and a paper bag among the objects (merged 2026-12-29)

- Assets → Objects has two new ready-made things: "School shoes" (whole, front, back, left, right, and broken with a loose sole tied up with string) and "Paper bag" (front, back, left, right). They are drawn as shapes after the user's two pictures, which were only looked at and are not stored. The user approved both.
- In a shot, the list "is seen from" chooses the side of a small thing, or Broken. The AI planner is told when to use these sides; this was not tried with a real AI request.
- A paper bag now stands on a table. It was laid flat like a sheet of paper because of its name. Shoes now stay on the floor indoors instead of on a table. Both hold for all projects.
- Known limit: when a shot also has something on the large front table, shoes on the floor show in front of the tablecloth.
- Checked in Cinematic Cartoon 3D and Storybook Cartoon 3D: held, on the floor, on a table and outside. The tests of ready-made things, phone sides, designs and placement pass, and so do the Objects page and the new list in a browser. In a wider run 9 of 746 tests failed; the same 9 fail on main without this change.

## 2026-12-29: A construction site in 9:16 and 16:9 (merged 2026-12-29)

- An unfinished two-storey building is in Assets as three places: "Harap ng construction site" (the open gate from the road), "Construction site: Bakuran" (the yard) and "Construction site: Loob ng gusali" (inside, with a work table). Each has a drawing for 9:16 and one for 16:9. The user approved all of them.
- They are drawn as shapes after the user's six pictures. The pictures were only looked at and are not stored. The app's code did not change; the places are saved data.
- The simple front drawings, used when a shot has no matching view, have at most 1,377 shapes and stay behind the people.
- Checked with standing people in Cinematic Cartoon 3D and Storybook Cartoon 3D, and with 18 related tests. Not tried in a project. No video was exported.

## 2026-12-29: A cemetery in 9:16 and 16:9 (merged 2026-12-29)

- Libingan ng San Roque is in Assets as three places: "Harap ng sementeryo" (the gate with its name), "Sementeryo: Daanan" (the walkway between the tombs) and "Sementeryo: Mga nitso" (close to the blue tomb). Each has a drawing for 9:16 and one for 16:9. The user approved all of them.
- They are drawn as shapes after the user's six pictures. The pictures were only looked at and are not stored. The app's code did not change; the places are saved data.
- The simple front drawing of a place, used when a shot has no matching view, must stay below about 2,000 shapes. With more, the last ones are drawn over the people. The three have at most 1,202.
- Checked with standing people in Cinematic Cartoon 3D and Storybook Cartoon 3D, and with 18 related tests. Not tried in a project. No video was exported.

## 2026-12-29: A school in 9:16 and 16:9 (merged 2026-12-29)

- San Isidro Elementary School is in Assets as six places: "Harap ng paaralan" (the gate with its name), "Paaralan: Bakuran at palaruan", "Paaralan: Pasilyo", "Paaralan: Pinto ng silid-aralan", "Paaralan: Silid-aralan, harap" and "Paaralan: Silid-aralan, likod". Each has a drawing for 9:16 and one for 16:9. The user approved all of them.
- They are drawn as shapes after the user's twelve pictures. The pictures were only looked at and are not stored. The app's code did not change; the places are saved data.
- In the classrooms the pupils sit on the drawn chairs, seen from behind towards the blackboard and from the front towards the back wall. Nobody can sit on the swings: they are part of the drawing.
- The light under the trees is drawn as soft patches on the ground. There are no rays.
- Checked with standing and seated people in Cinematic Cartoon 3D and Storybook Cartoon 3D, and with 45 related tests. No video was exported.

## 2026-12-29: Every footstep is heard (merged 2026-12-29)

- The app's own footsteps are several different steps in one file. Only the first of them had the right length; the others were given a length below zero. The preview left those out, and the exporter reads such a length as "unknown" and plays on to the end of the file.
- Every step now has its own short length. Rain and the other sounds are unchanged.
- In the saved projects only Bago ang Lunes V2 has such steps: 95 of its 117 sounds, in 12 shots. Of these one was approved ("Dumating si Mara") and has to be approved again. All other projects keep every approval, checked on a copy with the recordings.
- The player readied only the sounds of the next shot. A later sound of the shot already playing was opened at the moment it was due, began at the wrong place of its file and then jumped. Now everything due in the next 8 seconds is ready, so each step starts on time. This also ends the now and then failure of browser-audio-mixing ("no sound is moved while it plays").
- The tap on Play on an iPhone now readies 48 sounds instead of 24, because the busiest scene needs 28 at a time now that all steps play. Each is readied once, not at every tap.
- Checked in Chrome made to follow the iPhone's rule for sounds: "Tanghalian" and "Pag-uwi" play to the end with no sound refused. Not checked by ear, on a real iPhone or in an exported video.

## 2026-12-29: The preview no longer stops on an iPhone when a sound starts later (merged 2026-12-29)

- An iPhone plays a sound only when that very sound was started or loaded in a tap. The player made a new one for each voice, footstep and piece of music while it played, so the first that came due too long after the tap was refused, and the whole preview stopped with "Preview audio could not play".
- The tap on Play now readies 24 empty sounds, and everything that comes due later uses one of them, again and again. The busiest saved video needs 9 at a time.
- One sound that still cannot play is left out: the picture and the other sounds go on, and a line says to tap Pause, then Play.
- Checked in Chrome made to follow the rule in Safari's source, on a copy of Bago ang Lunes V2: "Pag-uwi" stopped at its first footstep before, and now plays all 28 seconds. Not checked on a real iPhone. No video was exported.

## 2026-12-29: The Assets page opens faster (merged 2026-12-29)

- Assets reads only the names of the saved designs first, as the Choose popup does. Each drawing is read and drawn when its card comes into view, and kept while the page is open.
- Pressing a button on the page redraws only the card it changes. Before, every saved picture was drawn again.
- Measured at phone size with the real saved places, 20 Mbit/s and a slowed processor: Houses & Interiors 2.6 s (it was 17.4 s), another view of a home 0.9 s (5.7 s), Outside Environments 1.8 s (7.5 s), Objects 0.2 s (1.1 s).
- Checked: the browser tests of Assets and of the Choose popup, related tests, types, and the home popup at phone and desktop size. No video was exported.

## 2026-12-29: My library opens faster, and a wooden table and chair (merged 2026-12-29)

- Choose environment and Choose: the popup reads only the names of the saved designs first. Each drawing is read and drawn when its card comes into view, and kept while the page is open. Before, every opening read all saved drawings (74 MB, 12.9 MB compressed).
- Measured at phone size with the real saved places, 20 Mbit/s and a slowed processor: cards after 0.3 s, the pictures on screen after 5 s (it was 20 s), and 1.3 s when opened again.
- New ready-made objects: Wooden table and Wooden chair, drawn as shapes from boards and posts. Somebody can sit on the chair. The AI can name them instead of drawing a plain wooden table or chair again.
- Assets still reads all saved drawings at once.
- Checked: related tests, the popup and Assets browser tests, types, and pictures in Cinematic Cartoon 3D and Storybook Cartoon 3D. No video was exported.

## 2026-12-29: Choose environment shows places in the shape of the video (merged 2026-12-29)

- Scene Production, References, Choose environment: the pictures were always drawn 4:3, so a 9:16 place had empty sides. They now have the shape of the project's video, in both tabs.
- My library shows a building as one card with its views (Harap, Sala, ...), as in Assets. Pressing a view draws only that card again. Use takes the view that is shown.
- The popup opens on My library, which is now the first tab.
- Choosing for an object: the pictures are wide, as in Assets, so the jeepney is not cut off. It still opens on My library, or on Ready-made when the app has a drawing for that object. Choosing for characters is unchanged.
- Checked: the browser test of the popup with new checks, related tests, types, and the real saved places at phone and desktop size in 9:16 and 16:9. No video was exported.

## 2026-12-29: Church in 9:16 and 16:9 (merged 2026-12-29)

- Saved to Assets, no code: Simbahan, a church with four views (outside, facing the altar, facing the door, a pew up close), each in 9:16 and 16:9. Drawn as shapes in code after the user's pictures, which are not stored.
- People sit on the drawn pews in the three views inside; no other chairs are added.
- Checked with preview frames in Cinematic Cartoon 3D and Storybook Cartoon 3D, with people standing and sitting. No video was exported.
- Not checked: night, rain and closer shots in these places. Seated people who face the camera look a little like standing; that is the app's sitting pose.

## 2026-12-29: No Stickman Designs tab in Assets (merged 2026-12-29)

- Assets has three tabs now: Artwork & Media, Motion & Effects, Audio. The saved places and objects were in Stickman Designs too; they stay in Houses & Interiors, Outside Environments and Objects.
- Delete moved from that tab to the card of every saved place and object. It deletes the view that is shown, after a question; projects keep their copies. What the app draws itself cannot be deleted.
- A character or an effect saved to the library is not listed in Assets any more (there are none now). References still offers saved ones.
- Checked: the browser test of Assets with a new check of Delete, related tests and types. No video was exported.

## 2026-12-29: Palengke in 9:16 and 16:9 (merged 2026-12-29)

- Saved to Assets, no code: Palengke, a public market with four views (outside, main aisle, vegetable stall, fish section), each in 9:16 and 16:9. Drawn as shapes in code after the user's pictures, which are not stored.
- In the vegetable stall the first person is the seller behind the counter and the second is the customer in front of it.
- Checked with preview frames in Cinematic Cartoon 3D and Storybook Cartoon 3D, with 2 or 3 people. No video was exported.
- Not checked: night, rain and closer shots in these places.

## 2026-12-28: Four places outdoors in 9:16 and 16:9 (merged 2026-12-28)

- Saved in Assets > Outside Environments, each in 9:16 and 16:9: Rice field pathway, Province terminal, Province waiting shed, City terminal. Drawn as shapes in code after the user's pictures, which are not stored.
- People sit on the drawn benches: up to 4 in the province terminal (3 in 9:16), 3 in the waiting shed, 2 on each of the two benches in the city terminal.
- The province terminal also has a parked motorcycle, which is not in the picture; the user asked for tricycles and motorcycles.
- A place with "waiting shed" in its name now counts as outdoors. Before, it was listed under Houses & Interiors and lit like a room.
- Checked with preview frames in Cinematic Cartoon 3D and Storybook Cartoon 3D. No video was exported.

## 2026-12-28: Bahay na sawali in 9:16 and 16:9 (merged 2026-12-28)

- Saved to Assets, no code: Bahay na sawali, a bamboo house with five views (outside, living room, dining room, kitchen, bedroom), each in 9:16 and 16:9. People sit on the drawn bench, chairs and porch and lie in the drawn bed.
- Found, not changed: a plain front drawing of a place with more than about 2,000 shapes is drawn in front of the people. The five plain drawings stay below that.
- Not checked: night and rain in these places. No video was exported.

## 2026-12-28: No automatic light ray in Storybook rooms (merged 2026-12-28)

- Storybook Cartoon 3D no longer puts a ray of light in every room by day. It comes with the atmosphere "Sunrays", as in Cinematic Cartoon 3D. Night, other atmospheres and the outside look as before.
- This also changes rooms in projects that exist: a shot shows rays again when its atmosphere is set to Sunrays.
- The two flat styles are not changed.
- Saved to Assets, no code: Berdeng bahay, a house with four views (outside, living and dining, kitchen, bedroom), each in 9:16 and 16:9.
- Not checked: no video was exported.

## 2026-12-28: Sun rays only when chosen, a Karinderya in 16:9 (merged 2026-12-28)

- Cinematic Cartoon 3D no longer puts beams of sunlight in every room by day. They come with the atmosphere "Sunrays", in Assets, in References and in a shot. Other atmospheres and the outside look as before.
- This also changes rooms in projects that exist: a shot shows beams again when its atmosphere is set to Sunrays.
- Approved for Assets: the three saved Karinderya places also in 16:9. Their 9:16 drawings stay as they are.
- Not checked: no video was exported.

## 2026-12-28: A hospital in 9:16 and 16:9 (merged 2026-12-28)

- A saved place can hold a drawing for tall videos and one for wide videos. Every video uses the one that fits its shape: when shots are planned, when a shot follows the place, in "Match reference view", in Check video and in Adjust. Places with one drawing work as before.
- Assets, Houses & Interiors and Outside Environments: a "Video shape" choice, 9:16 or 16:9. It is also in the popup of a building.
- A hospital, an office or a shop is never given to a family as its house.
- Approved for Assets: Hospital with Exterior, Lobby, Ward and Private room, each in both shapes. People sit on the drawn sofa, armchair and waiting benches and lie in the beds.
- Not checked: a real AI plan with the hospital, and no video was exported.

## 2026-12-28: Smoke from the pot, one table in the kitchen, a male narrator (merged 2026-12-28)

- In a room, smoke rises from the pot or pan, or from the stove when there is none. It no longer floats over the floor. Outdoors it is as before.
- People work and eat at the table the room already has. The app no longer adds a second one there, and nobody seems to stand on the table.
- A table is as far away as its legs show. In the saved rooms this moves only the table of the kitchen in Bago ang Lunes V2.
- Low coffee tables, and tables nearer the camera than people belong, are not used for work: there the app's own table stays.
- When the story does not say who tells it and nobody chose a voice, the narrator is a man. A woman or child named by the story, and voices chosen by hand, stay. Videos with recordings keep the voice they have.
- Not checked: a full Check video in the app, and no video was exported.

## 2026-12-28: The check judges things as they are drawn (merged 2026-12-28)

- "Bago ang Lunes V2" was not exported because of a frying pan "much larger than a person" and a restaurant table "on one leg". The first pan was fine: the check read the size it was designed at, not the size the app draws it. The table was in the flat drawing of the restaurant, which no shot shows.
- That false message made Create with AI draw the pan again, twice as large and marked as a big thing. Big things are not made smaller, so then the pan really filled the kitchen.
- Now the check leaves out things the app draws at a real size, and judges a place with a view only when a shot shows its flat drawing.
- "Fix this" keeps how big a thing really is. A wish of the user can still change it.
- Kawali, palayok, kaldero, kaserola and wok have a real size, like pot and pan. This also repairs the pan in the project, without a new drawing.
- When hands work at a table in a drawn room, other things lie on that same table. Before, they lay hidden on the room's table behind it.

## 2026-12-28: Lying in bed (merged 2026-12-28)

- Somebody could hang slanted across the bed for a whole shot, because lying down took as long as the plan said they lie. Now whoever lies at the start of a shot indoors is in bed at once, and lying down later takes 1.4 seconds.
- Holding the hand of somebody in bed: the meeting point turned with the body, so the hand went up into the air. Now both hands go to one point over the chest.
- The visitor stands beside the chest, behind the bed, also in a 3D world. In a drawn room, where the bed is at the wall, they stand in front of it and take the near hand. The face stays free.
- The blanket lies at the waist for the whole shot when the arms are used, so sleeves are not cut off from the shirt and it does not hop.

## 2026-12-28: People really hold, take, drink and eat things (merged 2026-12-28)

- Before, a thing in somebody's hands was placed on its own, near the wrist, after the pose was made. The drawn hands came from a different skeleton, so plates floated and cups went through the face.
- Now every thing has points where hands take it: under a plate, around a cup, at a bag's handle, at both sides of a big thing. The hands go to those points, and the thing is drawn exactly where the hands are. This is one system for all things, in `app/shared/stick/grips.mjs`.
- Every use has the same steps: reach, contact, carry or use, return, release. The thing moves only while a hand is on it. Arms keep their lengths.
- A plate rests on one hand from below, level, in front of the body. The other hand is at the far rim, or free.
- Drinking: the rim comes to the lips, the cup tilts, a pause, and back. Eating: a spoon or a little food goes to the open mouth, then chewing. The plate stays.
- Hands, things and body are drawn in the right order, also in a 3D world. A thing in a hand is drawn at the same moment as that hand.
- Just before somebody turns to the side, the thing is already on its way there, so it does not step sideways.
- Known limits: arms are flat drawings, so a forearm cannot point at the viewer and elbows stand out a little. The body still turns from front to side in one step. Fingers are fixed drawings of a hand and do not close one by one.

## 2026-12-28: Shots follow the approved picture of their place (merged 2026-12-28)

- "Bago ang Lunes V2" showed other rooms in the preview than in References. A shot used the picture of the approved place only when that was chosen while the shot was planned. 39 of its 47 shots were planned before the house was chosen.
- Now a shot shows the approved view of its place, also when the place got it later. Preview, checks and export use the same rule.
- A view turned off by hand stays off.
- People, seats, beds and the framing are placed again to fit the room.

## 2026-12-28: The check no longer stops long 3D videos (merged 2026-12-28)

- Create with AI stopped at the check step of long 3D videos, and Continue failed the same way. The app drew all shots in one question to the hidden browser, which gives up after 3 minutes. The 47 shots of "Bago ang Lunes V2" need almost 4.
- The check now goes one scene at a time and then listens to the recordings. The longest scene takes about 28 seconds. The progress line says which scene it is on.
- New framings are now asked for one shot at a time, and the pictures for the AI look one scene at a time, for the same reason.

## 2026-12-28: References use your saved houses and things (merged 2026-12-28)

- Drawing a place first looks through the saved designs, in one AI request for all places and objects together. A saved house, jeepney or thing that fits is used as it is.
- When no house fits, the AI changes a copy of the closest one: other colours, a new table or bed and main seat, and one to three things of the story. The room, its depth and its windows stay. The saved design never changes.
- Rooms of one home come from one house and share its colours. Two homes in a story never look the same. An office, a hospital or a shop is never a room of a house.
- A place that is drawn new now also gets its view from a corner, with one more AI request of up to about 5 minutes. The AI is told the shape of the video and the real sizes of things. Line widths it gives in pixels are corrected.
- Create with AI prepares the places before the shots, so the shots know the seats and tables. The number of AI requests it asks for is higher.
- Adjust and "Fix this" on a place with a corner view change only what is asked, in that view.
- References shows where a drawing came from. Choosing by hand works as before. Existing projects stay as they are.
- The app now saves projects up to 24 MB instead of 9 MB, because one nipa hut room is about 1 MB.
- A saved place that is no home, such as the inside of a jeepney or an eatery ("Karinderya: Mula sa harap"), can now be chosen for a story too. Two different places of a story never take the same one.
- Known limit: the front drawing of a changed place, used behind close-ups, has the new colours but still the old furniture.

## 2026-12-28: A teenage boy and a teenage girl for Cinematic Cartoon 3D (merged 2026-12-28)

- Two more people for this style, after the user's six sheets: front, back and both sides, with their hair, T-shirt, trousers and laced sneakers. They are shapes on the same skeleton; the sheets are not in the app.
- Stories use them for ages 13 to 19 in this style. The hair and clothes a story describes still win. Before, teenagers looked like the man and the woman.
- Assets, Characters and References offer both, with four views, hairstyles and actions. Their own hair, Tousled Side Sweep and Smooth Shoulder Bob, can be worn by the other cinematic people too.
- A proud teenager keeps the eyes open with sharp brows, as on the sheets.
- Not checked: no video was exported. The "?", "zzz" and fright lines of the sheets are not drawn.

## 2026-12-28: A fourth artwork style, Cinematic Cartoon 3D (merged 2026-12-28)

- A new style to choose: Cinematic Cartoon 3D. It uses the skeleton, movements, camera and export path of Storybook Cartoon 3D, with its own faces, plain cloth, thick outlines, film light, shadows and rooms.
- Six people of its own, after the user's sheets: man, woman, boy, girl, grandmother and grandfather. The sheets are not in the app; the people are shapes. Stories pick one by age and gender; teenagers, uncles, aunts and cousins are drawn as the nearest of the six.
- Assets, Characters: with this art style chosen there is a tab "Cinematic characters". Its popup is the one of the Storybook characters: front, left, back and right, hairstyles, and the same actions (walk, run, talk, sit, wave and the feelings). References offers the same people and hair.
- They can wear the hairstyles of the Storybook sheets. Hair made for a higher head is fitted to theirs.
- Projects keep the style they have, and new projects still start in Cinematic Cartoon. Pictures of the other three styles are the same as before.
- Not checked: no video was exported. Preview and export use the same drawing code. The "?" and "zZ" marks of the face sheet are not drawn.

## 2026-12-28: A card keeps its reading time when seconds are shared (merged 2026-12-28)

- Create with AI stopped on "This timing change would break the plan ... insert 1 needs at least 4.6s on screen to be read", and Continue ran into it again. Seconds were taken from a shot with a paper on screen, and the paper became too short to read.
- A shot no longer gives away the seconds its cards need. A card keeps its reading time when its shot becomes shorter, and starts earlier if it has to. The same counts when shots are fitted to the recordings.
- When sharing seconds would still break the plan, the run no longer stops: the video becomes longer instead.

## 2026-12-27: A cellphone with six views and a real video call (merged 2026-12-27)

- A new thing the app has drawn itself: "Cellphone", after the user's picture. It has a front, a back, messages, a video call, a voice call and a dialer. The picture is not in the app; the drawing is shapes.
- A video call shows the people of the story. Whoever is called fills the screen as a selfie (face and shoulders); whoever holds the phone is small in the corner. The lips move when the person called speaks, and the face shows feelings.
- Assets, Objects has the phone with a button for each view. With a project chosen, the video call shows two of its characters; without one, two sample people.
- Scene Production: "shows" has the new screens, and "On the video call" picks who is called. The AI plan can choose both.
- At the ear the phone shows its own back. A phone drawn by the AI stays as it was: it has no such screens and shows its front.
- In the 3D world a phone alone in a shot is now whole and in the middle of the picture.
- Known limits: the clock and date on the home screen are fixed (8:12, Tue Jan 14) and the message bubbles are empty, as in the picture. In a hand the screen is small, so a video call reads best in a shot of the phone alone.

## 2026-12-27: A motorcycle, a tricycle and a jeepney, seen from every side (merged 2026-12-27)

- Three new things the app has drawn itself: a scooter ("Motorcycle"), a motorbike with a sidecar ("Tricycle") and an old green jeepney ("Jeepney"), after the user's pictures. Each has a right side, a left side, a front and a back of its own. The pictures are not in the app; the drawings are shapes.
- They are real-sized beside a person and the wheels turn when they drive.
- Assets, Objects shows the things the app has drawn itself (the fried chicken too), with buttons for the sides on the card and in the popup. "Use" gives one to a thing of a project.
- References offers them under Ready-made when the name fits (motorcycle, motorsiklo, scooter; tricycle, traysikel; jeepney, jeep, dyip), and the AI can pick them.
- In a shot the vehicle shows the side it drives to. A parked one can be seen from the front or back: Scene Production has a new list "is seen from", and the AI plan can set it.
- Riders sit where they belong. The scooter carries two. The tricycle has a driver on the motorbike and two seats in the sidecar; passengers sit behind the yellow side and in front of their seat. The jeepney has a driver and five passengers, who sit on the bench along the side and look out of the windows.
- The 3D world draws riders with their vehicle, leaves room above their heads and still finds them for a close-up. A long vehicle is in the picture from end to end.
- The jeepney also has an inside, after two more pictures of the user: "Loob ng jeepney" with the views "Mula sa driver" and "Mula sa likod". They are places with a reference view, like the rooms of the houses. The user approved them, and they are saved in the Assets of this computer, not in the code. They show as one entry in Houses & Interiors, with the hour and the weather in the popup.
- Up to eight people sit on the two benches, evenly on both sides (`seating.mjs`: benches that face each other). A seat named "Driver's seat" is never given out by itself; whoever drives is put there under Seats or by the plan.
- Not perfect inside: in Storytime Stickman more than three or four people hide each other with their big heads. The jeepney stands still: nothing moves past the windows.
- Known limits: front and back have no riders. In Storytime Stickman the big heads reach the roof of the tricycle and the jeepney and hide each other a little. The left side of the jeepney is its right side turned around. A shot with Match reference view was not looked at with riders.

## 2026-12-27: People sit on the furniture of a room and use what lies on its table (merged 2026-12-27)

- Wander finds the seats, tables and things in a reference view: where one sits, where the feet go, which way one looks, how many fit, which edge comes in front; the surface of a table; the grip of a mug or plate. It reads the drawn shapes, so the same drawing always gives the same answer. Each find has a percentage and its reasons.
- References, reference view, new tab "Seats and tables": green outlines are certain, orange ones wait for a check, and nobody uses those before. Move, resize, turn, rename, add, approve or reject. It is saved with the place (`view.use`), does not change the picture and keeps the place's approval. A seat that is drawn again asks for a new check.
- In a shot with Match reference view, whoever sits goes to a free seat: a child at the side, adults in the others. The old extra chair is gone in such a room. Without a free seat somebody stays standing and Wander says so.
- Seated people have hips on the seat, bent knees and feet on the floor, and the table covers what is behind it. Everybody has one size in all shots of a place.
- On a sofa Storybook people sit half turned to us, each in their own place, legs included. Every hand has a target on the own body and the elbow follows from the constant lengths of the arm, always bent outwards. Hands rest on the own thighs with the fingers together. Who talks puts one hand on the chest, and at the next line holds it out openly; laughing keeps both hands down. A chosen direction turns only the head. The stripes of the blanket no longer lie over laps.
- The shoulders of Father sat too far in for his wide sleeves, and more so when seated, so the sleeves covered the outer part of both chest pockets. His shoulders now lie at the outer edge of the shirt, sleeves are cut narrower on the inner side, and seated people keep the full width of shoulders and shirt. The pockets were not moved. This is the same standing, walking and at the table.
- A wave has a bent elbow now: the upper arm goes out from the shoulder, the elbow is just above it, the forearm goes up and the palm faces us. Before, the arm was one nearly straight diagonal. This is in the shared rig, so all people, all three styles, standing and sitting have it; existing shots with a wave change too. On the way from the thigh and back the joints turn, so the arm keeps its length. In Storybook a raised sleeve ends at the armhole with a seam, no longer on the chest.
- From the side the near arm waves (before, it was the far arm, drawn over the body from the wrong shoulder). The shoulder is on the side of the chest, the elbow is close to the body and the open hand is up in front of the face. The upper arm looks shorter there, because it is lifted towards us. It holds for all people of Storybook Cartoon 3D, standing, walking and sitting at a table. Somebody who holds something keeps the old arm.
- Pointing with one hand no longer lowers the other hand that waves.
- More people fit in a room. A sofa holds as many as its length allows: three on the sofa of the Lumang bahay, four on the bench of the Bahay kubo and on the sofa of the Asul na bahay. Three use the whole seat; two sit exactly where they sat before.
- A bench drawn as one slanting board (Bahay kubo) is read along its slant, so people sit on it turned into the room. Before, they were in front of it as if standing.
- With every stool of a table taken, the children get the ones in front, so they hide less. Somebody seen from behind sits on the stool, with the legs behind it and the hands on the far side of the body (before, the hands lay on the back).
- Whoever finds no seat stands. When the named places of the room are full or would cover those who sit, Wander finds free floor beside or behind the furniture, about as far away as the seats, where the faces stay in sight. No furniture is added.
- A skirt of somebody half turned on a sofa starts at both hips and covers both knees; a dress goes up to its belt. Before, the bench showed through at the waist and one shin stood beside the cloth.
- The AI plans no hug for people who sit. Somebody who sets a Hug by hand for two side by side on a sofa gets an arm that passes behind the back, with the hand over the far shoulder. A hug with somebody on another seat, or a push, is refused with a reason.
- Pick up, drink, put down, reach and give work with the mugs and plates of the room itself; food goes on a plate. The thing keeps its size and has one owner. What is not possible is said in the editor and in Check video: too far, no free hand, not approved, a push, or a hug with somebody on another seat.
- Scene Production, Match reference view: seat, direction and size of each person, "Seat everybody automatically", drag to another seat, and use the same seats in the other shots of the scene. Actions can use the things of the room. The AI plan knows the seats and things too.
- A child in Storybook Cartoon 3D is always drawn at its own size; before, the plan could shrink it a second time.
- Storybook people nod less deeply while they listen, because their neck disappeared.
- Known limits: people sit seen from the side, from the front behind a table, or from behind. A hand under the chin is not drawn for people on such seats. A place without a reference view keeps the old way. A room that is one flat shape needs its front edge drawn by hand.
- Chairs beside a full bench, in a room with one long seat: three people are two on the bench and one on a chair, four are two on the bench and a chair at each side. With five or six, the bench takes up to three (four where it is longer) and the rest stand. The chair is plain wood in the colour of the bench, belongs to the shot only, and is not saved into the home. A room with chairs of its own uses those first, and seats chosen by hand stay. The Bahay kubo has floor for one extra chair only, so with four people three share its bench.
- Nobody hides the family. Wander measures the drawn picture at the opening, the middle and the end: how much of each face, of the food on the table and of a used thing is covered, and by whom. If something is hidden, it slides stools along the table, turns whoever sits with the back to us so the side of the face looks at the others, or lets two people trade seats. A large person seen from behind does not stay in the middle of a group.
- What still cannot be seen is a warning in Check scene and Check video that names both people, such as "Father hides Grandfather's face while they speak". It also looks at the moments when somebody speaks, and at the food and the things in use. In flat shots, somebody seen from behind is first moved to the side of the group.
- Match reference view has a switch, "Let Wander move or turn people so nobody hides a face or the food". Off: everybody stays exactly where they are, and Wander only warns.
- Limit: a drawn room has one viewpoint, so the camera can pan and zoom but not go around somebody. It pans by itself only when people would be cut off at one side. Over-the-shoulder shots keep their own framing and get the same warning. With a 3D world on, covering is not measured.
- Tests: `tests/stick-seating.test.mjs`, `tests/stick-views.test.mjs`, `tests/storybook-cartoon.test.mjs`, `tests/storybook-rig.test.mjs`, `tests/browser-seats.mjs`, `tests/shot-check.test.mjs`. The page that the export films was compared with the preview at several moments: no visible difference. No video was exported.

## 2026-12-27: The atmosphere moves in the home popup (merged 2026-12-27)

- Choose an atmosphere in the popup of a home and it plays: rain falls, smoke rises, fog drifts, leaves fly. With Clear the picture stands still.
- It is the movement the videos have, drawn live. The house is painted once and kept, and only what moves is painted again: about 24 pictures a second on this computer, and 16 when it is slowed down four times. Kept frames equal normal ones.
- In front of a saved home smoke and fog are thicker and lighter, also in videos. No project uses a saved home yet, so no existing shot changes.
- The pictures in the Atmosphere tab still stand still.
- Tests: `tests/stick-hours.test.mjs`, `tests/browser-artwork-style.mjs`. No video was exported.

## 2026-12-27: Homes open in a popup with the time of day and the atmosphere (merged 2026-12-27)

- A click on a home in Houses & Interiors opens a popup like the characters' one: a large picture, its views, Time of day, Atmosphere, the project choice and Add to project. On a wide screen the buttons are beside the picture.
- Time of day: As drawn, Early morning, Day, Midday, Afternoon, Sunset, Night. Midday and Afternoon are new, also in the shot editor, the Atmosphere tab and the AI plan.
- The saved homes are now lit for the hour: the sky behind the house and in the windows, sun or moon and stars, lamps and lit windows at night. Rain, snow, fog and clouds are outside; in a room they are seen through the windows. This is computed while drawing (`app/shared/stick/hours.mjs`); saved homes are not changed.
- Videos use the same drawing, so a shot in one of these homes looks like its own hour and weather. No project uses one of them yet (checked), so no existing shot changes.
- Known limit: the 3D worlds light a saved home for the hour but keep the sky it was drawn with.
- Tests: `tests/stick-hours.test.mjs`, `tests/stick-daylight.test.mjs`, `tests/browser-artwork-style.mjs`. No video was exported.

## 2026-12-27: Houses & Interiors lists only the saved homes (merged 2026-12-27)

- The user asked to remove every home except Asul na bahay and Lumang bahay. The 11 ready-made homes (Barangay house to Riverside shanty, 44 views) are off the list in Assets and off the choices for a location in References.
- Homes saved to the library are listed: today Asul na bahay and Lumang bahay with five views each. A home saved later is listed too.
- No project of the user has one of the removed homes. Their drawings stay in the code, so an older or imported project that has one draws the same and can still show its other rooms.
- Not changed: Outside Environments, and the plain house or room of a location without a design.
- Tests: `tests/browser-artwork-style.mjs`.

## 2026-12-27: Characters move in the popup (merged 2026-12-27)

- The popup of a character in Assets has a row of actions: Stand, Walk, Run, Talk, Wave, Point, Nod, Shrug, Jump, Sit, Kneel, and the feelings from Happy to Proud. The person moves at once, with any hairstyle and in all three artwork styles.
- They are the movements the shots already use, drawn live in the browser. Nothing is saved, no video is made and no AI is asked. Add to project still gives only the look.
- New drawing for Storybook Cartoon 3D: walking and running straight to the viewer and away. Only the popup uses it; people in shots still walk from the side.
- From behind, the same arm waves, points and gestures as from the front.
- Fixed on the way, in videos too: somebody who jumps no longer turns to the side for a moment while bending down, and a knee no longer shows through a skirt in a jump or a run.
- A side an action cannot be seen from is switched off: Sit is drawn from the front, Kneel from the sides, and a feeling does not show from behind. Lie down is not offered, since it needs a bed.
- An action plays also where the device asks for less motion (Windows with animation effects off): it was chosen by hand, and Stand stops it.
- The popup opens at the top, on the person, also in a low window. Only the row of hairstyles moves to the chosen one.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/browser-artwork-style.mjs`.

## 2026-12-27: 24 hairstyles of the new hair sheets in Storybook Cartoon 3D (merged 2026-12-27)

- Six sheets of the user (young men, girls, men, women, grandfathers, grandmothers) are drawn in code as shapes, each from the front, both sides and the back.
- Five were there already and are drawn anew after the sheets: Neat Side Part, Slicked Back (was Brushed Back), Low Bun with flowers (was Center Low Bun), Shoulder Waves (was Shoulder-Length Waves) and Braided Low Ponytail with a bow. Projects that use them get the new drawing.
- Nineteen are new, under Storybook men and Storybook women in Assets and in References, and in the row of hairstyles of the popup.
- Silver and white hair keeps its own colour on whoever gets it. Its cards show the grandfather or the grandmother. In the popup it comes first for a grandparent, last for a grown-up, and is not offered to children and teenagers. Boys are also offered four of the young men's styles. Silver Waves is brown hair with silver streaks.
- Stories whose hair has the same name (buzz cut, quiff, curtains, braids, high ponytail, pixie, long straight hair) get the new drawing in this style. The other two styles are unchanged.
- Hair no longer comes down over the eyes of people with a low forehead, such as the grandfather. This moves the older hairstyles up a little on them too.
- Each hairstyle is one design seen from four sides, written down in `.claude/skills/storybook-character/hairstyles.md`: hairline, part, crown, fringe, sides, nape, colour and tie. A test measures crown, width, depth and length for all of them.
- The older hairstyles had no back of their own (it was made from the front) and their left side was the right side turned round. They now have a drawn back, and uneven ones a left side of their own.
- Redrawn: Short Crop, Wavy Fringe, Tiny Quiff, Bowl Cut (back), Bedhead (top and back), Soft Side Sweep and Neat School Cut; Buzz Cut and Close Crew (shorter, skin shows through), Neat Side Part, Slicked Back, Soft Wave, Longer Fringe, and the backs of Short Textured Crop and Casual Messy; Low Ponytail (tie and hanging tail), Half-Up (gathered top), High Ponytail, Pixie, Gray Braid and the two bobs.
- Somebody standing still sways a little. That sway now turns round with the person; before, the left side leaned forward and the right side back. Pictures of characters in Assets and References are taken when they stand upright.
- `scripts/hairs.mjs` of the skill writes one 1024 x 1024 picture for each hairstyle and view and makes the review sheets from them. The app itself draws the hair as shapes.
- Hair is fitted to the depth of a face as well as its width, so from the side it ends at the forehead and no longer sticks out like the brim of a cap.
- A head held a little to one side tilts the other way from behind and is straight from the side. Before, the left and right views stood at different heights, for everybody in this style.
- The order is Front, Left side, Back, Right side, in the popup and in the sheets the scripts draw.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/browser-artwork-style.mjs`.

## 2026-12-27: Characters from every side, with other hairstyles (merged 2026-12-27)

- In Assets, Artwork & Media, Characters, a click on a picture opens a popup with the whole person and the buttons Front, Left, Back and Right. Cinematic Cartoon and Storytime Stickman do not draw people in profile, so there it is Front and Back.
- The popup has a row of hairstyles. A Storybook character keeps their own face, age and clothes and gets the chosen hair, in videos too; "Own hair" takes it off again. For a hairstyle card the row shows the other hairstyles of that list.
- Add to project is in the popup as well. It asks for the project and the character when none is chosen yet.
- The project saves a hairstyle beside the look, only for somebody who has another one. Projects without it are saved and approved as before. Another look chosen for somebody takes the hairstyle off.
- The cards of Storybook men, women and boys show the clothes of the father, the mother and the little boy.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/browser-artwork-style.mjs`.

## 2026-12-27: Cousins and the sari-sari store owner in Storybook Cartoon 3D (merged 2026-12-27)

- Three new people after the user's sheet, drawn in code from the front, both sides and the back: a boy cousin with short messy hair, a girl cousin with a braid over her shoulder, and a store owner with a low bun and an apron tied with a bow. They are under Storybook characters in Assets and in References.
- The cousins are about ten years old: equally tall, a little taller than the little boy and girl.
- A story gets them when it calls the person itself so: a child who is a cousin or pinsan, a grown woman who is a tindera or who owns or keeps a store. Somebody who only visits a cousin or buys at the store keeps their own drawing, and so does an old woman.
- The apron goes with a blouse and a skirt, and follows them when she walks or sits.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/browser-artwork-style.mjs`.

## 2026-12-27: Little boy, mother and father as Storybook characters (merged 2026-12-27)

- The first family of Storybook Cartoon 3D has cards of its own under Storybook characters in Assets and References, with the approved faces, hair and clothes. Before, only their hairstyles could be chosen by hand.
- The little girl is redrawn on the boy's body, at the user's request: the same height, head size, shoulders, arms and legs, with her own face, pigtails and yellow dress. Both children are smaller, about 65% of their grandmother's height, in videos too.
- The pictures under Storybook characters show the whole person, all from the same distance, so a child looks smaller than a grown-up. A close picture made them equally big.
- The text over the characters no longer counts them.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/browser-artwork-style.mjs`.

## 2026-12-27: Tito and Tita in Storybook Cartoon 3D (merged 2026-12-27)

- Two new people after the user's sheet, drawn in code from the front, both sides and the back: an uncle in a polo shirt with one pocket, and an aunt with wavy shoulder-length hair, a blouse and a long skirt. They are under Storybook characters in Assets and in References.
- A story gets them when it calls somebody tito, tita, tiyo, tiya, uncle or aunt, in the name or in what it says about that person. Somebody given an age of 20 to 34 keeps the drawing of the father or mother, and somebody old that of the grandparents. Fathers and mothers do not change.
- When anybody in this style walks or runs, the far hand no longer hangs loose over the trousers or the skirt: that arm is behind the legs. An arm that carries something stays in front.
- The skill `storybook-character` has a new picture, `faces`: every expression of a person, close up.
- Tests: `tests/storybook-cartoon.test.mjs`.

## 2026-12-27: Little girl's size, grandmother's eyes and a skill for new people (merged 2026-12-27)

- The little girl of Storybook Cartoon 3D is smaller: about 72% of her grandmother's height. No child in that style is drawn larger than 0.75 of an adult, also when a plan or a look chosen by hand gives a bigger size.
- The grandmother and the grandfather have the eyebrows of the user's sheet in videos too: darker, outlined and higher over the eyes. The extra line under their eyes is gone.
- New project skill `.claude/skills/storybook-character`: how a character sheet becomes a drawn person, with `scripts/sheets.mjs` for the pictures the user approves.
- Tests: `tests/storybook-cartoon.test.mjs`.

## 2026-12-27: Teenagers, grandparents and a little girl in Storybook Cartoon 3D (merged 2026-12-27)

- Five new people after the user's two sheets: a teenage boy, a teenage girl, a grandfather, a grandmother and a little girl. Each is drawn in code from the front, both sides and the back, on the same rig as the family.
- They can be chosen under the tab Storybook characters in Assets and in References. A story gets them by age: 13 to 19, old, or a girl up to 12. Hair and clothes that the story describes stay as described.
- Shoulders and arms were redrawn for all eight people, the family too, at the user's request. The shoulder slopes from the collar into the sleeve, the arm turns around a joint under the sleeve, and the hands are smaller. An arm has the same length and width in every view. From the side there is a near arm and a far arm, one before and one behind the body.
- Ponytails hang from the middle of the nape, before the clothes and the arms from behind: the teenage girl's, and the mother's low ponytail and braided low ponytail. From the front the neck and head hide them. The mother's side bun stays where the user approved it.
- A dress no longer opens at the waist when somebody sits.
- `node scripts/storybook-rig.mjs` checks all eight people in 54 poses each. It no longer counts the background between a raised arm and the head as a hole.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/storybook-rig.test.mjs`.

## 2026-12-27: Storybook Cartoon 3D can be chosen (merged 2026-12-27)

- The user approved the look of father, mother and child. The app's own people are now drawn with those parts, and the style is the third one in Creative Studio, Scene Production and Assets. Cinematic Cartoon stays the default.
- People turn to the side when they walk, run, kneel, bend down or give something. The mother's bun stays in one place from every side.
- Every hairstyle, age, piece of clothing and feeling draws in this style. New: closed shoes for people the story gives shoes, a proud face, and mouths that follow the sounds of the words.
- Hands meet when people hold hands or give something, and the phone is at the ear in a real size.
- The places are the painted homes and streets of Cinematic Cartoon. The other two styles draw exactly as before: 2,880 drawings compared.
- Not drawn: three-quarter turns, sitting cross-legged, looking back, and pushing up from a chair.
- Hair after the user's three sheets: eight styles each for a man, a woman and a boy, drawn in code from the front, both sides and the back. They have their own tabs, Storybook men, Storybook women and Storybook boys, in Assets and under Choose in References. In another style such a choice shows the nearest hair there.
- A story that already asks for a side parting, a crop, a crew cut, a bowl cut, swept or messy hair, a low ponytail, a side braid or shoulder-length hair gets the new drawing in this style.
- Pictures of a character in Assets and References no longer catch them in the middle of a blink.
- Tests: `tests/storybook-cartoon.test.mjs`, `tests/mouth-shapes.test.mjs`.

## 2026-12-27: Rig parts for the Storybook Cartoon 3D family (merged 2026-12-27)

- Father, mother and child are drawn from one table of heights each, so crown, joints and soles agree in the front, left, back and right views. The mother's bun has one place in the round, low behind her left ear.
- `node scripts/storybook-rig.mjs` draws every part in code, with hidden overlaps, and writes 239 transparent pictures, a manifest per person, turnarounds, master sheets and previews to `rigs/storybook-cartoon-3d`. That folder is 38 MB and can be drawn again, so git does not keep it. Nothing is cut from the user's pictures.
- The previews are put together from the written files. The script tries 54 poses per person and fails on an open joint, a loose piece, a missing outline, a speck or a changed limb length.
- A skirt cannot bend like a leg: standing, walking and sitting are three drawings. From the front and back, sitting uses a shorter thigh that points at the viewer.
- Test: `tests/storybook-rig.test.mjs`.

## 2026-12-26: Six 3D styles, no Off (merged 2026-12-26)

- The user removed Minimal Monochrome 3D, Neon Silhouette 3D and Off from the 3D world choices. Six are left: Sculpted Line, Soft Studio, Graphic Novel, Paper Model, Woodcut and Low Poly Storybook.
- A new video starts in Graphic Novel 3D, the one most projects use. An unfinished new-video form that had Off or a removed world takes it too.
- A project made without 3D keeps its flat pictures and approvals until a world is chosen for it. After that it cannot go back to flat. The app refuses an empty world.
- A project set to a removed world is drawn in Graphic Novel 3D. No project of the user was.
- The neon street, grey light and forced night that only the removed worlds used are deleted. The six worlds and the flat pictures draw the same as before: 56 pictures compared before and after.
- Still in the code: the flat drawing. Old projects, matched reference views and the artwork style samples use it.

## 2026-12-26: Two artwork styles (merged 2026-12-26)

- The user kept two artwork styles: Cinematic Cartoon, now the default, and Storytime Stickman. Bold Line, Soft Illustrated, Minimal Line, Hand-Drawn, Graphic Novel, Monochrome and Storybook Cartoon are gone from every list, and the drawing code only they used is deleted.
- A new video starts as Cinematic Cartoon. A form that was left empty takes it too; a style already chosen for an unfinished video stays.
- A project that was set to a removed style is drawn in Cinematic Cartoon. Nothing in it is rewritten. Its old style words are still left out of what the AI is sent.
- The two styles draw exactly as before: 2,880 drawings compared before and after. On a copy of the user’s data every shot kept its fingerprint, so approvals stay.
- Left in the code: the plain figure. Animals, Storytime’s outdoor places and many tests share it; no project can choose it.
- Limit, as before: in Cinematic Cartoon a “Comic” look is drawn the same as the normal look of that name.

## 2026-12-26: A proper bed, and two bedrooms (merged 2026-12-26)

- Paolo looked stuck on a box: the bed was drawn from the side, his body from above, and the blanket was a stiff square. The bed is now seen at an angle, with a head and foot end. The head rests nearly upright on the pillow, and a striped blanket lies over the bed with the shape of the body under it and falls over the edge: up to the chin of somebody asleep, over the waist of somebody whose arms are busy (a call, a held hand).
- In the hospital scene the blanket covered Liza, who stands beside the bed. Whoever holds the hand of the person in bed now stands behind the bed, so both faces show. People at its ends, children and people who sit are in front. Nobody changes sides during a shot.
- A room whose design already has a bed showed two. The room’s own bed steps aside while somebody lies down, also in the 3D world. The saved design is not changed.
- The “!” of somebody confused is above the head when they lie down, not on the chest.
- Two new reference views, drawn after the user’s pictures: the bedrooms of Lumang bahay and of the blue house. Each also has a plain front drawing, for shots without the reference view. The user approved both; they are data in Assets, not code.
- With Match reference view, somebody who lies down lies in the bed of that room, under its blanket, and others do not stand before their face. A view that the AI draws can say where its bed is too.
- It holds for every project and art style; saved shots stay as they are.
- Limits: the room’s own bed is known by a pale mattress with a pale pillow on it; one drawn differently stays, as before. In a reference view a second person holding the sleeper’s hand does not reach it exactly.

## 2026-12-26: Phone calls at the ear (merged 2026-12-26)

- In Bago ang Lunes people talked on the phone with it low in front of them. The app had no way to hold a phone to the ear. Now whoever is on a call holds it to the ear, in every art style and in the 3D world, also sitting, behind a table or lying in bed. The other hand stays free.
- It works for shots that already exist, without changing them: a phone seen from its back, held by somebody who speaks, is a call. Somebody who only looks at a phone keeps it in front.
- New plans can say “ear” for a phone, also for somebody who only listens. The shot editor has the same choice: “Held to the ear on a call”.
- “Mga cellphone” is one drawing of four phones, so everybody held all four. In a hand it is now one phone, in one of the four colours. On a table all four are still there.
- At the ear it is drawn as a real smartphone with cameras, in the colour of the project’s phone design. The first shape looked like a slipper, the second was too big.
- Limits: with more people than colours, two people have the same colour. An old keypad phone also looks like a smartphone while it is at the ear.

## 2026-12-26: Match reference view (merged 2026-12-26)

- An approved sala seen from a corner came back as a straight-on wall with the furniture in a row. The cause: a place could only be saved as flat shapes on one wall, with nothing about the viewpoint, the corner or the depth, and the camera then framed the people.
- A place can now also have a reference view: the walls and their corner, eye level, floor, doorways, furniture with its depth, and spots where people stand or sit. The AI draws it from the place's description or from the one photo it may look at (References > Add reference view). A person can correct every point, and must approve it.
- Each shot has “Match reference view”, off unless chosen. The camera then stays where the reference was seen from, people stand in the room at the right size and depth, and a framing preview shows what 9:16 keeps. The picture and everybody in it can be moved, and the app names anything important that is cut off.
- Scene planning knows the approved views and can match them. A shot that needs a side of the room no view shows is marked for review; nothing is invented.
- The room is one drawing for 2D and 3D, used by the editor, the preview and the export. Projects, shots and designs without a view are drawn and approved as before.
- Eight saved places in Assets get a reference view, each approved by the user: the four of Asul na bahay and the four of Lumang bahay. They show only what the reference pictures show; wide videos get plain walls at the sides.
- A project's plan may now be 9 MB when it is saved. The old limit of 650 KB was nearly reached by one project, and a few places with views would have made saving fail.
- Limits: a matched shot has a still camera. A new angle needs another reference view, up to four per place. The photo itself is still never put in a video.

## 2026-12-26: The chosen resolution is remembered (merged 2026-12-26)

- Video settings went back to 1080p after a page reload. Each project now keeps the resolution chosen for it, in the browser it was chosen in, like the intro and outro titles. A project without a choice still starts at 1080p.

## 2026-12-26: Small export sizes for testing (merged 2026-12-26)

- Video settings in Publish & Export has three more sizes, 360p, 240p and 144p, marked “test”. 1080p stays the usual size.
- A test video can be watched and downloaded, but it does not count as the finished video: the project stays under For Review and the video cannot be posted to Facebook. A finished 720p or 1080p video stays the one to post when a test is made after it.
- Checked without making a real video: the sizes, the project tabs, the Facebook check and the page itself.

## 2026-12-26: Audio has tabs and tags (merged 2026-12-26)

- The footsteps were listed together with the music in Audio Mixing. Saved audio now has four tabs: Background music, Intros & beats, Sound effects and Voices. They are in Add music and in Assets > Audio > Recordings & audio. The app sorts each file by what it is and how long it is, without AI; a person can change the type.
- Each sound can have up to eight tags, such as Intro or Action beats, or tags of your own. A tag shows only the sounds that have it, and Find looks through names and tags in every tab. A trimmed or enhanced copy keeps the type and the tags.
- The intro audio list shows Intros & beats, and anything tagged Intro, first.
- These tags are for finding audio. The moods for Create with AI stay separate.

## 2026-12-26: Saved homes and objects show in Artwork & Media (merged 2026-12-26)

- The user saved a house and could not find it in Assets: saved designs were only under Stickman Designs. Houses & Interiors now shows the saved homes first, one card per home with its front and rooms. A name like “Asul na bahay: Sala” makes a room, and “Harap ng asul na bahay” makes the front. Other saved outdoor places show under Outside Environments.
- A new Objects tab shows saved objects, such as a table or chair. Everything can be added to a project from there, and it all stays under Stickman Designs too.

## 2026-12-26: The ground is no longer plain in 3D (merged 2026-12-26)

- The user drew a blue house from pictures and saw that its ground was plain in 3D. A 3D world left out everything a place has lying on its ground. A place drawn from a picture now keeps its path, puddles, grass and mats: they lie flat on the ground, and grass stands up. Other places look as before.
- The user found the 3D colours too bright and green. Graphic Novel 3D makes colours stronger, so a place drawn from a picture now goes in calmer and comes out near the picture's own colours; in a room only greens and blues do, so wood stays warm. Other places and other 3D looks keep their colours.

## 2026-12-26: Approved shots stay approved after an update (merged 2026-12-26)

- After "Every place looks different", shots that had not changed showed as not approved, because one of the two approval checks looked at which table the app draws. Both checks leave the table out now, so the saved approvals count again.

## 2026-12-26: A wooden table in kitchens drawn from a picture (merged 2026-12-26)

- The table with the flowered cloth looked like a box without legs in 3D. A kitchen or dining place drawn from a picture the user chose now gets bare wooden boards on four square legs, in the painted styles. It is a bit higher than the other tables, and what lies on it and the hands that work there go up with it. All other places keep their table.

## 2026-12-26: Places with hundreds of shapes in 3D (merged 2026-12-26)

- The user gave a picture of an old wooden farmhouse and asked to use it and save it as an asset. It was drawn again by hand as shapes and saved through the app, in the project and in the asset library. Its sala, dining area and kitchen were drawn the same way from three more pictures and saved to the asset library as "Lumang bahay: Sala", "Lumang bahay: Kainan" and "Lumang bahay: Kusina". The pictures themselves are not stored.
- That drawing showed a fault: in a 3D world every shape of a place stands a little in front of the one before, so in a place of hundreds of shapes the last ones came in front of the people. They now come closer together. Places of up to 100 joined shapes are as before.
- Colours painted over each other on the sky or a wall no longer flicker in 3D.

## 2026-12-26: Every place looks different (merged 2026-12-26)

- The user saw that places in one project (Bago ang Lunes) looked alike and shared one table. Rule from now on: different places must be unique, and no two have the same table.
- Every place has its own table in the painted styles: a round one for a sala, a dining table for a kitchen, a desk for an office, a counter for a shop or restaurant, a trolley for a hospital, a workbench for a workshop, a chest for a bedroom. A second place of the same kind gets other colours and another pattern. The same room at another hour ("Sala (gabi)", "Sala (umaga)") keeps its own.
- A sala, a bedroom and a hospital room show the app's table only when something lies on it.
- When a room is drawn without a wish in words, the app checks its wall and floor against the other rooms and gives it its own colour when they are too near. A photo, a place outdoors and what the person asked for stay as they are. No AI is used for this.
- Offices, shops, restaurants and hospitals have tiles, in Cinematic Cartoon and in every 3D world. Storytime keeps its own 2D floor. Before, every 3D floor was made of boards.
- Filipino place names are now understood (opisina, restawran, ospital, karinderya, palengke, kusina, kuwarto, bakuran, kalsada and others). Before, they all counted as a home.
- A sala, kitchen or bedroom is no longer planned as a place outdoors. The AI is also told that no two places may look alike, and that a house named in the story, such as an old wooden house, wins over a bahay kubo.
- Shots that are already approved stay approved, but they are drawn with the new tables and floors.
- Rooms drawn before this keep their wall and floor colours until they are drawn again.

## 2026-12-26: Full shelves from a photo (merged 2026-12-26)

- The user asked to try a sari-sari store from a photo. The first drawing had the right parts, but its shelves were almost empty.
- For a drawing made from a photo, the AI can now draw one bottle or packet and say where the row starts and how many there are. The app fills the shelf, so a full shop does not need hundreds of shapes in the answer.
- Goods on a shelf stay still, so a label never slides off its packet.
- A place made from a photo keeps its own counter. Cinematic Cartoon used to put its wooden table over it. Places made without a photo are as before.
- Drawings now may be bigger, so a change to one may send the AI a longer text than before (the limit is the one repairs already use).
- Tried with the real AI five times on one store photo (10 requests). It is now clearly a sari-sari store, with no copied words. The last change, goods that stay still, was checked on the saved answer and not with a new request.
- Not tried: other kinds of places, and Codex.

## 2026-12-26: Search the internet for a reference (merged 2026-12-26)

- The user asked to choose a photo from the internet before the AI draws an object or an environment.
- References > Design or Redraw: the popup has a checkbox, "Search the internet for a reference". It is for one object or environment, not for people, and not for Adjust.
- The next popup shows photos. The words can be changed, "Search more" finds more, and photos found before come back without a new search.
- "Draw from this" shows the photo to the AI, which draws its own version as shapes. The app then shows the AI its drawing beside the photo once, so it can correct it: 2 AI requests. If that comparison fails, the first drawing is kept and the job says so.
- Photos come from Wikimedia Commons, Wikipedia and Openverse. No account is needed. Only the words in the box are sent. Openverse allows few searches a day, so it is asked last.
- The photo is never saved to Assets and never goes into a video. OpenRouter Free cannot look at pictures, so the checkbox is off for it.
- The app rounds the corners of a drawing made from a photo, so food and other soft things look soft. Straight sides stay straight.
- Tried with the real AI on one fried chicken leg, twice (4 requests). The first looked like a balloon, so the instructions and the rounding were improved; the second is clearly a chicken leg. An environment was not tried with a real AI.
- Then tried on a tricycle and a jeepney, twice each (8 requests). The first round was too plain, copied a name and a number from the photo, and one correction came back empty. The AI now names every part it sees before it draws, copies no words, and must return a drawing. The second round is clearly a tricycle and a jeepney.
- Also repaired: the Audio Discovery browser test did not know the new rain and footstep sounds, and two older tests failed because a table was missing outside the app.
- The project rules (AGENTS.md) now name this exception.

## 2026-12-26: A real fried chicken (merged 2026-12-26)

- The user asked for "1pc fried chicken" and got a round shape with balls on it. The AI had to invent it from circles, and Cinematic Cartoon gives every circle an outline and a shine.
- The app now has its own fried chicken: one drumstick with a crispy crust and a bone, in every artwork style. It is shape data, in `app/shared/stick/ready-things.mjs`.
- References > Choose has a "Ready-made" list for objects. It opens first for chicken, and last for anything else. It uses no AI.
- With Design, Redraw and Adjust, the AI can name this drawing instead of making its own. A wing, a whole chicken or a plate of it is still drawn by the AI.
- For all food, the AI is told to draw crust, crumbs and grains as short thin lines, never ovals.
- Existing projects are not changed. Not tried with a real AI yet.

## 2026-12-26: Real rain and footsteps in every new video (merged 2026-12-26)

- The app's own rain sound is now a real recording of rain, thunder and steps, chosen by the user. It is by ezwa, public domain, from Wikimedia Commons, so no credit is needed. The file is `app/server/audio/rain-thunder.mp3` (90 seconds).
- The recording was evened out, because its first 8 seconds were almost silent. Thunder now comes after about 4 seconds, and the end runs into the start without a gap.
- Every new video starts with it: when a shot shows rain or a storm, it plays. It can be changed or turned off under Automatic sounds.
- Rain goes on across the shots of one scene instead of starting again at every cut. So a new length for a rainy shot also opens the rainy shots after it in that scene for approval.
- Videos made before this are not changed. "Use built-in sounds" adds the new rain to them.
- The other automatic sounds (doors, paper, phone, room, outdoors, engine) stay off until someone chooses them.

### Footsteps for six floors

- Footsteps now have real recordings for six floors: wood, concrete, tile, grass, gravel and water. Each file holds 5 to 10 different steps, so a walk is not one step repeated.
- The AI chooses the floor of each shot from the story and the place while it plans the scene. It needs no extra AI request. Wood is used when neither tells.
- The floor can be changed under Shot staging, "Floor, for footsteps".
- Every new video starts with these footsteps. They can be muted, changed or turned off under Automatic sounds. A footstep sound of the user's own is used on every floor.
- The sounds come from "Footsteps on different surfaces" on opengameart.org. Gravel is free of conditions. The others need the maker's name, so the post names the makers of the steps that are really heard in the video.
- Videos made before this are not changed. "Use built-in sounds" adds the footsteps to them, all on wood until a floor is chosen.

## 2026-12-26: Audio Discovery in Audio Production (merged 2026-12-26)

- Audio Production has a fourth tab, Discovery. Write what you need, choose a type and a length, listen, then press Save to Assets or Skip. Nothing is saved before that.
- Sounds come from Openverse (Freesound, Jamendo, Wikimedia Commons). Only CC BY, CC0 and public domain are asked for: they may be changed and used in videos that earn money.
- Search with AI understands Tagalog. After a yes it makes up to 2 requests with the AI for Story Discovery: search words first, then the best sounds on top with a reason. Plain Search uses no AI.
- Find sounds for a video: the AI reads the scenes (1 request) and names the sounds they need. Each one has its own Search button. The list is kept with the project.
- Openverse allows 10 searches a day without an account. The app stops at the first words that find enough, remembers answers for 30 days, and says how many searches are left.
- Only search words go to Openverse. Files are taken only from the three known places and pass through the app, so the browser talks to no other site.
- The credit is kept with the file in Assets and with every copy made from it (trimmed, enhanced, mixed). Copy text and Post to Facebook name the makers of the sounds, intro and music used in the video.
- Moods chosen for a song let Create with AI use it.
- Tests: `audio-discovery`, `browser-audio-discovery` (phone and computer), with a stand-in for Openverse and the AI. One real Freesound file was played and saved. The last real search with the finished app was not done: the day's 10 searches were used up while testing the source.

## 2026-12-26: Create with AI must pass Check video before it exports (merged 2026-12-26)

- New step **Check video** in Create with AI, right before Approve and Export. It uses the same rules as the Check video popup, so both always say the same.
- What this computer can fix is fixed without AI: who sits, places, missing things, sizes, laughing or crying, day and night, faces and speakers in view, late captions, silent time. What is left is given to the AI once, up to 8 requests. The number of requests shown before a run is 8 higher because of this.
- **If one thing is still wrong, nothing is exported.** The run says which shot and what. The project then opens in Video Production, where Check video can fix or keep it. Continue goes on from there.
- "Stop before the video export" also stops only after Check video passed, or says why it did not.
- What you **keep as it is** is now saved with the project, not in the browser. It is the same on every device, and Create with AI does not ask about it again.
- Silent time is taken out, so a video can become a little shorter than the chosen length. A shot that shows something to read keeps its time. The log says both.
- A drawing the AI already drew again once is not asked for again. If it is still wrong, a person decides.
- A caption that flashes by and can get no more time is joined with the caption beside it, also from the popup.
- "Fix all" in the popup no longer changes what was kept.
- Tried on private copies of two real videos, without the AI and without exporting: "Ang Isang Pirasong Manok V2" passed after 14 fixes; "Mamaya Na, Nay" stopped at one shot where nobody does anything, which needs the AI or a person.
- Tests: `autopilot-repairs` (new ones for this step), `browser-video-check`, `browser-shot-check`, the transfer tests, and the Create with AI browser tests up to the export. No video was exported.

## 2026-12-26: Check video, and it must pass before Publish & Export (merged 2026-12-26)

- **Check video** button in Video Production. The popup goes scene by scene and shot by shot. Each shot has its pictures and its own checklist: sizes, people in view, place, actions and feelings, easy to see, follows on from the shot before, captions, voice and timing.
- It finds, among others: the narrator says somebody laughs but nobody does; people who sat now stand; people changed places; things are gone or have another size; day turns to night; the speaker is not in view; captions run ahead of the voice.
- Each problem has **Fix** (on this device), **Fix with AI** or **Change by hand**, and **Keep as it is**. **Fix all** fixes everything the device can. Shot changes can be undone.
- Sizes, wrong actions and the place can only be judged well by the **AI look**. It asks first and is not needed to pass, but what it finds must be fixed or kept.
- **Publish & Export opens only when the check passes**: every shot checked, nothing left to fix, every shot approved. It opens at once when nothing changed since. A project already on Publish & Export stays there. Automatic runs are not changed.
- What was checked and kept is remembered in this browser only.
- The camera shows whoever speaks. Who sits from the start of a shot is already seated. Captions follow the real words of the voice; old captions are fixed from Check video.
- Tests: `video-check`, `browser-video-check` (phone and computer), `video-production-desk`, and the related caption, shot, stick and 3D tests. No video was exported. `stick3d-cutout` "a saved design is drawn from that design" still fails, as on main.

## 2026-12-26: Video Production has the mixing, captions and voices beside the video (merged 2026-12-26)

- Asked for: Audio Mixing with the intro, the caption settings, and the Voice Generator, all in Video Production.
- They are beside the video, closed until tapped. They are the same as in Scene Production, so a change in one place shows in the other.
- **Captions:** a style is seen on the video before it is saved. Words and times can be corrected there, and "Go to" finds the caption in the whole video.
- **Voices:** the Voice Generator and Waiting for Review. A new recording still waits until you hear and approve it.
- **Approvals:** a caption change keeps every shot and the whole video approved, wherever it is made. A recording approved in Video Production keeps its shot approved. One that is too long for its line does not, and the message says so. In Scene Production a new recording still asks for the shot again.
- After a change the video loads again at the same moment. On a computer it stays in view while the things beside it are used, and the scenes are right under it.
- The Captions tab said that captions are chosen when exporting. They are always in the picture, and a subtitle file comes with every video. The text now says that.
- Checked: types; new server tests; a new browser test at phone and computer size; and the caption, recording, approval, intro and Check shots tests that make no video.
- `browser-captions-editor` still fails: it looks for a "Caption & Style" tab that was removed earlier. The new browser test checks the caption style in Scene Production instead.
- Not checked: an exported video, and making a new voice from the Voice Generator there with a real voice service. The test used imported recordings.

## 2026-12-26: Intro audio for videos (merged 2026-12-26)

- Asked for: short beats as an intro to all videos, chosen in Audio Mixing.
- **Audio Mixing** has "Intro audio" at the top: a list of the MP3s and WAVs in Assets, a player to listen first, and a volume.
- The intro plays once from the start of the video: from the title card if there is one, and after a teaser. It is lower while people speak and ends softly. It is part of the whole video only, not of one scene or shot played alone.
- The background music waits for the intro. A song placed over all scenes in Audio Mixing keeps its own time, and a line says when both play together.
- "Start every new video with this intro" gives it to videos made from then on, also by Create with AI and Recreate with AI. Videos that already exist keep what they have.
- A file used as an intro cannot be deleted from Assets by mistake, and it travels with an exported project.
- Checked: types; the new timing and server tests; the new browser test at phone size, which plays the preview; and the Audio Mixing, music, transfer, Create with AI and Check shots tests that make no video.
- Not checked: an exported video with an intro in it. It uses the same timing as the preview.

## 2026-12-26: Audio Mixing also uses WAV files (merged 2026-12-26)

- Seen as: a WAV added in Assets > Audio could not be found in Scene Production > Audio. Audio Mixing listed only MP3s and hid everything else without a word.
- WAV files from Assets are listed and can be dropped or uploaded there too. A video still gives an MP3.
- Finished audio of another type, such as FLAC or M4A, is named under the list with what to do: save it as MP3 or WAV.
- Single spoken sentences come last in the list, and short voice samples stay out of it.
- Checked: types; the placement tests with a WAV, also in the preview; the Audio Mixing browser test at phone size with a new one for WAV; the Audio Production tests that make no video.
- Known: "the music is lowered while the voice speaks" (audio-production-mixing) fails now and then, on main too. A finished mix is still removing its working file for a moment, and a second mix started right then is refused.
- Not checked: an exported video with a WAV in it. The export already takes WAV, which every voice line is. The one test that makes a video was left out.

## 2026-12-26: Lips follow the voice, less silence, and things are carried smoothly (merged 2026-12-26)

- Seen as: in the finished videos lips move with no voice, scenes are longer than what is said in them, and things jump or hide while they are carried or put on a table.
- **Lips:** once the lines of a shot are known, a mouth moves only with that person's own line. Laughing or being startled holds the mouth open and still. Before any recording, a line moves the lips at its planned time.
- **Script:** the AI is told how many words the video and a scene need, and that a silent moment is at most 3 seconds. A brief that asks for silence comes first. The script page lists scenes that say too little and how many words fit; it is advice and blocks nothing. Create with AI puts the same in its log.
- **Trim silent time:** a new line in Check shots, "No long silence", lists shots that can be shorter. The button first shows the exact new length and changes nothing until you agree. It uses no AI. Words and recordings stay, the plan stays approved, and a shot that only starts earlier keeps its approval.
- **Carrying:** taking, putting down and handing over get up to 1.4 seconds when there is time. The thing moves without a jump and keeps its size, big things are held with two hands, and what is held or lies on the front table is drawn in front of it. The scene planner is told that a held thing stays held in the next shot.
- Existing videos get the lips and the carrying without new recordings, but they have to be exported again.
- Checked: on a private copy of the six finished projects, with no AI request: lips without a voice went from about 96 seconds to 0; Ang Huling Linggo ni Tatay goes from 120 to 93 seconds, Mamaya Na, Nay from 60 to 55, Ang Hiling ni Nico from 197 to 195, and every recording still fits; 24 real carrying shots measured and 15 looked at as stills; the button clicked in a browser at phone size; types. 911 tests that make no video: the only failures left are 6 that also fail on main (5 in speech-recognition-models, and "a saved design is drawn from that design"). Five browser tests of these pages pass.
- Known: Ang Isang Pirasong Manok V2, Maliit na bilog V2 and Ang Bangko ni Lolo have only short pauses in every shot, which the button leaves alone: a shot is never cut below the estimate of 145 words a minute, and lengths are whole seconds. A shot with a card to read keeps the time to read it. A saved timeline cut may need checking after a trim.
- Not checked: what a real AI writes with the new instruction, and a new export.

## 2026-12-25: Phones, papers and other small things are drawn at a believable size (merged 2026-12-25)

- Seen as: a phone from chest to knee, and a medical report covering the doctor's body.
- Cause: a thing recognised by its name had a limit on its width but none on its height, and that limit won over the real size its design gives. "Bagong ulat medikal" (new medical report) was taken for a bag, and "ulat" was not known as a paper.
- Each kind now has a widest and a tallest size, and the smaller of the two rules counts. A phone is at most 0.75 tall and a paper 0.95, beside a person of about 4.5. What is held in a hand or used on a table is a little smaller too. Reports are papers, so they lie flat on a table.
- A shot of only the phone keeps it large, so its screen can be read. This had stopped working for things known by name.
- It is done while drawing: plans, designs and approvals are untouched. It changes flat and 3D videos.
- Checked: stills of 6 shots; 320 related tests; types.
- Not checked: the motion played as a video, or a new export.
- Known: "a saved design is drawn from that design, and an animal body type has its own shape" fails the same way on main.

## 2026-12-25: The approval popup opens only from its button (merged 2026-12-25)

- Seen as: in Ang Huling Linggo ni Tatay the approval popup opened by itself over All scenes, with a black picture and a title nobody could read.
- It now opens only from Review and approve, which moved up under the heading and names the shot when none is picked. Escape or Close puts the keyboard back on that button.
- The popup follows the light or dark theme. The story suggestions popup had the same mistake and is fixed too.
- Every preview at rest shows the first clear moment of its shot. Before, a shot that fades in stood still on a black frame. Play still starts at 0, and moving the slider to 0 shows the real first frame.
- Checked: on a private copy of that story, light, dark and phone size; the 10 browser tests that met this popup, and 13 related tests with a new one.
- Known: with All scenes chosen the button is for the first shot only. Check shots has Approve all and Review one by one. browser-reference-checks looked for a sentence reworded on 2026-12-23 and is updated. browser-shot-fixes passes; in a separate copy without node_modules it needs HYPERFRAMES_BROWSER_PATH. No video was exported.

## 2026-12-25: People sit on the flat part of a bench (merged 2026-12-25)

- Seen as: in Ang Bangko ni Lolo the bench is too tall, and people sit in front of it or behind it like at a table.
- Cause: nothing compared how high somebody sits with how high the seat is, although the design says where its seats are. In 3D the bench could also be drawn over whoever sits on it.
- A designed seat that is too tall is now drawn lower, in every shot alike, so a grown-up sits with the feet on the ground. A child is lifted onto it with the feet off the ground. The saved design is not changed.
- In 3D a seat stands behind everybody who sits on it, and what stands nearer is always drawn later.
- People who hug while seated sit a little further apart than the fix below had them, so a child's head does not cover a grown-up's face.
- In scene 8, shot 3, the hands of Lolo and Ben now meet.
- Checked: stills of seven bench shots, before and after for some; of 261 planned shots in all projects only the 12 with this bench change; types; 3 new tests; 269 tests pass
- Known: a seat lower than a person's hips is left as it was, and so is a seat whose design does not say where to sit. "a saved design is drawn from that design" (stick3d-cutout) fails on main too. No video was exported.

## 2026-12-25: The narrator can have a distinct sound (merged 2026-12-25)

- Video Production has Narrator sound: Natural, Warm, Deep, Light, Old radio and Memory (a soft echo). Hear plays the video's own first narration line in that sound.
- The choice covers every narration line in the whole video, in the preview and in exports. Dialogue stays as it is. The recordings, their timing and every approval are kept, and Natural brings the plain recordings back.
- It works on copies made on this computer, brought back to about the same loudness. A line recorded later gets its copy at the next preview or export. A finished export made with another sound counts as out of date.
- Checked: on a private copy of a real story (24 narration lines) at desktop and phone size; the plan of a queued export, which was not rendered; types; 2 new tests; 65 related tests.
- Known: changing the sound of 24 lines took 11 to 57 seconds while this computer was also busy exporting. Previews in Scene Production play the plain recording. No video was exported.

## 2026-12-25: People who hug sitting down sit close (merged 2026-12-25)

- Seen as: in Ang Bangko ni Lolo, scene 12, Nanay and Bunso hug Ben on the bench with their arms in the air, 4.8 apart from end to end.
- Cause: people are kept apart in every shot, and step to each other for a hug. Whoever sits does not step, so when both sat nobody closed the gap.
- People who hug while both are seated now sit close from the start of the shot, also with a third person in the same hug, and when they walk over and sit down first. Others keep their distance. Positions set by hand stay as they are.
- It is applied while drawing: saved plans and approvals are not changed. A video exported before must be exported again to show it.
- Checked: stills of the three hugs in that story before and after; of 279 saved shots in all projects only these two change; the check for people inside each other gives no false alarm; types; 1 new test; 209 related tests pass.
- Known: "a saved design is drawn from that design" (stick3d-cutout) fails on main too. In scene 8, shot 3, Lolo and Ben hold hands while seated and their hands do not quite meet; that is not changed here. No video was exported.
## 2026-12-25: Regenerate a script without the shot planning notes (merged 2026-12-25)

- Seen as: in Ang Huling Linggo ni Tatay, "Yes, use AI" seemed to do nothing. The brief and the old script together were 28,245 bytes, over the limit of 28,000, and the reason was shown only at the top of the page.
- When the story notes have a storyboard or shot planning part, the Regenerate popup has a checkbox to leave it out, ticked by default. Only that AI request is shorter; the story notes keep everything. A retry sends the same request.
- A part is found by its heading: in capitals, in bold or with #. Scenes under their own heading after it are kept. Notes that are only a storyboard are sent as they are.
- The reason an action in Creative Studio failed is now also shown in the bar with the buttons.
- Checked: on the real notes, read only, the request becomes 27,717 bytes with all six scenes; the popup at 1280 and 390 px, by keyboard, with a stand-in AI; types; 2 new tests; 45 related tests.
- Known: the limit itself is the same, so a long brief without such a part can still be refused. browser-creative-generation runs to its end but fails on Windows when it deletes its locked temporary file, on main too.
- Not checked: with a real AI.
## 2026-12-25: Tabs and filters on Projects (merged 2026-12-25)

- Projects has three tabs: In progress, For Review and All. The chosen tab is remembered on this computer; All opens first.
- For Review: every shot is approved, so the whole video can be watched, and there is no up-to-date export yet. In progress: everything still being made, also while Create with AI or an export is running. A finished video, exported and not changed since, is only under All. A video changed after its export goes back to In progress, or to For Review once its shots are approved again.
- Filters by name and by date (from and to) work inside the chosen tab, with one button to clear them. The date is the last update, the one on the card; the app does not keep a creation date.
- A message says when a tab is empty or nothing matches. Hidden cards keep their covers, so nothing is drawn again while typing.
- Checked: in the browser at 1280, 390 and 320 px: tabs by keyboard, filters, clearing, the messages, and open, edit and delete on a filtered card; the real project list, read only; types; 2 new tests.
- Not checked: Create with AI and Recreate with AI pressed inside a tab. A recreated project starts under In progress, so it does not show while For Review is open.
## 2026-12-25: Video Production plays the newest approved shots (merged 2026-12-25)

- After a new voice was recorded and every shot approved again, Video Production kept playing the last approved video, with the old voice, until Approve composition was pressed. It now plays the newest shots as soon as every shot is approved. This covers every change to a shot, not only voices.
- While a shot still waits for approval, the last approved video is kept as before. Export still waits for Approve composition.
- Checked: on a private copy of the real story, 18 of 42 voice lines were the new ones before and 42 of 42 after, also after approving; 1 new test; 40 related tests.
- Known: a timeline with cuts made by hand asks to be reviewed and saved again after a shot changed. No video was exported.
## 2026-12-25: A new style keeps approvals; Refresh and Recreate with AI on projects (merged 2026-12-25)

- Scene Production: another artwork style or 3D world keeps every shot approval, movement review, saved timeline and video approval. The approved video is saved again in the new look. A shot that was not approved still waits, and any other edit still asks for approval.
- Projects: Refresh, next to the export button, gets the newest data and draws the cover again. It says when it is up to date, or that the data could not be loaded. It changes and exports nothing.
- Projects: Recreate with AI makes a new project from the same brief (idea, length, language, style, 3D world) and starts Create with AI on it, after the usual question with the number of AI requests. The old project is not touched. The new one starts under the old name until the AI names it.
- "Make again" is now called "Export again", because that is what it does.
- Checked: on a private copy of the real projects, seven of them switched 3D world and kept the same approvals; the buttons at desktop and phone size; types; 4 new tests; 69 related tests.
- Known: a style change takes up to about 3 seconds on a story with 37 to 52 shots. Approvals lost in earlier style changes do not come back. Voices, music and drawings changed by hand are not copied to a recreated project. "five-step project states migrate" (workflow) fails on main too. No real AI made a recreated video and no video was exported.
## 2026-12-25: People stay sharp when the camera comes close in a 3D world (merged 2026-12-25)

- In a 3D world each person was drawn once as a picture at most 416 pixels tall, and a close camera stretched it up to seven times. People, the things they hold and the crowd are now drawn as large as the camera shows them, in preview and in the video. Stories without a 3D world were already sharp.
- A slow zoom redraws a picture only at a few sizes. Nobody outside the frame gets a large picture. The pictures kept in memory are limited to about 200 MB.
- Checked: stills of real close-ups at 1080 by 1920 before and after, in a painted and a line style; types; 4 new tests; the related 3D, drawing and storybook tests.
- Known: a close-up in a 3D world takes about twice as long to draw at video size (about 90 ms a frame instead of 45 on this computer), a medium shot about the same as before. "a saved design is drawn from that design" (stick3d-cutout) fails on main too. No video was exported.
## 2026-12-25: A shot tracker shows who is in every shot (merged 2026-12-25)

- Creative Studio > Visual Identity has a Shot tracker: one row for each character, one column for each shot, with who is on screen, who speaks and the total time on screen. It is read from the plan, needs no AI and shows once shots are planned.
- Selecting a shot opens it in Scene & Shot Planning. This works on an approved plan too.
- "Worth a look" names a character who is never on screen, is listed in a scene but not drawn there, is away for three or more scenes in a row, or speaks off screen. It never blocks anything.
- Fixed on the way: jumping to a shot (also from Review) showed the scene's first shot when that scene had not been opened before, and landed in the middle of a long shot card. It now opens the shot asked for, at its tab.
- Checked: on a private copy of two real stories (37 and 52 shots) at desktop and phone size, by keyboard; types; 4 new tests and 1 new browser test; 101 related plan and story tests.
- Known: on a 1100 px window the 37-shot story fits and the 52-shot one scrolls sideways inside the map; on a phone both scroll. The 3 tests in browser-scene-navigation look for the removed Scene Keyframes page; one was run on main and stops there too.
## 2026-12-25: Check shots sees more, and AI fixes what it finds (merged 2026-12-25)

- New free checks, no AI: people drawn inside each other (also in the 3D world), things a shot shows that have no design, and drawings with a visible fault, such as floating or far too big.
- The AI look also judges details: sitting on or holding nothing, floating things, a place that is almost bare. Its instructions changed, so looks made before count as out of date and are asked for again only when the person presses AI look.
- "Fix with AI" is beside each remark an AI can change, and "Fix all with AI" is above the list. One yes shows the number of AI requests: one for each shot or drawing. A face out of the picture is first framed again without AI.
- Each change is checked. One that does not help, or makes something else wrong, is taken back and stays in the list as not fixed, with the reason. What only an AI can see is called "Changed", not "Fixed", until it looks again.
- Before and after pictures, and Undo for each one. Undo is refused when the shot or drawing was changed again since. Changed shots and drawings need approval again.
- Create with AI uses the same checks: it draws a faulty or bare drawing again once, at most 4, within its limit of 8 changes, and keeps the old drawing when the new one is worse.
- The run is kept in a new table, shot_fixes, which backups and project exports include. Backups and Create with AI wait for a running fix.
- Checked: the people check gives no false alarm on 211 saved shots, and finds 4 real drawing faults in 3 projects; the whole flow in the real popup at phone width with a stand-in AI; types; related and backup tests pass.
- Not checked: with a real AI, so how often its changes help is not known; and no video was exported.

## 2026-12-25: Add audio is on every tab of Assets > Audio (merged 2026-12-25)

- Assets > Audio has an Add audio button at the top. Before, adding a file was only possible inside Recordings & audio, while the page opens on Voice profiles.
- It takes a recording, music or a video, opens Recordings & audio and shows the upload there. It uses the same upload, limits and checks as before; the old button inside the list is gone, so there is one place to add.
- Checked: in the browser at phone and desktop size: the button on all five tabs, one upload saved once, the same file twice and a text file both refused with a reason; types; the 3 browser tests of this page.
- Known: four older browser tests (audio library, analysis, engine, voices) look for an "Audio Intelligence" page that is no longer in the app. Two were run on main and stop there without this change too.
## 2026-12-25: One button fixes every caption that flashes by (merged 2026-12-25)

- "Captions stay long enough to read" in the shot check has a Fix All button. Before, each caption had to be opened and changed by hand.
- A caption that is too quick first gets the silence around it, then time the captions beside it can spare. The words stay the same, no AI is used, and the shots are checked again by themselves.
- It is saved as a caption correction, so "Reset to recording" still undoes it for one line. An approved shot whose captions change needs approving again, as with a change by hand.
- A caption with no time to spare around it is left alone and stays in the list.
- The check counted the last words of a line as gone when the voice stopped, though they stay until the caption ends. It now counts what is really shown.
- Test corrected: the shot check test expected a large held object to hide a face. Since the hand actions change it is held below the face, so that test had been failing on main.
- Checked: on a private copy of the real projects, all 9 quick captions in 3 projects were fixed with the same words, starting at most 0.5 s earlier; the button pressed in the real popup at desktop and phone size; types; 654 related tests pass. 4 others fail (three on files Windows keeps locked, one on voice quality notes), and they fail the same way on main.
- Not checked: how the new timing feels against the voice, by listening.

## 2026-12-25: The 3D camera stays on the person (merged 2026-12-25)

- Seen as: in Ang Bangko ni Lolo, close pictures slid off the face to the hair, and people left the picture.
- Cause: the 3D camera aimed at the height of a standing adult, so it missed children and anyone who sits, kneels or lies down. A zoom was measured from the middle of the set, which more than doubled the size of a person. A pan moved over the same piece of the set wherever people stood.
- It now aims at the real face, averaged over most of a second so it does not bob with every step. Zoom, pan and a turned camera are measured from the person, and a close picture is never closer than the face fits. A wide shot keeps everybody inside. A zoom on one person is as gentle as in the flat picture.
- It is done while drawing: plans and approvals are untouched. Videos with the 3D world off are not changed.
- Checked: where the main face is at five moments of every shot. Cut off or outside in portrait: Ang Bangko ni Lolo 15 of 37 shots before, 0 now; Ang Huling Linggo ni Tatay 10 of 20 before, 0 now; also 0 in landscape and square. Stills of 13 shots; 340 related tests; types.
- Not checked: a new export or the motion played as a video.
- Known: "a saved design is drawn from that design, and an animal body type has its own shape" fails the same way on main.

## 2026-12-25: A design without a head is no longer refused (merged 2026-12-25)

- Seen as: "The answer held no usable design" for Ben in Ang Bangko ni Lolo.
- Cause: in the painted styles the AI is told that the app draws the head and takes only skin, hair, shoes and clothes. When it then left the head out, the app refused the whole answer.
- Such a person now gets a plain head in their skin colour, which only a stickman style would show. Animals, and people in a stickman style, still need a drawn head.
- Checked: Ben's own saved answer is accepted and draws in his 36 shots; related tests; types.
- Not checked: a new design asked from an AI.

## 2026-12-25: Places keep every detail, and everyone who sits has a seat in 3D (merged 2026-12-25)

- Simple places: the app kept only the first 60 shapes of a drawing (20 to 30 for parts of a person) and threw the rest away. "Bakuran sa Palayan" was drawn with 100, so its tree, pots and sacks were lost. There is no limit any more, and the message about 60 shapes is gone.
- Places drawn before stay as they were cut. On 2026-12-25 the owner had 12 of them put back from the saved AI answers, in five projects, after a backup (`workspace/backups/wanderer-before-restoring-places.sqlite`). Those places and the shots that show them need approving again.
- Sitting on nothing: the 3D world never drew a seat. A person who sits now gets the same chair as in the flat picture, unless they sit on a planned seat such as a bench. The flat picture no longer puts a chair on top of a planned bench.
- "Not designed": Create with AI designs only what a shot shows. An object no shot shows now says on its card that the video does not need a design for it.
- Checked: all 211 saved shots of 7 projects draw; stills of 12 sitting shots; six places cut and full, flat and in 3D; types; related tests, also those drawn in a browser.
- Not checked: a new export, the references page by eye, and a new design by an AI.
- Known: the chair appears only when a person is more than halfway down. Two tests of `tests/object-real-size.test.mjs` still fail, as they did on main.

## 2026-12-25: A hand-over across a full table no longer stops Create with AI (merged 2026-12-25)

- Seen as: "AI look and fixes: Something went wrong in this step" in Ang Huling Linggo ni Tatay, also after Continue.
- Cause: drawing refused a hug, hand-over, held hands or push between people who start more than 7 apart. Since people are kept apart in every shot (earlier today), four at a table can start 8 apart, though planned closer.
- That refusal is gone: people step to each other before they touch, so where they start says nothing. A person who is not in the shot is still refused.
- Checked: all 211 saved shots of 7 projects drawn before (1 failed) and after (0); still pictures of the shot; types; related tests.
- Not checked: Create with AI run again to the end, and a new export.
## 2026-12-25: The camera moves calmly to a hug (merged 2026-12-25)

- Cause: the camera always took half a second to go from one person to two who touch, however far that was, and pushed back in while they stepped together. It also began that move just before a cut, which threw it away.
- It now takes a second and a half, at an even pace, and closes in more slowly than the people do. The same goes for giving, holding hands and pushing, and for the 3D world.
- A shot that opens on a hug starts with everybody in it who takes part, also a third person who joins later. A picture that is cut as the hug begins stays where it is.
- It is done while drawing: plans and approvals are untouched, and an old video only needs a new export.
- Checked: the 53 shots of a real project before and after, where only the hugs changed (2:38 from 268% to 90% zoom a second; the wasted move at 3:05 is gone; the cut at 2:01 now changes size clearly); stills of them; types; related tests.
- Not checked: a new export or the motion played as a video (the owner asked for no export tests), and the 3D world by eye.
- Known: two tests of `tests/object-real-size.test.mjs` still fail, as they did on main.

## 2026-12-25: Cuts change the size of a person clearly, and rides stop gently (merged 2026-12-25)

- Cause: in a portrait video of the painted styles a close shot was only 8% closer than a medium one, so a cut between them looked like a twitch.
- A medium shot of one person in portrait is wider, halfway between wide and close. It zooms in up to its size instead of past it. Landscape, square and the other styles keep their sizes.
- A cut to the speaker inside a medium talk is clear for the same reason: about 1.6 times closer instead of 1.2.
- Anything that moves along a path starts and stops softly, and the camera that follows a rider with it. It covers the same distance in the same time, so it is a little faster in the middle: the last ride of that project peaks at 178% of the picture width a second instead of 158%.
- It is done while drawing: plans and approvals are untouched, and an old video only needs a new export. Its medium shots then show more of the body and the place.
- Checked: every cut of a real project of 53 shots. The ten cuts that looked like a jump (0 to 15% change of size) now change by 40% or more, four of them by 25% because the medium shot zooms in before the cut; still pictures of those cuts; types; related tests.
- Not checked: a new export or the motion played as a video (the owner asked for no export tests), and the 3D worlds, which have their own shot sizes.
- Not done: a fade where the time of day changes.
- After merging with the hands work: two tests of `tests/object-real-size.test.mjs` fail, and fail the same on main without this change (a thing named Telepono is now hand-sized). The camera also closes in or pulls back within half a second when two people start to hug (2:38 and 3:05 of that project), and the cut at 2:01 keeps nearly the same size.


## 2026-12-25: Hands touch what they work on, and people can bend, lie, jump and kneel (merged 2026-12-25)

- New hand actions: eat, drink, stir, wipe, fix, tap and wear. The hand goes to the thing itself: food and cups go to the mouth, a helmet ends on the head. The AI is told to use these instead of inventing a movement, and they can be picked by hand in the scene editor.
- If the AI names a thing that is not in the shot for one of these, the action still plays without it, and the scene is not lost.
- Picking up and putting down: people bend to the floor, and the thing stays in the hand. Behind a table they lean only a little, so the face stays in view.
- People can now lie (on a bed indoors, eyes closed unless they talk or feel something), jump and kneel. They get up before they walk.
- Shrug, nod and turn are clearer. A turn without a direction goes the other way.
- Close pictures of a hug, a hand-over, holding hands or a push keep both faces in the picture.
- Hands that hold something at a table show above its edge, and a large held thing is kept below the face.
- Fixed on the way: papers stood upright on the table instead of lying flat, and things with Filipino names (plato, baso, garapon, barya...) were left on the floor at full size. They now go on the table, hand-sized.
- In the 3D world: lying, bending and jumping people are no longer cut off, a close hug shows both faces, and a held thing is no longer drawn from another action's saved picture.
- It is done while drawing, so saved plans and approvals are untouched and an old video only needs a new export.
- Checked: 47 moments from the real projects drawn before and after; the new actions as stills in Storytime, Cinematic Cartoon, Storybook Cartoon, Bold Line and the 3D world; types; 636 related tests pass on the finished code. 3 tests about deleting voice model files fail, and they fail the same way without this change. Two stored test pictures were redrawn on purpose, because a nod now moves the head.
- Not checked: a new export (the owner asked for no export tests), the movement as moving video, and a new plan written by the AI with these actions.
- Known: shots that are already planned with an invented movement keep it until their action is changed. A hat put on stays on for that shot only.
## 2026-12-25: People no longer hide each other, and the camera follows a rider (merged 2026-12-25)

- Cause: the app keeps people apart, but left that out for a whole shot as soon as anybody in it walked, hugged or gave something. People were also layered in the order of the plan, so a child listed first stood behind the adults.
- People now start apart in every shot. A walk ends beside another person, on the side they came from; walking past somebody still works. Positions set by hand are kept.
- In a hug or a hand-over, a third person in between is not walked into. Two adults hug a little further apart, so both faces show.
- Whoever is shorter is drawn in front, and a rider in front of everybody.
- The camera follows whoever is riding. Before, it stayed where the ride began, and the picture was empty when the bicycle left.
- It is done while drawing, so saved plans and approvals are untouched and an old video only needs a new export.
- Checked: the 53 shots of a real project measured before and after (12 with a face hidden before; 4 after: two people hugging, and Romy behind Nico as he rides past); still pictures of 13 of them; types; 401 related tests.
- Not checked: a new export (the owner asked for no export tests), and the 3D worlds by eye.
- Known: a hidden face is still only a remark in the shot check and does not stop an export. Plates can float under a painted table.
- Known: 21 tests of the development server, model files, voices, planned motion, uploaded media, old projects and discovery fail the same way on this computer without this change.
## 2026-12-25: A silent Edge voice connection no longer loses a line (merged 2026-12-25)

- Cause: the service was not away. Now and then one connection stays silent (1 of 60 neutral requests), and the app waited 30 seconds and gave the line up.
- A line without an answer is asked again on a new connection, up to three more times, in the same voice. A silent connection is given up after 8 seconds.
- When a line gets no answer at all, the next lines ask once for a minute, so a service that is really away does not hold a long video up. Create with AI still tries again later.
- A long line is no longer cut off after 30 seconds.
- Checked: a stand-in service that is silent, empty, away, back and cancelled; 39 neutral sentences spoken by the real service, one of them 90 seconds long; related tests.
- Not checked: a real silent connection being repaired; none came up in the last check.
- Known: "voice options say how good each voice is expected to be" fails the same way on main.

## 2026-12-25: Trim audio in Assets and in Audio Mixing (merged 2026-12-25)

- Assets, Audio: every ready sound has a Trim button. It opens the waveform: drag the two ends, or type the times, listen, and save the part as a new file. The original is never changed. The same list in Audio Production has it too.
- Audio Mixing: the MP3s to choose from have the same Trim button. A placed song could already be cut, under Edit; that button now says "Trim and edit", also for the background music.
- An MP3 stays an MP3, so a trimmed song can be used in Audio Mixing and by Create with AI. Everything else becomes a WAV.
- A trimmed copy stays when its original is deleted. A trimmed AI voice stays marked as AI, also then, and cannot be used as a voice reference.
- The waveform with its two ends is now one component, used by Assets and Audio Mixing.
- Checked: 136 related tests passed and 9 that cannot run on Windows were skipped; browser tests of both screens at phone width, one as a phone that ignores volume; types.
- Not checked: a real phone, a very long recording, the full test suite, Mac.
- Known: background music added by Create with AI is still cut by typing the start and end, without a waveform.

## 2026-12-25: The camera shows the named person, feelings last, and wrong actions are repaired (merged 2026-12-25)

- The camera shows the person the plan names. The AI often wrote a name or a phrase ("mukha ni Mercy") where an ID belongs, and the camera then showed whoever stood first. New plans get the ID. In saved plans only a close or over-the-shoulder picture of the wrong person is put right; every other shot keeps its approval.
- A smile, sadness, fear, anger, crying, tiredness or worry stays on the face, a little weaker, until that person feels something else. A laugh, a surprise, a thought or confusion still passes. Applied while drawing, so saved shots and approvals are untouched.
- Create with AI now also changes a shot when AI look's only remark is a wrong action. The limits stay: at most 8 shots, within the agreed number of AI requests.
- References: the button on an environment now says "Choose environment", and its list of outdoor places is called "Outside Environments", as in Assets. The homes, places and saved designs behind it were already there.
- Checked: 418 related tests passed and 1 was skipped, without the export tests; types; the environment picker in a browser at phone width, on a separate build.
- Checked: the owner's five saved projects, read only: 5 of 154 planned shots showed the wrong person (Maliit na Bilog 2.2, 8.2 and 12.2; Ang Isang Pirasong Manok 1.3 and 3.3). All five were drawn again as stills and show the right one.
- Not checked: a plan or a repair by a real AI, a video (the owner asked for no export tests), the full test suite, Mac.
- Known: those five shots, and the shot after each, need approval again, because their picture changes. A phrase that names several people, or a prop, is still not followed.

## 2026-12-25: Create with AI can stop before the export (merged 2026-12-25)

- The pop-up has a checkbox, "Stop before the video export". With it, the run does every step up to Approve and then ends without rendering.
- The project's tile then shows "Export the video", which asks once more and goes on from there. Nothing that is ready is made again.
- The last choice is remembered on this computer. It is off the first time, and always off when the export is all that is left.
- Checked: a run with stand-ins that stops and then goes on; the pop-up and the tile at desktop and phone sizes; types; related tests.
- Not checked: a real run with an AI, or a real render (the owner asked for no export tests).

## 2026-12-25: Project tiles show the video's cover (merged 2026-12-25)

- The background of a project's tile is the thumbnail chosen in Publish, or else the cover the app draws from the first shot. A project without shots keeps the plain background.
- The cover is drawn again when the plan changes. Covers are drawn one after another, on this computer, with no AI.
- The picture part of a tile is taller (16:9), the same on every tile.
- Checked: the Projects page at desktop and phone sizes with a private copy of the owner's projects, one of them with a stand-in thumbnail; types; related tests.
- Not checked: a page with very many projects.

## 2026-12-25: Series Studio is out of the navigation for now (merged 2026-12-25)

- The Series button is gone from the main navigation. The page, its saved series and the Series kind of video are kept, so it can come back with one line.
- Checked: types, and the navigation in a test build of the app.
- Known: tests/preview-mode.test.mjs passes its navigation part, then stops at the SAM 2 tab, which was removed from the app earlier.
- Known: a project linked to a series still cannot be deleted, and there is no page to unlink it while Series is hidden.

## 2026-12-25: Storytime Stickman arms come out of the sleeves (merged 2026-12-25)

- An arm starts at the edge of its sleeve. Before, it was drawn over the cloth from the middle of the sleeve.
- In a hug, an arm that starts in front of the body shows its sleeve there too, so it no longer grows out of the shirt.
- Somebody walking swings the far arm behind the body, as Cinematic Cartoon already does.
- Checked: pictures of rest, wave, point, talk, think, walk, sit and hug, with short, long and striped sleeves, a wide body and from behind; walking with something in the hand; related tests.
- Not checked: a real video (the owner asked for no export tests).

## 2026-12-25: Create with AI repairs its own errors (merged 2026-12-25)

- A voice line that cannot fit: when the video has no seconds left to share, the video becomes longer by what the recordings need, up to 600 seconds. Before, the run stopped.
- The online voice service does not answer: it is asked up to six times, with longer waits, about five minutes in all. The chosen voice is kept.
- A render that fails is started once more. It is not when only a person can help, such as a full disk.
- The last check finds an empty picture, a hidden face, a missing recording or an unapproved reference: the app or the AI puts it right before the run may stop.
- Any other step that breaks is tried again once.
- Everything stays inside the number of AI requests the person agreed to, and each repair is written under What it did.
- Checked: new tests with stand-ins, related tests, and a private copy of the stopped project "Maliit na bilog", which went on by itself (95 seconds instead of 94), with no AI request sent.
- Not checked: a real render (the owner asked for no export tests), the full test suite, Mac.
- Known: it still stops when the AI limit is reached, the agreed requests are used up, the app is closed, or the same error comes back. A video that already stopped goes on only when Continue is pressed.

## 2026-12-25: People move like people (merged 2026-12-25)

- A push: the one who pushes no longer jumps back. Both step, and both stay where the push leaves them. Someone pushed still walks to the planned place afterwards.
- Hug, give, hold hands, push, pick up, put down, open and write: people take steps instead of sliding, start early when there is time, and step back afterwards. Whoever sits stays seated and the other one comes to them.
- A seated person stands up before walking.
- A walk that is too fast for legs takes the free time around it, then becomes a run. In a shot too short even for that, the person goes only part of the way.
- A talking hand opens toward the listener. Now and then both hands open.
- Works in every art style and in the 3D worlds, and the footsteps are heard. Saved plans and approvals are not changed; these moments are drawn differently, also in existing projects.
- Checked: a new movement test, the type check and about 80 related test files passed; three files failed when run together and passed by themselves. Frames looked at in Cinematic Cartoon; the 3D worlds measured only.
- Not checked: any exported video looked at (one test that makes a small video was run by mistake), the full test suite, Mac.
- Known: animals keep the speed they were planned with. A seated person reaches for a far thing without getting up.

## 2026-12-25: Head shapes and hairstyles after the owner's sheet (merged 2026-12-25)

- Every person in the three cartoon styles can have another head shape. Men: round, oval, square, long, wide, angular jaw. Women: round, oval, heart-shaped, soft square, pear-shaped, diamond. Any hair fits any head, also hats, beards and glasses.
- Choose it in References (Choose, Men's heads or Women's heads) or in Assets, Characters. It keeps the hair, the clothes and an approved design. The round head is the one every project had.
- New hairstyles: messy hair, slick back, undercut and receding hair for men; top bun and shoulder-length hair for women. Drawn again: buzz cut, side parting, spiky hair, pixie cut, wavy hair.
- Taken out of the men's list at the owner's request: fluffy hair, layered shag, wolf cut, mohawk mullet, full beard, straw hat, quiff, dreadlocks. A project that already uses one keeps it.
- When several men have the same undescribed short hair, the fourth now gets an undercut instead of a quiff.
- Fixed in Cinematic Cartoon: many hairstyles left the back of the head bald behind the ear.
- Checked: 362 related tests and the type check passed; two browser tests on a separate build, at 390 and 1898 px wide, choose a head, save it and list the new tabs; all nine head shapes looked at with eight hairstyles in the three cartoon styles, and every new or redrawn hairstyle.
- Not checked: any video (the owner asked for no export tests), the full test suite, Mac.
- Known: the six older styles and the 3D worlds have no head shapes. The app does not read a head shape from the story yet; it is chosen by hand. A story that itself says straw hat, beard or quiff still gets one. The comic quiff and comic beard are still in the list.

## 2026-12-25: More outside places, more atmosphere, and artwork that opens large (merged 2026-12-25)

- Sixteen new places outdoors, 23 in all: school yard, hospital, barangay hall, police station, airport, bus terminal, office district, subdivision street, sari-sari store, carinderia, playground, cemetery, country road, riverside, mountain view, ferry pier. They follow the hour and the weather and work in all nine art styles.
- The seven older places have more in them: goods in the shops, fish and rice at the market, a scarecrow and flooded terraces in the rice field, clouds and birds. The carabao and every broad tree were drawn again.
- The cemetery follows a picture the owner gave as a guide: a wall of niches with candles and flowers, whitewashed tombs and an open blue gate. The picture itself is not in the app.
- Ten new atmosphere effects, 19 in all: storm, leaves, petals, fireflies, sunrays, dust, rainbow, stars, fireworks, confetti. A storm wets the ground, darkens the sky and sounds like rain; its lightning flashes twice in eight seconds. The AI planner is told when each one fits.
- A click on any picture in Assets, Artwork & Media, or in the saved stickman designs, opens it large. Escape or the × closes it.
- Checked: 358 related tests and the type check passed; three browser tests on a separate build, at 390 and 1898 px wide, which now open a character, a place and a saved artwork large; every new place looked at in Cinematic Cartoon, three places in the other seven styles, and every new effect in Cinematic Cartoon and Monochrome.
- Not checked: any video (the owner asked for no export tests), a plan by a real AI that uses the new effects, the full test suite, Mac.
- Known: a 3D world does not show the rainbow, sunrays, stars or fireworks. Stars, fireworks and the rainbow stand behind the buildings, so a wide picture with little sky shows little of them. In a wide picture two people standing in the middle can cover a sign.

## 2026-12-25: Characters, homes, places and atmosphere in Assets, in every art style (merged 2026-12-25)

- Assets, Artwork & Media now has five tabs: Characters, Houses & Interiors, Outside Environments, Atmosphere, and Artwork Designs (the former Artwork & Media page). They use the full width of a desktop screen.
- Every tab has an art style filter. In the first four the pictures are drawn in the chosen style, and choosing a project sets the filter to that project's style. Only something in the project's own style can be added to it. Artwork Designs filters by the style of the project a piece came from.
- Characters are listed by kind, as in References: Women & girls, Men & boys, Comic women, Comic men. The older styles have one list of six.
- Eleven homes with four views each (outside, sala, kitchen, bedroom): Barangay house, Seaside house, Bahay kubo, Walk-up apartment, Condo tower, Concrete house, Ancestral house, Barong-barong, Old wooden house, Squatter area house, Riverside shanty. A shot can show another side of the same home, under Scene in its shot settings. The owner's pictures were only a guide; none is in the app.
- Seven places outdoors: rice field, beach, city street, market, town plaza, basketball court, forest path. They have no other views.
- Atmosphere sets the hour and the weather for every shot of one planned scene.
- Homes and places now work in all nine art styles. They are painted once, then `restyle.mjs` gives them the colours, lines and fills of the other seven. References, Choose offers them in every style too.
- A design of the location's own always comes first, and Create with AI does not design a location that has a ready-made place. No AI request is needed for any of this.
- A Cinematic location without a design now shows the barangay house instead of the kubo. The design and story instructions describe both kinds of house. Sawali walls are a zigzag amakan instead of a small grid.
- Fixed in Cinematic Cartoon: plants and the door stood behind the skirting board, the classroom had no desks, the fence had no rails, fire was flat triangles, clouds floated in front of the house, flicker turned the sky to rain, and forest light ended in a hard line.
- Fixed in the other flat styles: a strip of sky showed between the hills and the pavement in the village and the forest. Their stored comparison pictures were refreshed; only those rows changed.
- Fixed in 3D: house roofs sloped the wrong way, a tree and a lamp post stood on the road, the school bench had no legs, and rain, snow and wind fell inside a room.
- `tests/browser-stick-scope.mjs` failed before this work too, because the Approve this shot window covered its button. The test now closes that window first.
- Checked: 410 related tests passed and none failed, among them five that compare a real MP4 with the preview; three browser tests on a separate build, at 390 and 1898 px wide; the type check; and all 51 pictures looked at in Cinematic Cartoon, samples of them in the other art styles.
- Not checked: the rest of the related tests, mostly slow video exports, stopped at the owner's request; a video of the outdoor places or of a home in one of the other seven styles; the full test suite, a whole video planned by a real AI with these places, Mac.
- Known: a 3D world does not show these homes and places; it keeps its own set. Rain in 3D is hard to see and the 3D store sign is empty. Rain and snow still fall indoors in the flat styles where a location has no ready-made home. 16:9 crops the top of a roof. The poor homes share their furniture. The AI planner does not choose the views itself. Changing a shot's Location by hand drops its ready-made place.

## 2026-12-25: Backups open on a new computer, and five more fixes from the code review (merged 2026-12-25)

- A backup or project export from a database that still has an empty table of a removed feature (`sequence_subject_masks`) was refused on a new installation as "made by a newer version". Such empty tables are now left out. Unknown tables that hold something are still refused.
- The size limit counts only what is exported, not the whole workspace, and is 400 MB of records instead of 128 MiB. The search for record IDs is much faster, so a large backup holds the app for less time.
- No export, backup or restore starts while Create with AI is making a video.
- One damaged saved plan no longer stops the app from starting. That project says so, and the others open.
- Creative Studio keeps unsaved plan edits when the brief is saved but the plan is refused.
- A recording that is missing or cannot be read no longer closes Scene Production. The shot names the line to record again, and its pictures still play.
- Checked: a new test for each, the type check, and a copy of the real workspace (10 projects, 446 media files) backed up and restored into an empty one. Merged at the user's request before the related older tests had finished. Not checked: the full test suite, Mac.
- Known: a complete backup of about 50 large projects still holds the app for several seconds. A damaged project's own Scene Production request still fails; the app shows its damaged-plan message instead.

## 2026-12-25: A ninth artwork style, Cinematic Cartoon (on feature/cinematic-cartoon)

- People with big heads, small dark eyes, limbs in their own skin colour and real hands, edged by warm and cool light. Children, adults and grandparents, every hairstyle and piece of clothing the app knows, sitting, holding things and seen from behind.
- It shares the painted rooms, front table, drifting camera, captions, background people and even sound level of Storytime Stickman. `isPainted(style)` now decides that in one place.
- A grandfather is drawn after the owner's picture: feathered grey hair, high forehead, nose, wrinkles, cream polo, brown trousers and slippers. What the story says about his face and clothes wins. He has no cane.
- In a walk one arm swings in front of the body and the other behind it, so they do not cross.
- Adults have their own proportions: a head under a third of the height, longer legs and wider shoulders. Somebody sitting faces the viewer with knees forward and hands on the thighs, and a skirt lies over the knees.
- A beard is short and stays on the chin, clear of the ear.
- The other eight styles draw exactly as before: 640 drawings compared with main. A frame takes 75 ms against 61 to 71 for Storytime, measured on a busy computer.
- Checked: new tests, the type check, contact sheets looked at, and real MP4 exports in 2D and 3D compared with the preview.
- Not checked: a whole video planned by a real AI in this style. Its own places since: a bahay kubo inside and out (woven walls, bamboo posts, nipa roof, a ladder), a classroom, a street with the kubo and a sari-sari store, a forest, a wooden table, a chair in place of the stool, and the cup, plate, bowl and egg. Clouds drift and trees sway. Every place, vehicle and object a story designed is finished by the same file (`art/cinematic-places.mjs`): light, edges, shadow, wood grain, glass, panels on a bare door, a real floor or sky. The design instructions give the AI real sizes for doors, windows and houses, in this style only. A home is planned as a kubo unless the story names another house; the script writes the kind of house in the place's description. Weather: of 154 saved shots 148 had no effect, because the planner was only given the list; it now chooses the atmosphere for each scene. Rain, snow, wind, fog and clouds stay outside and rain shows on the window; fog and smoke are soft; with no effect the hour brings fireflies, mist, leaves and birds, or gold dust. Not tried yet: a place newly planned by an AI with those instructions. The 3D worlds keep their own sets.

## 2026-12-25: An export no longer gives up when the computer is busy (merged 2026-12-25)

- The check before rendering had 30 seconds, reading the finished file 15 seconds and the final quality check 3 minutes. On a computer at 100% that ended good exports. These limits now only stop a program that hangs: 2 minutes for reading a file, 30 minutes for the rest.
- The renderer may wait 5 minutes for its page to open and to be ready (was 60 and 45 seconds). It tries twice, which is how an export failed after 133 seconds with "could not use Chromium".
- Known: that message is still shown for almost any render failure, because the renderer always prints the word "browser".
- Checked: a test that no export step has less than two minutes, the type check, and three real MP4 export test files. Not checked: two Create with AI runs exporting on a full computer.

## 2026-12-25: A new video starts as Storytime Stickman in 9:16 (merged 2026-12-25)

- Creative Studio started with Bold Line Stickman in 16:9. Both can still be changed; saved projects keep what they have.
- An empty form remembered by the browser takes the new ratio once. An unfinished video with a title or notes keeps its own.
- Checked: a new browser test for these cases, the type check, the build and the page looked at. browser.mjs, browser-discovery, browser-creative-generation and preview-mode fail the same way on main on this computer.

## 2026-12-25: A parent's name no longer decides a character's gender (merged 2026-12-25)

- Marco, "Anak ni Nanay", was read as female: drawn with a bob and earrings, and his own story told by a woman's voice. Words about somebody else counted as words about him.
- The people a character is only related to are now left out ("anak ni Nanay", "son of his mother", "Lola Rosa's grandson"), and the script AI is asked to say who is a man, woman, boy or girl.
- Only characters made from now on are read this way. Those already saved have no `ownGender` mark and keep their look, voice and approvals.
- Checked: new tests, the type check, and every saved story that opens compared before and after on copies of the data: no difference. Not checked: a new script by a real AI.
- Failing on main as well, on this Windows computer: tests in remaining-stabilization, workflow, legacy-projects, openrouter-connection, planned-motion-repair and zonos-model-removal.

## 2026-12-25: Four must-fix problems from the code review (merged 2026-12-25)

- A full backup or restore no longer stops at a folder WanderHub did not make, such as `workspace/backups`. The backup leaves it out and names it. Something unusual inside WanderHub's own folders, or an unknown database table, still stops it, now by name.
- Create with AI: Continue works again after a usage limit. Confirming a run lifts the pause for the AIs that run uses.
- A screen refresh reads each plan far less often. On a copy of the real workspace (10 projects) one refresh held the server for 0.37 s instead of 1.38 s.
- "Sign in with Claude Code" finds the program that npm now installs on Windows.
- Checked: a new test for each, a full backup of a copy of the real workspace, and starting the real `claude` with `--version`. Not checked: a real sign-in, a real usage limit, the browser tests.

## 2026-12-25: References uses the whole screen on a computer (merged 2026-12-25)

- The References panel in Scene Production was held at 680 px, the width of a text form, so half a wide screen stayed empty. It now fills the panel, with larger cards and pictures from 871 px up. Phones and tablets are unchanged.
- Checked in Chrome at 1720, 1280, 768 and 390 px with six characters, and the picker test.

## 2026-12-25: 24 more hairstyles to choose from (merged 2026-12-25)

- Choose for a character has 24 new looks in Storybook Cartoon and Storytime Stickman, drawn after a sheet of hairstyles the user gave: 17 under Men & boys (34 in all) and the 7 long or girlish ones under Women & girls (23 in all).
- They are at the end of the list, because a project saves the number of a look. Saved projects keep theirs.
- Checked: every new look from the front and the back in both styles, the looks tests, related stick tests, the type check, the picker in Chrome at phone width, the four cartoon export tests, and one exported MP4 with Side braid and Anime spikes.
- Not included: a story that says "afro" or "wolf cut" does not pick these by itself, Comic men and Comic women have no new looks, and the other six styles keep their six looks.

## 2026-12-24: Two videos at once (merged 2026-12-24)

- Create with AI can make two different videos at the same time, and AI requests on one project work while Create with AI makes another. A third is refused with the reason.
- AI requests: one at a time per project (each answer changes its plan) and two in all. The rules that only concern one project, such as approving its script, no longer look at other projects.
- Voices, drawing, checks and exports still take turns. A video keeps its turn on this computer until it next asks the AI; the other one says that it waits.
- The database index `one_creative_job` is replaced by `one_creative_job_per_project` when WanderHub starts.
- Checked with a stand-in AI: two 6-second videos made from idea to MP4 at the same time in Chrome (`tests/browser-two-videos.mjs`), 148 related tests, typecheck. Not checked: two videos with a real AI account.
- Not included: a waiting line for your own request on the video that is being made. It is refused while an AI request of that video runs, as before.

## 2026-12-24: A phone has a back and a dark screen (merged 2026-12-24)

- A phone always showed its lit front, so in "Mamaya Na, Nay" the last call was on screen from the second scene. A shot now says what is seen of a phone: its lit screen, a dark screen or its back.
- The back and the dark screen are made from the approved front, so they match it and need no design or approval of their own.
- The plan chooses by what happens: back when somebody looks at it, lit when it rings or is shown, dark when nothing happens on it. The shot editor has the same choice. Shots saved before look the same.
- Checked: new tests, the stick tests, the type check, and eleven shots of that project looked at. Not checked: a plan by a real AI. That project gets its sides, its text-message look and the "Hindi naipadala" lines once this version runs.

## 2026-12-24: Phone messages say whose they are, and look like the app they are in (merged 2026-12-24)

- A chat on a phone is drawn as a text message, Messenger, WhatsApp, Viber, Telegram or Instagram, with its colours, header and bubbles and no logo. The plan uses the app the story names; without one it is a text, or Messenger when the chat clearly happens online. Without an answer it is a text.
- The plan must name whose texts they are and write them as that person would. A message can have a small line under it, such as the time or that it was never sent. The editor has the app and that line, and warns when nobody is named.
- Bubbles are as large as their words. Chats saved before keep their look until an app is chosen.
- Checked: new tests, the stick tests, the type check, and all six apps looked at in a 9:16 picture. Not checked: a plan by a real AI, and an exported video.

## 2026-12-24: Objects have their real size in any language (merged 2026-12-24)

- In "Mamaya Na, Nay" a phone was drawn taller than a person and hid faces. Small things were made hand-sized only by words in their name, nearly all English, so "Telepono" and "plato" were missed.
- The AI now says how big each object is in real life (palm, hand, table, arms or big) when it designs it, and the drawing keeps to that. Anything held stays clear of the face. In a shot with nobody in it the thing keeps its planned size, so its screen can be read.
- Only for objects designed or redrawn from now on. Earlier designs have no size, look the same and keep their approval.
- That project was corrected by hand in 16 shots, through the normal shot saving; they need approving and exporting again.
- Checked: new tests, all stick tests, the type check and the MP4 export tests (two ran out of time when six exports ran at once, and passed on their own). Not checked: a real AI answer with the new size.


## 2026-12-24: 22 review fixes, mostly Facebook and Socials (merged 2026-12-24)

- Posting: a refused status question no longer calls a video on the Page "Not posted". An upload survives a second break while it asks how far it got. A project cannot be deleted while its video is being sent. "part #2" at the end of a sentence stays there; only last lines of nothing but hashtags count as the hashtags.
- Planned first comments: a video that Facebook finishes later is followed up, so its comment goes out. Time Facebook needs is not lateness; time WanderHub was off still is.
- Comments: an answer written on Facebook counts, a hidden comment gets no automatic reply, and one deleted or refused video does not stop the others. A reply that did arrive is "sent", also when the answer was lost or the Page left the list meanwhile.
- Auto-reply: the daily limit counts every AI request. An AI reply can be cancelled in Jobs, and closing WanderHub does not wait for it. "Next time" and "susunod" alone in a sentence no longer ask for the next part.
- Socials page: a prepared reply can be edited, a failed one dismissed, and switching auto-reply off keeps rules that are not saved yet.
- "Also delete saved comments" waits for a running look, so nothing is written back.
- A Reel from elsewhere no longer hides the views of other videos.
- Your own uploaded recordings are not called computer-made voices. A clip made here and used for another line still is.
- A thumbnail whose picture is missing, as after a restore, can be used again.
- A device that is refused for Facebook gets no Facebook details in the state of the app. The job of a post is called "Post to Facebook", without the Page's name.
- Each fix has a test. All were seen failing without the fix, except dismissing a failed reply and keeping unsaved rules. `tests/facebook.test.mjs` 27 of 27, `tests/thumbnail.test.mjs` 7 of 7, and both browser tests (`browser-facebook`, `browser-stick-thumbnail`) pass in Chrome on a separate build. Not checked: the real Facebook, a real AI answer, and a real restore on another computer.

## 2026-12-24: Create with AI no longer loses a scene over one card (merged 2026-12-24)

- Cause: a phone, sign or card in an AI scene plan that was shown a little too briefly, or had a title slightly too long, made the app refuse the complete scene. The scene had to be asked for again.
- Now the card is fitted: shown longer, words shortened, last lines left out, or full frame. A card that still cannot be shown is left out. Each change is noted as "Adjusted automatically". A phone title may take two lines.
- One impossible movement or comic mark among good ones is left out of a scene plan too, as was already done for a single-shot fix. A shot whose movements are all impossible is still refused.
- Cards that a person edits are not changed; the editor still says what is wrong.
- Checked: the three saved AI answers that were refused for this reason are refused by the code before this fix and accepted now, with all their movements. In one, the third phone message is left out because the 6-second shot is too short to read it. Not checked: a new AI request.

## 2026-12-24: Socials page redesigned (merged 2026-12-24)

- Before connecting, Socials says what it is for. After that: a Page banner, tabs with icons and a count of waiting comments, and numbers with icons.
- New **Uploaded videos** section: each video on the Page with its picture, likes, times watched and comments, totals, and an order (newest, most watched, most liked, most comments). A number Facebook did not give is a dash.
- Pictures come from Facebook through the WanderHub server (only from fbcdn.net), so the page still loads nothing from other sites. Not tried with a real Page yet.
- Comments look like a conversation, with auto-reply and your own comments beside them. Share shows the chosen video and the Pages as cards.
- Checked in Chrome at 1440, 1200 (light) and 375 pixels against the stand-in Facebook; `tests/facebook.test.mjs` 12 of 12.

## 2026-12-24: Nine review fixes, from Creative Studio to export (merged 2026-12-24)

- The app no longer stops when a waiting reference design cannot start: the queue ends with a notice.
- The app no longer stops on Windows when an audio enhancement, a mix or taking the sound from a video is cancelled. A cancel now counts once FFmpeg has closed its file.
- An export that waits for another heavy job looks again every 2 seconds, also when that job is in another workspace. An export renews its lock every 10 seconds, so nothing heavy starts beside a long check of the finished file.
- A finished video counts as an older one after its teaser, background music, scene sound or Audio Mixing changes, and as the current one again when that is undone. This also holds for videos made before this fix, except that a change from one teaser to another is only seen for videos made from now on.
- Retry works for a failed reference design, also after others were drawn. It is refused when another AI was chosen meanwhile.
- Letters such as ñ and curly quotes stay whole in long answers of the AI command-line tools.
- Create with AI records, trims and fits the voices in groups of up to 100 lines, so a long video no longer stops at Voices.
- Automatic music leaves out songs over 128 MB, and marking one is refused with the reason.
- Each fix has a test that failed before it. Two real 12-second exports of test projects still render correctly. Not checked: a real AI answer, an export of a real project, and Create with AI on a real video with over 100 lines (checked with a stand-in).

## 2026-12-24: Clear steps for setting up Facebook (merged 2026-12-24)

- The setup window has six numbered steps with the names Meta uses now, links to the right pages, and each box beside the step it belongs to. It says that Meta shows "not found" to someone who is not logged in.
- Apps that manage a Page use Facebook Login for Business, which wants a Configuration ID instead of a list of permissions. There is a box for it and the sign-in uses it. Steps are from Meta's pages; not tried with a real app yet.

## 2026-12-24: Publish & Export, Facebook and Socials (merged 2026-12-24)

Specifications: docs/FACEBOOK-POSTING-PLAN.md and docs/SOCIALS-PLAN.md. **Nothing here has been tried on the real Facebook yet.** Everything about Facebook was checked with a stand-in Facebook on this computer (tests/helpers/fake-facebook.mjs), including in Chrome.

- Step 4 shows the video first, what is ready, the thumbnail, the post text and Facebook; settings are folded. The post text saves itself.
- A faint watermark with any text of up to 24 letters, in a different place in each scene, away from the edges, the faces, the captions and papers or signs. A shot without a clear place has none, and the video's card names it.
- The Thumbnail maker opens with six suggestions in the look of a story poster: large slanted cream letters, a glow, warm and cold light. Expression, layout, spotlight and colours can be changed. The chosen picture is kept with the project. It uses Georgia, or the computer's own serif font; no font was added.
- Write with AI suggests the post text and the thumbnail's words through the "Publishing metadata" setting, on a click, and replaces nothing by itself.
- Connect Facebook: the owner's own Meta app, sign-in in Facebook's window, then a Page chosen by hand. The sign-in is kept in facebook.json, and posts, numbers and comments in facebook.sqlite. Neither is ever part of a package or backup.
- Post to Facebook as a video or a Reel, after a final check that shows the exact text. Draft is preselected. An upload that breaks continues. When Facebook's last answer is lost nothing is sent again: the app looks on the Page, or asks.
- Socials (main menu): numbers of the Page and each video, where viewers leave and in which scene, what to improve after five posts, comments with reply, hide and delete, scheduled comments, auto-reply with own rules or AI, and sharing a link to other Pages.
- Auto-reply is off at first, starts with "Ask me first", never answers old comments, and leaves complaints, insults, links, health, law, money and personal details to a person. It stops when Facebook reports a limit, a block or an ended sign-in, and when the Page is changed.
- From another device, everything about Facebook is refused until WANDERER_REMOTE_TOKEN is set. It is not set on the owner's PC.

**To confirm on the real Page:** permissions without App Review; whether names and ids of commenters are given (without them every automatic reply waits for an OK); the names of the statistics; whether Reels are listed with the videos; hiding and deleting comments; the language codes of Filipino and Cebuano subtitles; Meta's view on automatic replies, for which no clear rule was found.

## 2026-12-24: Scripts that raise a question and answer it late (merged 2026-12-24)

- The request that writes the script now asks for an opening question or strange detail, a new question in each scene before the last, the main answer near the end, and every important question answered unless the brief asks for a cliffhanger.
- The story structure of the brief is kept, and an opening, pacing or ending the brief asks for comes first. Calm, educational and young children's stories get gentle curiosity. Nothing may be invented or misleading.
- No new setting and no extra AI request. It counts for new and regenerated scripts; saved scripts do not change. The request is about 0.7 KB longer, within the same 28 KB limit.
- Compared with a real AI (Claude Sonnet 5.6, low reasoning): three invented 60-second ideas, one script each with and without the rule. Openings were already good without it; the mystery and drama gained turns in the middle. Not checked: longer videos, factual stories, other providers, and a finished video.

## 2026-12-24: Review fixes for clothing designs (merged 2026-12-24)

- Words: "dressed in", "dress shirt", "on top of" and "investor" no longer count as a dress, a top or a vest, and "no jacket" or "instead of a jacket" is not worn. A trouser colour nobody named stays the story's, and a T-shirt on somebody the story puts in a dress comes with a skirt or trousers.
- Older designs keep the clothes they were approved with, whatever their description says. The one real design whose jacket had become a T-shirt shows the jacket again until it is redrawn.
- Prints: round pictures stay round, a print on a jacket or hoodie is not hidden by an open front, and only designs made for a cartoon style are printed. Adjusting an older design without touching its clothes adds no print.
- The AI is no longer asked for three clothing details where each one would be printed, and the References page says that a designed person's clothes come from the design.
- Checked with designs made by hand, drawn in both cartoon styles; no real AI answer and no exported video yet.

## 2026-12-24: A design changes what somebody wears (merged 2026-12-24)

- "Change tshirt design" was sent to the AI twice and nothing changed on screen: in the cartoon styles only the colour of a design's first clothing shape was used, and the kind of clothes always came from the story's words.
- The kind of top, trousers or skirt now follows what the design itself says, and what the AI draws on the top is printed on it: stripes, a picture, a number or letters. The AI is told so. Prints show only for designs made from now on; older ones look as they were approved.
- What a person asked for was never saved with the design on a normal run, so "You asked" stayed empty and the next drawing did not know it. It is saved now.
- On the real projects only one unapproved design changes (a jacket becomes the T-shirt that was asked for). Checked with designs made by hand in both cartoon styles; no real AI answer yet.

## 2026-12-24: People in a story look different from each other (merged 2026-12-24)

- In the second Filipino story four relatives came out as the same boy twice and the same woman twice, though they were described differently.
- The word list also reads words with the ending that ties them to the next one (blusang, kamisetang), tied and coiled hair in any order, combed to the side, messy, patterns, and "damit" as a dress when a woman wears it. A person nobody calls a woman in words, but who wears a skirt, a blouse or a dress, is drawn as one.
- New in the cartoon styles: a side parting and a crew cut. Storytime Stickman also draws a skirt, and the flowers, stripes, dots or checks of a top, and lines beside the eyes when they are described.
- Two boys, or two men, whose short hair is described no further no longer get the same head.
- Sixteen more hairstyles and head coverings are drawn in both cartoon styles, from the description: two braids, a fringe, a headband, a pixie cut, waves, space buns, a high ponytail, a flower and a headscarf; a quiff, a bowl cut, a mohawk, a man bun, shoulder length, a beanie and a straw hat. Plain long or short hair becomes another one when somebody of the same kind already has it.
- Easier to tell apart: women have coloured lips, girls have lashes, men have thicker eyebrows. This is only drawing, so it shows in every Storytime Stickman video and changes no approval.
- Twenty looks have the features of a comic face: ring eyes, dotted cheeks, sketchy hair and a mouth that is wide open by nature, and closes when somebody is sad, angry, worried or tired. They keep their own colours.
- Choose has tabs: Women & girls (16 looks), Comic women (10), Men & boys (17), Comic men (10) and My library in the cartoon styles, opening on the one that fits the person, shown on that person in their own colours. The other styles keep the six they had.
- Children are drawn smaller on their reference card, as they are in the shots.
- On a copy of the real projects: all four people of that story change; in the first Filipino one only the cousin does, so its shots need approving again; the two English ones are unchanged and keep their approvals.

## 2026-12-24: A teaser the AI picks, and a new Video Production page (merged 2026-12-24)

- One finished shot can play first, before the intro title and the story, in the whole-video preview of Video Production and in the export of the whole project. It is a copy: nothing is drawn, recorded or approved again. It ends in black. Its captions are in the SRT; the background music runs under it; Audio Mixing placements stay with the story.
- "Let AI pick" sends one request with the story in words and the shots of 2 to 8 seconds that end within the first three quarters. An answer that names no such shot changes nothing. A person can choose any shot of up to 10 seconds or turn it off.
- Create with AI has a new step, Teaser, with one more request. It leaves a chosen or turned off teaser alone, and finishes the video without one when none can be picked.
- Video Production shows the video first, with a drawn cover and one large button, the scenes to play by themselves, the teaser, and the frame rate and single shot under Options. The read-only shot list is gone (the multitrack timeline has the same), and the box about renders shows only when there is one.
- Checked with a stand-in AI and a real export: the exported file opens with the picked shot and is longer by exactly its length. Looked at with the first Filipino project on a copy, at 1500 and 390 px. Not checked: a real AI's choice, and a real iPhone.

## 2026-12-24: The player opens the music once, and four smaller fixes (merged 2026-12-24)

- The preview of a whole video opened the 6 MB music file again for every step of its volume: about 100 sounds and 143 to 159 requests in 20 seconds, and on a 3 Mbit/s connection 3.9 seconds played in 20. It now opens it once per round and changes the volume; the same test plays 19.0 seconds, with one request. The export is unchanged: it needs the pieces.
- Voice Generator says when recordings still play an earlier voice than the one chosen, names them, and records only those again. Each line names the voice of its recording.
- In Assets, Audio, the voice profiles and cloned voices are closed rows with a music icon, like the recordings. In Audio Production they stay open.
- On a computer the status of a production step is in the middle of the bar, on one line with the title and the buttons, from 1000 px width.
- Checked in Chrome with the first Filipino project on a copy, on slowed connections. Not checked on a real iPhone. Tests that look for a "My Voices" tab in Audio Production or a "Scene Editor" button were already failing on main; one of them is corrected.
- browser-audio-mixing failed now and then since this morning: it counted the slider's own move of a sound as a move by the player. It now counts from after that.

## 2026-12-24: Background music is kept in Audio Mixing (merged 2026-12-24)

- The background music panel is gone from Video Production. The track under the whole video is now the first row of Audio Mixing in Scene Production, with its volume, start, end, fades, repeat and "lower while people speak". Saved music and its settings are unchanged, and changing them keeps shot approvals.
- New music is added with "Add / upload music". Such a placement neither repeats nor gives way to speech; only the track Create with AI chooses, or one saved before, does. The old upload and replace controls are gone.
- Check shots no longer says "No music added" when there is only background music.
- Checked with the first Filipino project on a copy at 390 px width. Not checked on a real iPhone.

## 2026-12-24: The player no longer freezes on an iPhone (merged 2026-12-24)

- Since the volume fix of today, an iPhone's sounds go through a sound path of the page. Leaving the browser can put that path to sleep; the sounds then say they play but stand still, and the picture waited for them forever.
- Play now builds a new sound path when the old one sleeps, and makes the sounds tied to the old one again. The popup for choosing a part of a song does the same.
- A sound that does not move on for a second no longer holds the picture. The player goes on and says that no sound is coming through.
- Checked in Chrome made to act like such a phone, with the first Filipino project: frozen at 0.04 s before, plays now. Not checked on a real iPhone.

## 2026-12-24: People are drawn right from Filipino descriptions (merged 2026-12-24)

- In the first Filipino project a boy had a moustache ("walang balbas o bigote" matched "bigote") and his mother was drawn as a man with short hair: the descriptions were read for English words only.
- `app/shared/filipino.mjs` turns the Filipino and Cebuano words the drawings look for into English before they are read, for looks and for whether someone is a man or a woman. It is a word list, so a word missing from it is still not seen. What someone does not have ("no beard or mustache") is no longer drawn, in English either.
- A top took the skin colour when an AI design starts with the bare neck; it now takes the first shape that is not skin.
- On a copy of the real projects: the Filipino one needs its 52 shots approved again (one tap; nothing blocks it) and keeps all 54 recordings; approvals of the English ones are unchanged.
- Not fixed: the AI drew that project's blanket with a thick frame, so it looks like a television. It can be redrawn in Visual Identity.

## 2026-12-24: Long exports finish, and a Publishing kit that fills itself in (merged 2026-12-24)

- The export of a 197 second video was stopped at exactly 30 minutes with 4,008 of 5,910 frames done. The render now has no limit on its length; it is stopped only after 30 minutes without any output. Other programs keep their fixed limits.
- Caption mode, size and position are gone from the export form: the scene caption settings decide. Every captioned render also writes the SRT file that "Separate SRT" used to make.
- The Publishing kit opens filled in from the plan until something is saved. The text for each platform follows the main text until someone writes their own. Hashtags keep a phrase together (#OriginalShortStory, not #Original #short #story). The list of pictures shows only where a project has pictures; the Thumbnail maker starts with the video's title.
- Checked: the new tests fail on the old code and pass now; the kit and export form looked at in 390 px width with the real project on a copy. The whole 197 second project was exported on that copy: 5,910 of 5,910 frames in 61 minutes with tests running beside it, 1080x1920, sound at -14.4 LUFS, 73 captions in the SRT.

## 2026-12-24: Create with AI gets past refused shot fixes and hidden faces (merged 2026-12-24)

- First real run: 52 shots were planned and recorded, but 5 of 8 AI shot fixes were refused and the run stopped at 3 shots whose main face was never in the picture.
- Cause of the refusals: the request to fix one shot did not carry the rules for what a stage may hold. It now shares them with scene planning, whose own request is unchanged word for word. A single movement or mark that cannot be drawn is left out and reported, not the whole answer. The five refused answers, replayed, are all usable.
- Fixing one shot no longer moves other shots of that scene back to the scene's main place, and a fix can move a shot to another place.
- A face out of the picture or behind something is reframed by the app without an AI request: aim at the person, step back, then make props smaller. The first framing that keeps the face in view is used.
- No popup about single AI results while Create with AI is running; it handles them itself.
- Checked on a copy of the real project with a stand-in AI: 52 of 52 shots approved and the export step reached. Not checked: the real AI with the new request, and the export of that project.
- browser-audio-mixing failed once in five runs of the volume fix; the reason was not captured.

## 2026-12-24: The preview follows the volume on an iPhone (merged 2026-12-24)

- An iPhone ignores the volume a page sets on a sound, so music in the preview always played at full loudness while the export used the chosen number. On such a phone the player and Play selection now lead each sound through a gain of their own; other browsers are unchanged.
- Since iOS 15 the volume first reads as changed and goes back a moment later, so the check looks twice. The first version looked once and failed the test that copies this.
- browser-audio-mixing now runs both ways and measures what really comes out. Not checked on a real iPhone.

## 2026-12-24: Approve all shots and recordings at once (merged 2026-12-24)

- Check shots has Approve all for the shots (after one question, without watching each) and for the recordings (without hearing each). Reviewing one by one stays as a second button. Only the versions on the list are approved; a shot that changed meanwhile is refused.
- Fit every line automatically can now also give a long line more time from shots that have some to spare.
- Popups follow the height an iPhone really shows, so their title and bottom buttons are no longer cut off. Seen in a screenshot from the phone; checked at that size in Chrome, not on the phone.
- Checked with browser-shot-check, audio-takes-server, and on a copy of Before Midnight: the last long line fitted in 6 s and 32 shots approved in 2 s.

## 2026-12-24: Create with AI, from the idea to the exported video (merged 2026-12-24)

- Every project on the Projects page has Create with AI. After one confirmation it writes the script, describes the characters, plans the shots, draws the references, records the voices, trims silence, adds music, turns captions on, runs Check shots and AI look, changes at most eight shots with serious remarks, approves everything and exports. It runs on the server, shows its step, can be cancelled, and goes on from where it stopped. The run never uses more AI requests than the number shown before it starts.
- It stops and says why when a person is needed: a story that states facts, words that cannot fit, a used-up AI limit, a shot that is still blank or has its main face out of the picture.
- Voice lines that are too long get time from shots that have some to spare; captions over a face move to the bottom or the top; a changed shot that fails a must-pass check is put back.
- Music: a song of the user's own marked with a mood in Assets, Audio (a Filipino song first for a Filipino, Cebuano or Taglish story), else an instrumental beat the app makes itself. Songs are not taken from YouTube: that breaks its terms and copyright. The app's beats have not been judged by ear.
- Two older faults found on the way and fixed: a drawn shot made shorter kept its movements at their old times, and approving a plan could quietly drop a scene's own approval.
- Checked with browser-autopilot (idea to MP4 with a stand-in AI, real voices, browser and export; cancel and continue), and on a copy of Before Midnight with a stand-in AI: all 33 shots approved and the 91 s video exported. Not run with a real AI from an idea to the end.

## 2026-12-24: People speaking a line together are not a new character (merged 2026-12-24)

- A story line whose speaker was written as "Nico, Mila, at Romy" made a fourth character with no appearance. Joined names (comma, and, at, &, /) and words such as Lahat or Everyone now give the line to the first of the known people it names, and all of them are in the scene. A line has one voice, so they are not heard as a chorus.
- A project that already has such a character shows Join them on its card in Visual Identity. It is taken out after a save; an approved script and its scene plans stay approved, because no words change. Not offered once a planned shot draws it.
- Checked with dialogue-references, group-speaker-server and the staged creative tests, and on a copy of the project where it was found.

## 2026-12-24: What unlocks Video Production, as a checklist, and Check shots (merged 2026-12-24)

- Video Production opens when every shot is approved. A shot can be approved once its references are approved, its sound is recorded, approved and fits, and its motion was watched. Four boxes above Scenes count references, recordings and shots with the same rule as the lock, say what is next, and open the right tab.
- Scenes of an approved plan that already have shots no longer say Not planned; the lock never depended on that label.
- Check shots, beside Continue to Video Production, opens a popup that works while the step is still locked: seven things that must pass, six about the quality of each shot (dark or blank, main face in the frame, faces covered by things or captions, something happens, voice level, hurried captions) and three worth a look. It draws and listens on the device and uses no AI. Continue opens it too, and goes straight through when the last check still holds.
- Every Fix opens its own tool inside the popup: hear and approve recordings, trim silence, see and approve references, watch and approve shots one after another, change a shot, captions or music. On a copy of a real project that took 87 open points to 3 without leaving it.
- Approving a shot is one tap once the shot is on screen; the separate "I watched this shot" tick is gone.
- AI look sends three small pictures of each shot with the scene's script, one request per scene, only after a yes, to the Quality review route (Codex or Claude Code). Advice only. Run once for real on a copy of Before Midnight: 11 Codex requests, about 3 minutes, 52 remarks. It found the two shots drawn at home that belong at the mall. Of the dozen flagged shots looked at by eye most remarks were right; the wrong ones named intended things (passers-by, large cards), which the request now explains. That last wording has not been run against the real AI.
- Faces are not checked while a 3D world is on. Checked with shot-check, browser-shot-check, browser-stick-scene and the stick, transfer, audio and scene-production tests.
- Checked with browser-stick-scene (the checklist and the real lock open together) and on a copy of two real projects at 390 and 1280 px. Not checked on a real phone.

## 2026-12-24: Steadier sound in the player, and a tidier Audio tab (merged 2026-12-24)

- Stuttering sound: the picture's clock ran slower than the sound on a slow device, and the player kept moving the sound back to it (39 times in 25 s for one song at 8x CPU slowdown). The picture now follows the sound. Measured after: 0 moves on the same song and on a scene with recorded voices, at normal speed and slowed down.
- Audio tab: titles on the left, an icon on every section, Voice Generator folds like the others, Audio Mixing sits after Character Dialogue, and open sections have their spacing back in current Chrome.
- Waiting for Review is always listed. Trim Silence (N) cuts the quiet at the start and end of every waiting line; the untrimmed take stays in the line's history. On a copy of a real project, 25 lines lost about 0.9 s each, nothing louder than -48 dB was removed, and lines too long for their shot went from 9 to 1.
- Regenerate also covers lines still waiting for review, and each waiting line has Generate Again. The earlier take stays in the line's history.
- An uploaded MP3 can be renamed in the Add music popup and in the Audio Mixing list; the ending is kept and approvals are not touched. In Assets, Audio (and Audio Production) each file is a closed row with a music icon.
- Checked with: narration-fit (13), the audio take, sync and voice tests, browser-audio-mixing (with a slow-device step), browser-stick-scene, browser-livelier.
- Not checked: by ear, on a real iPhone. browser-audio-editor and browser-voice-clone-video look for the removed Scene Editor button, and browser-audio-analysis, -engine, -enhance, -library and -voices for a tab that was renamed; they fail the same way on main and do not cover these screens.

## 2026-12-24: Audio Mixing (merged 2026-12-24)

Scene Production, Audio tab, Audio Mixing: MP3s laid over the whole video, a scene or a shot, any number of them, overlapping each other and the narration.

- **Assets:** "Add / upload music" opens a popup to drop or choose several MP3s and videos, or use an MP3 already in Assets. MP3s go into the existing audio library, shared by all projects. A video (MP4, MOV, WebM) is turned into an MP3 and is never stored. The same file again reuses the saved one. A file used by a placement cannot be deleted. Uploads in Assets itself are unchanged and still keep videos.
- **Placements:** table `audio_placements` (`sequence/placements.mjs`), each with its file, scope, start inside that scope, part of the MP3, volume and fades. Editor popup with waveform, draggable handles, typed times and a preview that uses the same level and fades; Cancel saves nothing.
- **One mix:** `shared/audio-placements.ts` places everything on the clock for the preview and the export, through `masterAudioPlan`. The export cuts each piece once with its fades. A scene or shot preview, and a scene export, play the parts of longer placements that fall inside them.
- **Timing changes:** a placement that no longer fits, or whose shot is gone, is flagged with a way to fix it. Until then it is cut, fading out, at the end of its scene or shot.
- **Decisions:** placements are not lowered under speech, unlike background music. Changing them does not undo shot approvals.
- **"Preview the mix"** plays what there is without waiting for every voice line to be recorded.

Also fixed: project export and complete backup were refused, because `narration_queue` and `sequence_default_engine` were never registered for transfer. 51 transfer tests had been failing for that reason, not because of Windows file locks as assumed earlier; all 63 pass now. Strangers are drawn in front of a detailed place (they were hidden in the redrawn mall), and a redesigned reference keeps the story's name.

Checked: rules, uploads and saving in `audio-placements.test.mjs`; a real MP4 measured at over 120 moments, four placements and narration each at the right place, level and fade; the whole flow at phone width in `browser-audio-mixing.mjs`. Not checked: by ear, on a real phone.

Limits: a video without sound is refused. Volume goes up to 100%; several loud sounds together can still clip. If the timeline was rearranged in Video Production, a single scene's preview uses the planned order for all-scenes music.

## 2026-12-23: Faults found in the "Before Midnight" references, and what caused them (merged 2026-12-23)

The first project made in Storytime Stickman showed them. Saved data is unchanged; it is drawn right now, and the requests that produced it are corrected.

- **Two shots could not be drawn:** the jeepney was saved as a plain object, so "drive" was refused. A design with wheels is a vehicle now (`categoryOf`), and the design request says which designs travel.
- **Words misread:** "medium brown" gave beige skin; "four-legged" gave an egg; a close-up naming its design in words showed an empty card (`resolveInserts`). Scene plans are told to use design IDs only and to leave furniture to the place.
- **Sizes:** name tags are small and worn on the chest, a second held thing goes in the other hand, and drawers, candles, matches, clocks and party food have sensible sizes.
- **Tables:** a design that is a whole laid table gives only what lies on it. Shops and offices get a plain counter instead of a tablecloth.
- **Light:** places are known by name (`placeKind`): an open shop is lit at night, outdoor nights are less dark.
- **Place requests:** home, shop and outdoor places each ask for their own things (every place was told to have curtains, plates and a calendar). They also know the picture is 9:16, use daylight colours, leave out objects that have their own reference, and ask for clean clock faces.
- **A shot can be in another place:** scene plans can name one, and the shot editor has "Designed place".

- **Change requests on references were not followed.** "Must be a Pilipino Jeep" and "Pinoy Jeepney" each kept the first drawing (a wide car) and only wrote on it, because the request always sent the old shapes with "change only what the request needs", and Regenerate dropped both the request and earlier ones. Now: **Redraw** starts from nothing and follows the request; **Adjust** keeps the drawing and changes a detail, and says so when little changed; what was asked is remembered per reference (`stickDesigns.requests`, with Forget); the AI first writes what makes the thing recognisable; short built-in facts cover the jeepney, tricycle, parol, sari-sari store and bahay kubo; the story's language is sent. Wheels given at their place on the model are no longer moved twice.

- **Public places looked deserted.** The plan had asked for shoppers, but they were drawn tiny, in the old stick style, behind the counter; the jeepney stop had none. In Storytime Stickman background people are now drawn like the cast (`strangers.mjs`: smaller, softer, varied, some walking, always behind everything, at most 8). A mall, shop, market, terminal, church or street gets some by itself unless the shot, scene or place says closed, empty or alone. The shot editor has "People in the background", and scene planning is told public places are not empty. Other styles keep their pictures.

Checked: all 33 shots draw; the place choice saves at phone width on a copy of the data; three real redraws on that copy (Codex): the Jeepney stop twice, and the Last jeepney with the words "Pinoy Jeepney", which came back as one. The larger size now asked for a jeepney has not been tried. New tests in `reference-faults.test.mjs`. Not verified: a real scene plan with the new wording.

## 2026-12-23: Creative Studio sample pictures (merged 2026-12-23)

`style-thumbnail.ts` drew one undescribed person on a street for every choice. Artwork styles now show two people at a table at home, and 3D worlds show the same two on a street, in the selected style. Still drawn live by the video renderer; no files added. Checked at 390 and 1280 px on a copy of the data. `browser-rendering-style` and `browser-world3d-selectors` still expected 7 styles and failed since Storytime Stickman was merged; both now expect 8 and pass.

## 2026-12-23: Storytime Stickman, a style for family-drama videos (merged 2026-12-23)

Asked for after studying a reference video. Own designs; nothing of the reference's characters, name or story is used.

- **Style:** `Storytime Stickman`, the eighth artwork style. People come from the character descriptions (`hints.mjs`), drawn by `art/storytime.mjs`: large round heads, ink limbs, shading, patterned clothes. `paint.mjs` is a new 2D canvas painter for shading, patterns and wood grain; the other styles still use the Three.js renderer.
- **Rooms:** a painted home when a room has no design, a cloth-covered table in front whenever things lie on a table (a designed place's own table is then left out), papers lying flat, window light, lamp light at night, dust, dark corners. Best with the 3D world Off; it also works in the 3D worlds.
- **Camera:** always drifts and leans in; opens on everyone and cuts to the speaker from the second line.
- **Close-ups:** inserts `notebook`, `calendar` and phone layout `call`, each with a moving hand, in every style. **Transition:** `Flash to white`.
- **Captions:** preset `Storytime`, used by default with this style; a saved caption style still wins.
- **Sound:** exports in this style are levelled to -14 LUFS. No music is included.
- **Requests:** scene planning and place/object design requests carry guidance for this style. No AI request was sent, so their effect is not verified.

Checked: export matches preview within 1% (2D and 3D); a 26 s sample from project recordings at -14.1 LUFS; style switch, captions and calendar editor at phone width on a copy of the data; new tests in `storytime.test.mjs` and `storytime-export.test.mjs`. Drawing takes 34-40 ms a frame at 720x1280. Not checked: sound by ear, a real phone. Failing the same way on `main`: `browser-captions-editor` (approval popup), and discovery, legacy-project and media-candidate tests (Windows file locks). Clip-export and one planned-motion test also fail, as recorded earlier. The whole test suite was not run to the end, because the file-lock tests hang it.

## Better 3D worlds, and AI requests that follow the selection (branch feature/better-3d-worlds, NOT merged, NOT pushed)

- **Generating and regenerating follow the selected artwork style and 3D world** (`follow-selection.mjs`): applied where every planning, design and refinement request is sent. A plan written under another style kept that style's words ("pale circular faces, simple stick limbs", "Bold Line Stickman technique"), which contradicted the selection; those clauses are left out, and the 3D world, which was never mentioned when designing places and props, is stated. Narration and dialogue are never touched, and a request with nothing to correct is sent as before. Switching style also updates the saved art direction. The AI confirmations for scripts, scenes and references name what will be followed.
- **Designed places are solid** (`place.mjs`): the drawing's shapes are sorted into furniture, things on the wall, wall patterns and lamps, and built with depth, legs at front and back, outlines and real shadows, on a floor of boards in its own colour. Lamps light the room at sunset and night. Before, the whole place was one flat picture on the back wall.
- **Camera:** medium, close and speaking shots frame the person at a steady size, and a pair, or someone alone at the side, is no longer cut off in portrait.
- **Hours:** skies with colours of their own, sun, moon and stars, lit windows, and a lamp in the ready-made room. People and props share one light, so papers stay readable at night.
- **Stage set:** people no longer sink behind its steps; it has boards, a painted moon and spotlights on the cast.
- **Speed** on the Intel HD 620 at 720x1280 with two people: village 33 ms and room 24 ms as before; the project's kitchen 29 ms by day (was 26) and 33 ms at night (was 28).
- **Limits:** how good a place looks depends on how it was drawn: shapes drawn across each other are told apart by simple rules and can still end up as one thing. Movement in a place (swaying curtains, flicker) stays still. People stay flat, as chosen.
- **Results:** 555 tests and eight browser suites pass.
- **Not checked:** a real AI request with the new wording; the phone; motion was judged from still frames.

## Storybook Cartoon characters (branch feature/storybook-characters, NOT merged, NOT pushed)

- **Why:** the user liked the places and props but not the characters, was shown three drawn directions with their own cast, and chose B, the storybook cartoon.
- **What:** a seventh artwork style, "Storybook Cartoon". People have full arms and legs, sleeves, trousers, skirts and dresses, shoes, nine hairstyles, skin tones, glasses, beards, age and build, and faces with their own version of every feeling. The six stickman styles are unchanged, including the thin-limb rule.
- **From the story's words** (`storyLook` in `hints.mjs`): no AI request is needed. What is not described comes from the place in the cast. A picked ready-made hairstyle or the colours of an AI design still apply.
- **Same skeleton:** a style can now bring its own proportions (`pose.body`), so walking, sitting, hugging, giving, writing, talking hands, 2D framing and the 3D worlds all work with it. Animals keep their own figure.
- **Switching a finished project:** Scene Production has "Artwork style" and "3D world" selectors. Changing them keeps the approved script, shot plans and recordings; shots need approving again. Before, a change needed an unlock and made every scene count as unplanned.
- **Speed:** 2D frames now reuse shapes and colours as the 3D worlds did. On the Intel HD 620 at 720x1280, one person went from 82 to 22 ms (Bold Line) and from 103 to 34 ms (Storybook); five people from 245 to 42 and from 327 to 78 ms. Shapes at the same depth keep their order, which sharing colours had silently changed in 3D cut-outs.
- **Also:** sister, brother, niece, nephew and ate now count when the app works out a character's gender, which also picks default voices in new projects.
- **Baselines** were refreshed on purpose: every difference from the old ones is at edges, from the earlier idle movement, or the skin-coloured hands.
- **Limits:** descriptions are read by word lists in English with a few Filipino words; a description in Filipino only will mostly fall back to defaults. Five storybook people in 2D still draw at about 13 frames a second on this computer. Medium shots in 3D frame the smaller head slightly looser.
- **Results:** 598 tests pass, 2 skipped; nine browser suites pass at phone or desktop width; the real export matches the preview within 0.17% in 2D and 3D. Four tests that counted six styles now count seven.
- **Not checked:** the phone; motion was judged from still frames.

## Livelier videos: acting, camera, voices, captions, sound and planning (branch feature/livelier-videos, NOT merged, NOT pushed)

- **Why:** an assessment of the live project found 41 of 41 shots with a static camera and a hard cut, people who only moved their mouths, a first-person story read by another character's voice, no sound but speech, and one-word captions that vanished over pale faces.
- **Acting and camera** (`acting.mjs`, `camera.mjs`): speakers gesture, listeners turn, nod and answer strong feelings, standing people are never quite still. A medium conversation cuts to whoever speaks, a line of 5s or more shows the listener for a moment, and a still camera leans in slowly on 4s or more. Added while drawing, in 2D and 3D: planned actions and framing always win, saved shots and approvals are untouched. Per-shot switch "Automatic acting and camera" (`auto: false` is saved only when off).
- **Hands** (`hands.mjs`): new actions pickup, putdown, open and write on a prop of the shot, in the planner, the validator and the editor ("Which thing"). The camera brings the thing into the picture.
- **Voices:** each online voice also has a lower and a higher form (same voice, shifted pitch, labelled so). New projects give every character their own and tell an "I" story in the storyteller's voice. Existing projects keep their voices; the narrator card offers the change. Edge now returns real word times (checked against the live service with one short greeting); recordings made before keep the estimate until recorded again.
- **Captions:** text with no box always has a dark edge unless the outline was turned off, a new "A few words" mode, and while a card is up captions sit at the bottom in space every card now leaves free (my earlier insert layout assumed they were always there).
- **Sound:** eight sounds made by the app from noise and tones (footstep, door, paper, phone, room, outdoors, rain, engine), added with one tap and timed to the picture; steady ones loop. The card says when there is no background music.
- **Planning:** the request now asks for varied shot sizes and camera, listener reactions, hand actions, close-ups of key papers and a steady time of day. A Suggestions card names time running backwards, shots where little happens and important papers never shown close, with one-tap fixes for the first and last.
- **Tests changed on purpose:** the two talking 2D baselines; two 3D tests that compare frames now lock the camera; the voice counts and caption mode list.
- **Results:** the wide run passed 821 with 6 failures, all six the same on main (five model-installation tests, one voice-quality test). With the export browser set, five clip-export tests also fail, the same five as on main. 99 voice tests cannot run on Windows because their stand-in engine is a shell script, so the new voice defaults and suggestions have their own server test.
- **Not checked:** nobody has listened to the built-in sounds or the shifted voices (measured only: levels, no clipping, loops, and 211, 235 and 267 Hz for one voice); a new AI scene plan; the phone; real recordings of this project in the pictures I looked at (I used timed stand-ins for the mouth).

## Better artwork and references (branch feature/better-artwork, NOT merged, NOT pushed)

- **Why:** a review of main against the live project found its cast had no designs, so stock figures were picked by cast order (the sister got short hair, the brother long hair), plus drawing defects.
- **Characters:** without a design, the stock figure now follows the described hair, hair colour and trousers; the cast order only fills gaps. References and the shot approval dialog name who has no design. A face circle a shade off the skin no longer covers the hair, hands take the skin colour, and a designed person in Soft Illustrated gets the soft head, hands and lines (thin stick limbs stay in every style, the rule from 1c4ce8a).
- **Requests:** a change request sends the current design; one character is designed knowing the others' looks, one place knowing the wall and floor colours of the others. Dropped shapes are reported.
- **Checks:** each reference shows what looks wrong (one-legged or too-high table, frame not filled, wrong size, floating, covered eyes, missing hair, shape limit) with Fix with AI. Advice only, by simple geometry: it does not catch everything.
- **Drawing:** a `text` shape draws real letters, never mirrored. Fine print gets no heavy outline, and tiles, shots and card inserts draw a design the same way. A card insert fits the whole design, and its design needs approval. Props no longer sink behind a detailed place, and small things rest on a designed place's own table (2D) when there is a free spot.
- **3D:** a designed place is the back wall and floor colour of the set (Neon keeps its street and says so). Rugs no longer cover legs, small things stand on a table, a redesigned prop gets a new picture, and shadows follow the outline instead of the whole picture frame.
- **Limits:** a designed place in 3D is a flat wall: nothing in it can be walked around, its own movement (flicker, sway) is still, parts drawn below the floor line are cut off, and Woodcut adds no grain to it. Existing designs keep their hand-drawn numbers until redesigned.
- **Effect on approvals:** shots showing an undesigned character with a described look need approving again, because their picture changed.
- **Not checked:** a real AI design run (no provider request was made), the phone, and speed with designed places in 3D.

## Inserts: overlay and full-frame version (branch feature/inserts, NOT merged, NOT pushed)

- **Scope:** a drawn paper, phone, sign or card shown for a few seconds over a shot, with an explicit `presentation` of `overlay` (about 70% of the frame, scene dimmed, caption area kept clear) or `fullFrame`. It is drawn after the whole picture, so it is the same in all six 2D styles, all eight 3D worlds, the preview and the native export. **Not in this version:** an insert placed inside the 3D scene (a sign beside a character, a phone in a hand, a book on a table): `inScene` is refused by name as not supported yet. Animated screens and sound are also not included.
- **Presets:** document (title, up to 6 rows, note, stamp), phone with three layouts (message, social post, comments), sign (1 to 4 lines; plain, banner or celebration) and card (title, rows, optionally one of the project's own designed models). A `custom` card of up to 60 drawn pieces exists in the data and validator but has no editor and the planner cannot ask for it; its editor is deferred.
- **Planning:** every insert needs a `purpose` and may name its story `beat`; the plan request says to add one only when the beat needs it read, not because a document is mentioned, and that a phone insert is full frame. A person's edit is flagged `edited` on save. When the scene is planned again, edited inserts are kept and the new plan's inserts are offered beside them (`insertReview`); if an edited insert no longer fits the new shot it is not applied and the reason is shown.
- **Checks at save and in the editor:** text must fit its space (estimated, conservatively), contrast at least 4.5, a stamp may not cover text, enough time on screen (about 1.2s plus 0.3s per word), and the smallest text at phone width (390px) at least 7px (warns under 10px), in both a wide and a portrait frame. A phone shown over a wide scene is refused as too small; it must be full frame.
- **Verified by running:** 24 new unit and server tests (validation, readability, planner wording, edit protection through the real shot-editor save route), frame tests in 2D and 3D (the insert shows only inside its time window and full frame shows a larger paper), the real native MP4 export in 2D and Sculpted Line 3D (frames differ from the preview by 0.04 to 0.59%, limit 4%), a browser test of the Inserts panel at 390px (add, live checks, save, remove, no sideways scroll), `tsc` and the build clean, and the 3D, 2D baseline and compile tests still pass. Portrait and wide sample sheets were looked at.
- **Not checked, said plainly:** the phone itself; narration and captions with an insert on screen (the overlay avoids the caption area by position only); a real AI plan with inserts (needs a provider run I did not start); the text-fit check is an estimate and long words or unusual characters may still wrap differently; deleting all inserts by hand is not protected from a new plan; the design-model picture inside a card was drawn only in code paths, not looked at; the running dev server was not restarted.

## 3D stickman Tasks 7 to 12 and acceptance (branch feature/3d-stickman, autonomous run, NOT merged, NOT pushed)

- Task 7: Creative Studio has "3D + 2D Character": a "3D world" selector (Off by default, then the eight looks) beside the unchanged Artwork style selector. `world3d` is saved by look name in the project settings (absent or null = Off, an id or unknown name refused), carried by `compileShots` into each shot and its previous shot, drawn identically by preview and the native export. A 3D plan request asks for depth, targetDepth and view3d; a 2D one does not. Task 8: the shot editor shows per-character depth, walk end depth, camera angle/height/distance/field of view, the validator's refusal naming the shot, and the world's warnings, only with a world on; saved through the same `/stick-stage` call. Tasks 10 and 11: all eight looks exist as data over one renderer (`looks.mjs`, `look-apply.mjs`): Sculpted Line, Soft Studio, Graphic Novel, Minimal Monochrome, Neon Silhouette (own street set), Paper Model (scenery cut into layers), Woodcut (seeded grain tile, two-colour grade) and Low Poly Storybook (6-segment flat-shaded scenery, posterised cut-out).
- Acceptance by numbers (desktop, headless Chrome): every look exports to MP4 through the real native HyperFrames export and the exported frames match the preview within 0.01 to 0.93% of pixels (limit 4%). A planned walking, talking, toward-the-camera shot (through Wander's own planning and compile path with an offline fixture planner) and its correction through the shot editor's save both export within 0.24%. Speed on the Intel HD 620 after the sets were slimmed (485 draw calls, 150k triangles): world alone 72 fps, 5 characters with the accepted 15-per-second pose redraw 45 fps, 12 characters 22 fps (desktop numbers only).
- Tests: `tests/stick3d-*.test.mjs` (stage, cutout, sets, camera, dispatch, pipeline, looks, looks-export, gate, export), `tests/browser-stage3d-editor.mjs`, `tests/browser-world3d-selectors.mjs`, and the Task 0 baselines all pass; `tsc` clean. The broader suites (stick, creative, sequence, export, rendering style) pass except five. Two of them (the portable effect-transfer test and the planned-motion repair test) fail the same way on main, which I checked. The other three (Whisper and Zonos checkpoint repair, and a portable approval import) look unrelated to this work but I did not check them on main.
- **Not checked, said plainly:** the phone (never measured or viewed on the phone; Task 9 step 2b is open); narration and captions on the acceptance shot (no voice was generated); the real "The Missing Remittance" project was not planned in 3D (that needs a paid or logged-in provider run, which I did not start); the live dev server was not restarted and still runs the old code; whether the eyes like each look (see the contact sheets: Paper Model's depth is subtle and its ground is a plain plane, Neon Silhouette has no weather, Woodcut grain is coarse at phone size). Weather other than fog and particles (water, flicker) is not drawn in 3D and is reported in the editor warnings. Props have a 3D model only for carts; everything else is a flat cut-out, reported per shot.

## 3D stickman Tasks 2 to 6 (branch feature/3d-stickman, autonomous run authorised by the user)

- Task 2: optional `depth`, `targetDepth`, `view3d` on the stage (nullable in the planner schema, validated, refused by name; a walk through the camera is refused), pure `layout3d` with warnings and a coverage table. Task 3: `world.mjs` turns a stage into cut-outs: each character in the project's character style, depth-aware, crowd as one wide picture, props and vehicles as flat pictures centred on their holder, pose redraw 15 per second as accepted at the gate. Task 4: `kit.mjs`, five sets (village, room, forest, school, stage), time-of-day light, 3D cart model, flat fallback reported. Task 5: `camera.mjs` (static, track, pan, zoom; wide, medium, close, shoulder; angle limit 25 degrees; never inside a character or outside the set) and deterministic weather. Task 6: `drawStage` picks the renderer from `stick.world3d` through `worldOf` (absent, null or unknown name = the old 2D path; an id is refused); the temporary gate scene is deleted.
- Tests: 48 pass across the stick3d files and the Task 0 baselines (the six 2D styles unchanged); `tsc` clean; the MP4 export still matches the preview within 0.25% of pixels. Not done yet in this entry: Creative Studio selectors and saving (Task 7), editor controls (Task 8), phone check, acceptance by eye.

## 3D stickman Task 1: the speed gate, flat characters in a 3D world (branch feature/3d-stickman)

- Built: `buildStage(...,figures=true)` returns each character alone at x=0 (a lazy `nodes()` plus a pose `key`); `app/shared/stick3d/` has `render.ts` (`renderWorld3d`: perspective camera, toon-lit set, soft shadows, each figure drawn on the GPU into its own render target and stood up as a camera-facing cut-out that casts a shadow from its own alpha), `cache.mjs` (one owner of figure pictures, cap 64, `releaseCaches`), `gate-scene.mjs` (TEMPORARY: the sample village and cart, and the `__gate3d` world name, reached through `drawStage` via the new optional `StickData.world3d`). Figure scenes now share materials and shapes (`reuse` path in `app/shared/stick/render.ts`), which cut a figure from about 46 ms to 4 ms; the flat renderer path is unchanged.
- Tests (all pass): `tests/stick3d-gate.test.mjs` (8: identical twice; near is larger and lower with feet on the ground; shadow follows the figure; unchanged pose reuses its picture; context lost then restored gives the same frame and fails loudly while lost; `releaseCaches` empties the cache; no colour fringe on the cut-out edge in three styles; the cut-out follows the chosen character style while the world is identical), `tests/stick3d-export.test.mjs` (the same shot exported through the real native HyperFrames path: exported frames 0, 30 and 59 differ from the preview frame by 0.22 to 0.28% of pixels). Mutation checks: removing the picture reuse or the shadow makes the matching tests fail. Also green: the Task 0 baselines (the six 2D styles unchanged), `tsc`, and 176 other stick tests.
- Speed, measured with `tests/stick3d-measure.mjs` in headless Chrome on this desktop's Intel HD Graphics 620 (a weak integrated GPU), 480x270, mean frame time: world alone 20 ms (50 fps; 739 draw calls, the sample set is not optimised); 1 character 18 ms (57 fps); 3 characters 29 ms (35 fps); **5 characters 41 ms, 24 fps (below the plan's 30 fps line)**; 12 characters 99 ms (10 fps). Portrait 270x480: 5 characters 38 ms (26 fps). Lever tried: redraw each figure's pose 15 times a second, staggered across frames (positions still move every frame): 5 characters 25 ms mean, 34 ms p95 (about 40 fps, about 30 fps at the worst frame). Redrawing 10 times a second gives similar numbers. Resource growth over 600 frames with 5 walking characters: 67 textures and 325 geometries every 100 frames, flat (the cache cap works).
- **Gate result:** isolating a figure, export parity, context recovery, cache and no-fringe all pass. The speed line is missed with every figure redrawn every frame (5 characters 24 fps) and met only with the 15-per-second stagger, which looks like animation on twos and has not been judged by eye (Task 9). A crowd must come from cached figures, not one picture per person. The software renderer used by the default tests is not a GPU (1 to 3 fps) so its numbers are not reported as speed. **Not checked: the phone** (Task 9 step 2b), a stronger or weaker GPU, and the real sets (Task 4 should cut the draw calls). Stopped at the Task 1 boundary for review.

## 3D plan v3.1: character style and 3D world are separate settings (branch feature/3d-stickman)

- Documentation only. Creative Studio gets two selectors: "Character artwork" (the six 2D styles, default Bold Line) and "3D world" (Off by default, or one of eight looks, section label "3D + 2D Character"). The cut-out always uses the chosen character style; looks no longer carry a figure style. New project setting `world3d` (absent = Off), so old projects need no migration; `rendering-styles.ts` is not changed. World thumbnails preview the selected combination (rendered live, cached). Plan and spec updated. Not checked: where the project record stores the style (Task 7 finds it) and live-thumbnail cost on a phone. No 3D code exists.

## 3D stickman plan v3: flat characters in a 3D world (branch feature/3d-stickman)

- Documentation only. After reviewing samples you kept the 3D environment and 3D cart, rejected the fully 3D character, and chose a flat character in a 3D world. The plan (`docs/superpowers/plans/2026-12-23-stylized-3d-stickman.md`) and spec are rewritten around that: characters are the existing flat stickmen drawn on their own canvas and stood up as shadow-casting cut-outs in a 3D world. Removed: the 3D rig, 3D person meshes, the version 2 stage format, `activeStage`/`ensureStage3d`, the second table and the separate 3D editor. Added: optional `depth`/`targetDepth`/`view3d` stage fields (nullable in the planner schema, ignored by 2D styles), a pure `layout3d`, depth and camera controls inside the existing editor, a limited camera angle.
- Task 1 is now a speed gate (a fresh texture per moving character per frame, measured for 1, 3, 5 characters and a crowd on desktop, with fallbacks named). Throwaway sample code saved in `docs/superpowers/samples/3d-look/` as a visual reference only.
- Not checked: whether the 2D builder can draw one figure alone (expected yes, proven in Task 1), real speed, and the phone. No 3D code exists. Waiting for approval to start Task 1.

## 3D stickman: spec and Task 0 baseline (branch feature/3d-stickman)

- Spec: `docs/superpowers/specs/2026-12-23-3d-stickman-design.md`. Plan: `docs/superpowers/plans/2026-12-23-stylized-3d-stickman.md`.
- Task 0 done: `tests/stick-2d-baseline.test.mjs` draws 14 frames through the real `drawSequence` in headless Chrome (software WebGL) and compares them with stored images in `tests/baselines/stick-2d/` (the six styles, four more environments, two people talking, a crowd, a saved-design character, a portrait frame). A pixel counts as different past a 24-step channel change; up to 0.5% may differ. Refresh only on purpose with `UPDATE_BASELINES=1`. Helper: `tests/helpers/stick-frames.mjs`.
- Checked: green on a second run; red when a baseline is swapped for another picture (94% of pixels differ) and when its size differs. Not checked: the baselines on a different computer (software WebGL could differ a little; the tolerance is a guess), and no 3D code exists yet. Stopped at the Task 0 boundary for review.

## Plan: 3D Stickman styles, v2 full 3D scene (branch docs/stylized-3d-stickman-plan)

- Documentation only: `docs/superpowers/plans/2026-12-23-stylized-3d-stickman.md`. v1 (lit figures in flat scenery) was replaced after an outside review, which I checked against the code: the stage data is one-dimensional, so flat scenery cannot give depth, and a saved-design character bypasses the style variant in `buildStage`. v2 is a separate 3D engine with eight looks, 2D and 3D kept apart in the Creative Studio, data and code, a 2D baseline first, and a stop after the first Sculpted Line 3D video.
- A second review (integrated export gate, version 2 validation and saving, a 3D shot editor, conversion as an approximation, cache ownership and context recovery) was verified against the code and added. A third review (shots keep both `stage2d` and `stage3d`, an active-stage resolver, warnings instead of refusals, one canonical style value) was verified and added. A fourth review (name not id, pure `activeStage` plus explicit `ensureStage3d`, legacy `stage` read as 2D, full field-by-field v2 coverage, desktop numbers not reported as phone) was verified and added. A fifth review (no direct reads of `shot.stage`; one active-stage projection, reusing the existing hand-edit table and `stagedByHand`) was verified and added, with every reader listed. Nothing is built. Waiting for approval.

## Preview audio stutter: clips load ahead and are not re-seeked while loading (branch feature/regenerate-buttons)

- Cause (from the code, not heard on the phone): each recording was created and fetched at the moment it should start, so it began late and the 0.18 s drift check then seeked it while it was still loading, which restarts the load and is heard as stutter.
- Fix in `sequence-player.tsx`: the recordings of the next 8 s are created and loaded ahead; a clip is re-synced only when it has data to play (readyState 3) and has drifted more than 0.4 s.
- Checked: `tsc`, and the real project playing in headless Chrome (no errors, the next clip is loaded ahead). Not checked: that the stutter is gone on the phone over Tailscale. If it remains, the next suspect is the size of the WAV files over mobile data.

## Regenerate buttons in the Voice Generator (branch feature/regenerate-buttons)

- New Regenerate narration, Regenerate dialogs and Regenerate all buttons, for the scope chosen above them (all, scene, shot or line). They ask first, speak each recorded line again with its assigned voice, and offer new takes for review; the recording that plays now is unchanged until you approve. Lines already waiting for review are skipped. The server's /audio now accepts `regenerate:true` for system and Edge voices (it already did for cloned ones).
- Checked: `tests/audio-takes-server.test.mjs` (new test red without the server change, green with it) and `tsc`. Not checked: the buttons on the real page or a real regenerate of the 47 Edge lines.

## A compact top for the Voice Generator (branch feature/compact-voice-header)

- The narrator card repeated the Engine and Voice selects that the Narrator voice card below already has, so it now holds only pace and pause (side by side) with Hear a sample, Save and Discard. Shorter header, switch and note text, smaller paddings. The top of the Voice Generator above the voice cards went from about 1,200 px to 457 px at phone width.
- Checked: `tsc` and the real Missing Remittance page at 390 px (no overflow). Not checked: saving the narrator's pace from the card, or Hear a sample after the change.

## The narrator is a card with the characters (branch feature/narrator-voice-card)

- The character voice cards had no Narrator, so its voice was only in the Default narrator voice card above. The narrator now comes first in the cards ("Narrator and character voices") with the same Engine and Voice selects, saved through the same call as the narrator card, which still holds pace and pauses.
- Checked: `tsc`, and the real Missing Remittance page at 390 px, which lists Narrator, Mara, Nico and Aunt Lita. Not checked: changing the narrator from the card and generating with it.

## Review lists folded by scene and shot; the duplicate list removed (branch feature/review-lists-toggles)

- The Voice Generator no longer has its own "New takes waiting for review" list; the review list under it was the same lines twice.
- "N lines waiting for review" is now a toggle, closed by default, holding the Approve all buttons and then a toggle per scene and, inside each, a toggle per shot (all closed, each with a count). The lines, takes and Approve/Reject buttons are unchanged and sit inside the shot toggles.
- Checked: `tsc` and the real Missing Remittance page at 390 px (no duplicate list, 10 scenes and 41 shots folded, nothing overflows, opening a scene and a shot shows its line with Approve and Reject). Not checked: approving or rejecting from inside a toggle. The old browser test `tests/browser-voice-clone-video.mjs` was already out of date (it looks for a Scene Editor tab that no longer exists) and hung when I tried it, so it was not run or changed.

## A hung state request no longer freezes the page's job list (branch fix/state-load-timeout)

- On the phone, "Generate 47 missing voice takes" showed the progress bar but the header said Jobs 0. The server did run the job ("Prepare sequence audio", 47 of 47 lines, 83 s, completed) and lists it, so the page's own state was stale. The page reloads its state one request at a time; a request that hangs for good (a phone switching from Wi-Fi to LTE) kept every later reload waiting. A state request now gives up after 20 s and tries again.
- Checked: a new browser test that hangs the first state request (red without the change, green with it). Not confirmed: that a hung request was the cause on your phone; it fits the Wi-Fi to LTE change in your screenshots but I could not reproduce your exact run.

## Character voices as cards (branch feature/character-voice-cards)

- The Voice Generator's per-character voice section is now a set of cards: a coloured initial, the name, small Female/Male and Online chips from the chosen voice, and Engine and Voice selects with short captions (side by side from 520 px wide, stacked on a phone). The selects keep their full accessible names ("Mara engine", "Mara voice"), and saving is unchanged.
- Checked: `tsc`, the Scene Production browser test, and a phone-width (390 px) and desktop screenshot of the card markup with the built CSS (no overflow). Not checked: the cards in the real page with real characters, tapping a select on a phone.

## Filipino lines on an Edge voice could not be generated (branch fix/edge-voice-generate)

- Each such line showed "Engine unavailable" and Generate was blocked: for a non-English project a voice that is not a clone was given the local language engine, which this computer does not have, and the Voice Generator treats a missing engine as blocked. An Edge voice now reports its own engine ("Edge online voice") in any language.
- Checked: a new Filipino-project test (engine was null, now "Edge online voice"; red then green) and the Edge, narrator, audio-takes and audio-plan suites. Not checked: actually generating the lines on the phone (that sends their text to Microsoft) or how they sound.

## Edge online voices in Scene Production > Audio (branch feature/edge-tts-voices)

- Added the four Edge voices (Blessica and Angelo for Filipino, Rosa and James for English) as an "Edge (online)" engine in the Audio tab picker. They are the default for a project with no recordings yet, chosen by the speaker's gender: the narrator by the story's narrator, characters by gendered words in their description and appearance (else the first voice of the language). A project that already has recordings keeps its local voice. A switch in the Voice Generator turns online voices off.
- Live check: the one approved sentence ("Apat na araw lang ako sa bahay.") was spoken by Blessica through `msedge-tts` in about 0.5 s (2.7 s of audio). My own first connection attempt was refused (403), so the transport is the `msedge-tts` package (MIT, pinned).
- Checked: new tests (voice list, language fit, gender default, escaping, failure message, off switch, API and restart, default remembered per project), the narrator, audio-plan, audio-takes and audio-production suites, `tsc`, and the Scene Production browser test. Not checked: a full run of the Missing Remittance lines, how Edge sounds next to your cloned voice, a character whose story text has no gendered words (it gets the first voice of the language), and a child narrator (gets an adult voice).

## VoiceStudio running VoxCPM2 is no longer refused for reporting no model (branch fix/voicestudio-subprocess-model)

- Making a voice while VoiceStudio ran VoxCPM2 failed with "VoiceStudio is not using the exact selected model openbmb/VoxCPM2". VoiceStudio runs VoxCPM2 in its own process and reports no active model until it has spoken, and the check wanted the model name. It now accepts that only when the pinned model is the one installed model the active engine can use; if two installed models could be the one in use it still refuses and tells you to select it in VoiceStudio. A reported model name is checked exactly as before.
- Checked: a new test (accepted with one model, refused with two; red then green), the existing "someone else's model is rejected" test, and 30 VoiceStudio and voice-router tests. Not checked: actually creating the voice and speaking a line with VoxCPM2 through VoiceStudio (needs the restart and your recording), and the quality of the Tagalog result.

## The VoiceStudio engine name shows what VoiceStudio is using (branch feature/voicestudio-active-label)

- Voice Cloning's Engine list always said "VoiceStudio (OmniVoice)", whatever VoiceStudio was running. It now reads VoiceStudio's active engine live, so it shows for example "VoiceStudio (VoxCPM2)", and "VoiceStudio (not reachable)" (not selectable, with "VoiceStudio must be open") when VoiceStudio cannot be reached. The list refreshes when the page opens, so reload it after changing the engine in VoiceStudio.
- Checked: a new test (OmniVoice, VoxCPM2 and unreachable) red then green, plus the VoiceStudio intake tests (29). Not checked: the page on a phone, or creating a voice while VoiceStudio runs VoxCPM2. Creating a voice still needs VoiceStudio to report its active model; at last check VoiceStudio reported none for VoxCPM2, so WanderHub may refuse until it does.

## Engine first, then voice, in the Audio tab (branch feature/engine-selector)

- The narrator, the "Voice for this scene/shot/line" choice and each character's voice now have two choices: the Engine (VoxCPM2, VoiceStudio, System voices) and then the Voice list of that engine. Cloned voices come from approved voice profiles and list under the engine their approved version was made with, so VoxCPM2 shows the profiles with a VoxCPM2 version and VoiceStudio the ones with a VoiceStudio version. An engine with no approved voice shows "no voices yet" and says to make and approve a profile with it in Audio Production. Changing the engine keeps the same voice profile when it has a version on that engine.
- The server now sends each cloned voice's profile id (used to keep the same profile across engines).
- Checked: tsc, the voice-profile tests (profile id sent), and a rendered check of the picker markup. Not checked: in the real page (the browser test project has no spoken lines, so the Audio card is not drawn there), changing engines by hand, and saving a voice from it.

## Tagalog voice profiles show in a Filipino video's voice list (branch fix/voice-profile-options)

- The Audio tab's voice lists (Generate for, and the per-character voice selects) offered approved cloned profiles in English only, so a Filipino video such as The Missing Remittance never saw "Rolando" (a Tagalog profile) and only showed its fallback voice. A Filipino video now also gets approved Tagalog profiles (English ones still show, marked experimental); an English video is unchanged.
- Choosing such a profile was already allowed by the narration check. Checked: a new test (offered() by language: English only, then English plus Tagalog) red then green; the voice-clone and sequence tests that can run on Windows pass (22 voice-clone tests are skipped on Windows because the stand-in voice engine is a shell script). Not checked: the list on the phone, or generating a line with the Tagalog profile.

## Caption position slider and a nicer Captions tab (branch feature/caption-position-slider)

- Caption position is now a slider from Bottom to Top (0 to 1) instead of a two-way choice. The old values "bottom" and "top" still work and mean the two ends, so saved styles, exports and old shots look exactly as before; the export dialog keeps its Bottom/Top choice. The server accepts a number from 0 to 1 and refuses anything else.
- The style settings are now three soft cards (Where, Look, Words) with small headings: Show captions is a switch, Size is an S/M/L pill group, the word modes are pills, and each shot's captions fold away behind a count badge.
- Checked: new tests (layout at 0, 0.5, 1 and the old words; the server accepts 0.4 and refuses 1.5), tsc, the Scene Production browser test, and the phone-width screenshot. Not checked: dragging the slider and seeing the caption move in the preview by hand, the cards with real caption rows on a phone, and the other themes (light mode).

## Captions tab: no more sideways overflow, shots fold away, filter removed (branch fix/captions-layout-toggles)

- On a phone the caption style block was wider than the screen (the folded section sized itself to its widest control), so the right side and the caption cards were cut off. The block now stays inside the screen.
- The "Show for" picker is gone: the caption list follows the scene and shot chosen above (a shot, a scene, or every scene). Each shot is a fold-away toggle with its caption count; they start closed when every scene is shown and open when one shot or scene is chosen.
- Checked: tsc and the Scene Production browser test, which now also fails if anything in the Captions tab runs past the right edge at 390 px wide (it failed before the fix). Looked at the phone-width screenshot. Not checked: the cards with real caption rows on a phone (the test project has no spoken lines), and the shot toggles in a browser.

## Caption style shows with "All scenes" (branch fix/captions-style-all-scenes)

- With All scenes chosen and no shot picked, the Captions tab only said "Choose a scene or a shot to change its caption style" and had no settings. It now shows the style settings and edits them as the Project default (it goes through the first shot, and "Apply to" can still narrow it).
- Checked: tsc and the Scene Production browser test (one-shot fixture, so the All-scenes case itself was not clicked). Not checked: the All-scenes view on a phone.

## Captions tab has the preview and a compact layout (branch feature/captions-tab-preview)

- The Captions tab now shows the same preview player as Motion & Animation (This shot / Whole scene), with the captions drawn on it in the style you are editing, so changing preset, size, position or word mode shows at once, before saving. "Go to" on a caption row jumps the player there. Estimated captions (no recording yet) show too.
- Controls are compact: Apply to, Size and Position in one row, Show captions beneath, the three word modes in one line, preset thumbnails in one strip, one short "affects" line, and the text-and-timing list with its "Show for" picker in a header row; caption rows sit in light cards.
- Checked: tsc, the Scene Production browser test (now opens the Captions tab and sees the player; looked at the screenshot on desktop). Not checked: phone width, caption words actually drawn over a real recording, word and karaoke modes in the preview. browser-captions-editor.mjs fails with or without this change (old layout).

## Download the motion preview as MP4 (branch feature/preview-mp4)

- The Motion & Animation preview player has a Download MP4 button. It plays the preview from the start while the browser records the picture, then saves `preview.mp4` (a WebM file in a browser that cannot make MP4). It covers whatever the player shows: this shot, the whole scene or all scenes. Pausing before the end cancels the download.
- It is a recording, so it takes as long as the video, the picture is the player's own size (360 by 640 for 9:16), and there is no sound. Higher quality or sound would need a server-side render.
- Checked: the Scene Production browser test downloads `preview.mp4` with content in Chrome. Not checked: the file playing in a video player, iPhone Safari, and a long scene.

## Paper props are drawn hand-sized (branch fix/paper-props-size)

- In "Abiso sa Estante" the remittance receipt and enrollment notice were designed 2.3 by 3.2 units, bigger than the character's torso, and shown at scale 1, so they covered the picture. The drawing step already shrinks small things to hand size by name (eggs, cups, plates...); it now also does that for receipts, notices, slips, statements, schedules, bills, forms, envelopes, documents, paper and ledgers (about 0.85 wide at most, a ledger 1.05). It happens while drawing, so saved shots, approvals and the plan are untouched.
- Checked: a new test (a receipt, a notice and a ledger designed as big as a person end up at most 1.1 by 1.6; red before, green after) and all 136 stick tests. Not checked: the real shot on a phone (the plan is not approved, so Scene Production is closed to it). The designer prompt still lets the AI draw props at any size; only this drawing-time cap protects against it.

## A wide prop no longer overflows a portrait shot (branch fix/prop-framing)

- A shot aimed at a prop (a receipt, a ledger) zoomed in by height only, so in a portrait video the prop was wider than the picture and hid the character. The camera now also zooms out until the whole prop fits the width, with some margin. It applies to every shot size aimed at a prop, in any format.
- Checked: a new test (a wide prop in 360x640 and 768x432 frames; red before, green after) and all 135 stick tests. Not checked: the real shot "Receipt at the shelf" on a phone (its project could not be opened here). This branch also carries the smaller-thumbnail commit from fix/reference-tile-stretch.

## Reference thumbnails no longer stretched (branch fix/reference-tile-stretch)

- The small reference thumbnails were forced to a 4:3 box, so the new portrait pictures were squeezed wide. They now keep the picture's own shape (up to 200 px tall).
- Checked: type check, the Scene Production browser test, and a phone-size look (112 by 200, exactly 9:16). Not checked: two-column layout on a real phone, and the Library cards.

## Reference pictures follow the video's shape (branch fix/reference-preview-ratio)

- The drawn reference pictures (characters, places, props) were always 4:3, so a 9:16 video showed a wide picture and the enlarged popup left empty space. They now take the project's shape (portrait for 9:16, square for 1:1, wide for 16:9), and the enlarged picture is sized to fit the popup and the screen height.
- Checked: type check, the Scene Production browser test, and the enlarged picture at phone size (portrait, fills the popup). Not checked: 1:1 and 16:9 projects on screen, and the small Library cards (they still use 4:3 because they have no project).

## One layout for the bottom action bar (branch feature/unified-step-bar)

- The bar at the bottom of Creative Studio, Scene Production and Video Production now has the same layout on phone and computer: step icon and title, status, then the buttons, with the main action (Next, Approve) full width and last. On a computer it is compact (heading, status and buttons on one row) and stays stuck to the bottom of the screen; on a phone it is stacked and sits at the end of the page. The phone-only rules in studio.css became one set for every width, and the Scene/Video Production bar uses the same heading and actions blocks as the Creative Studio bar.
- Checked: type check, the Scene Production browser test, and screenshots of the Creative Studio bar at phone and computer width. Not checked: the Scene Production and Video Production bars on screen (the live project's script is approved, so Scene Production is closed to it); browser-simple-steps fails with or without this change.

## Scene Production tabs, approval popup, phone step bar, per-character voices (branch feature/scene-production-tabs)

- **Tabs are now References, Motion & Animation, Audio, Captions.** Captions moved out of Audio into its own tab, and Visual Effects moved from Audio into Motion & Animation. A tab remembered as the old "Audio & Effects" opens References.
- **Approval is a popup, not a tab.** It opens by itself the first time a shot is ready in a visit (preview, motion review, Approve shot); Close or Esc hides it, and a "Review and approve this shot" button brings it back.
- **Step bar on a phone:** back arrow on the left, status in the middle, forward arrow on the right, 44 px taps, one row.
- **Audio:** Character Dialogue sits above Voice profiles. Each character has its own voice choice (the engine comes with the voice, shown beside its name). Buttons are Generate narration, Generate dialogs and Generate missing takes (server accepts `kind` in the audio request).
- Checked: type check, 36 sequence server tests, the Scene Production browser test (updated for the popup and the new tabs). Not checked: how the phone step bar and the popup look on a real phone; the per-character selects and the two new buttons were not clicked in a browser; other browser tests that still name "Audio & Effects" use an older tab layout and were not run.

## Narration robustness, time estimate, panel buttons, saved line; cutaways tried on a real story (branch feature/narration-robust)

- **VoxCPM2 keeps going:** text is made plain (curly quotes, the ellipsis character, long dashes) before VoxCPM2 reads it, and a sentence that fails is skipped and reported by name while the others are kept; press Narrate this on the missing ones. The original tokenizer error was never reproduced, so this is a workaround, not a confirmed fix.
- **Time estimate:** the Narration screen says how long the missing sentences will take on this computer, from the middle of the last 20 sentences that engine spoke (defaults: VoxCPM2 370 s, VoiceStudio 330 s per sentence, plus about 110 s to load VoxCPM2).
- **Suggestions panel buttons:** besides Add cutaways it can switch the language to Filipino and open Visual Identity.
- **The waiting line is saved:** sentences queued with Narrate this are stored (table narration_queue) and start again after a restart. If another heavy job or a lock left by the restart is in the way, it retries every 5 seconds for up to 5 minutes. A stopped server's lock can take up to 60 seconds to go stale when the process id is still alive (only in tests; after a real restart it is replaced at once).
- **Add cutaways tried for real** on The Missing Remittance with Codex (4 cutaways): 14 scenes, still 217 s; new places Overseas room, Night bus stop, College courtyard, Neighborhood street; each 6 s, narrated, no dialogue; the existing scenes' words unchanged, trimmed to 18–20 s. The script's fixed facts stay empty until the script is written again. It now needs approving again, and speech timing was not rechecked.
- Checked: new tests for plain text, estimate, panel actions and the saved line pass with the 48 voice and story tests and the type check; the two voxcpm2 install tests fail with or without these changes. Not checked: a real VoxCPM2 run with the skip behaviour, the estimate and buttons on a phone.

## Suggestions popup after a script is generated (branch feature/story-suggestions-popup)

- When a script is generated or regenerated and saved, a small panel opens at the bottom of the screen with what the Story check found (same findings as the check above the script). If cutaways would help (one place, alike scenes, none yet, flat pacing) it has an **Add cutaways** button; Close dismisses it. It stays quiet when nothing is found, and it is not shown for edits you make yourself. It does not block the page.
- Checked: new test for the popup rule, 13 story and cutaway tests, type check and build pass; the creative browser test still fails only on its Windows file-lock cleanup, as before this change. Not checked: the panel itself on a phone or after a real generation (no fake-provider test for the trigger). The Motion & Animation browser tests fail with or without this change.

## Add cutaways to an existing script, and more story checks (branch fix/single-place-areas)

- New **Add cutaways** control on the script screen (before the script is approved): choose 1 to 6, confirm, and the AI adds that many 5 to 8 second narrated scenes in other places between the existing scenes (new stage `script-cutaways`). Existing scenes keep their words; the room comes from taking seconds off the longest scenes, so the total length is unchanged. Cutaways have no dialogue and no new speakers, and the script needs approving again.
- Story check now also flags: cutaways asked for but missing, cutaways over a third of the video, a cutaway with dialogue, flat scene lengths (rhythm), and looks (characters, places, props) not yet approved or locked.
- Checked: new tests for the insert logic (four) and the checks (two), 129 creative tests and the type check pass; the client builds. Not checked: the new stage with a real AI route end to end (only the compile logic and prompt are tested), and the screen on a phone. Trimming seconds can leave a long speech short of time; the existing timing step reports that.

## Cutaway scenes for any story (branch fix/single-place-areas)

- New **Cutaway scenes** preference in the Story group of the advanced production brief (a number, or words like a few or many; blank or none means no cutaways). The story step then adds about that many 5 to 8 second scenes in different places, each with its own environment, narrated, with no new speaking characters and no key plot beats. Their seconds count inside the total duration.
- Checked: new test (red, then green), 118 creative tests and the type check pass. Not checked: a real AI story with cutaways; they only appear when the script is written again with the preference set.

## Story check, fixed facts and language hint on the script screen (branch fix/single-place-areas)

- New plain-rules **Story check** above the script (no AI): scenes in a row with the same place and people, a one-environment story, props nobody mentions, cast who never appear, a Filipino-looking story written in English (suggests Filipino or Taglish), and missing fixed facts.
- The story step now returns **fixed facts** (the plan's continuity field): the genre it chose, names, ages, dates, money amounts and prop conditions. They are kept on a rewrite and passed to scene planning, which already read that field.
- Not built: automatic fitting of the length. The app already lengthens scenes so every shot has room for its speech and then asks for the script to be approved again; that approval is a safety rule, so I left it.
- Checked: 5 new tests, 122 creative tests and the type check pass. The browser creative test fails with a Windows file-lock error on its temp database, the same with and without this change. Not looked at on a phone; existing plans show the check but have no fixed facts until the script is written again.

## Creative plan asks for more detail and separate areas (branch fix/single-place-areas)

- Found while reading "The Missing Remittance": the whole story was one environment ("Family home"). The story-writing step now asks for concrete environment detail (layout, fixtures, light) and, when the whole story is in one place, for separate named areas with the same look. It also asks for concrete scene beats and every prop the story needs.
- The scene-planning step now asks for a specific emotion per scene, every shown or mentioned prop in the shot's objectIds, and continuity with the previous scene. (Props and emotion are empty until this step runs; that was expected, not a bug.)
- Checked: new prompt test and the 147 creative tests pass. Not checked: what a real AI plan looks like with the new wording; existing projects are unchanged until their script is written again.

## Narrate this waits in line; Approve and Reject work during a run (branch feature/narration-queue)

- Pressing **Narrate this** while something is being spoken no longer says "already being spoken": the sentence joins a line and starts when the current job ends. The narration shows "N sentences waiting in line".
- **Approve** and **Reject** stay clickable while another sentence is being spoken. If the last approval comes during a run, the joining of the whole narration happens when the run ends.
- Checked: new test (queued request is accepted, shown in the narration, runs after the first job) passes; voice-studio and routes tests pass; type check clean. The line is kept in memory, so a server restart empties it. Not looked at on a phone yet.

## Narration sentences shown as cards (branch feature/engine-up-front)
- Each sentence is now a card: number and status (Not spoken yet / Waiting for you / Approved), the sentence text, then a full-width button. Unspoken sentences show a purple **Narrate this**; spoken ones show **Narrate again**.
- Checked: type check clean; voice-studio browser tests pass. The two audio-narration/dialogue browser tests time out on "Waiting for approval" with or without this change (they fail before the button). Not looked at on a real phone yet.

## Same recording twice with VoxCPM2 gives a plain message (branch feature/engine-up-front, 2026-12-22)

- Cloning the same recording again with VoxCPM2 showed the library's "exact file is already in the library" message, which renaming the voice cannot fix (the check is on the sample's content). It now says a voice made from this recording already exists and to delete it in Voice Profiles first. Checked: new server test. Not deployed to the running server yet (a restart would drop the open sample).

## Engine choice up front in Voice Cloning and in Narration (branch feature/engine-up-front, 2026-12-22)

- Voice Cloning shows the Engine choice (VoiceStudio or VoxCPM2) before a file is chosen, from a new read-only list at /api/audio-production/voice-studio/engines; the form repeats which engine was chosen. Narration has an Engine choice that narrows the Voice list to voices made with that engine (the engine still belongs to the voice).
- Checked: browser test at 390 px (7 of 7), typecheck. Not checked on a phone.

## Narration shows the engine of each voice (branch fix/clone-transcript-length, 2026-12-22)

- The Voice list in Narration reads "Name, VoiceStudio, version 1" or "Name, VoxCPM2, version 1", so you see which engine will speak. The engine follows the voice; there is no separate switch. Checked: browser test at 390 px, typecheck.

## Voice Cloning can use VoxCPM2 (branch fix/clone-transcript-length, 2026-12-22)

- Voice Cloning has an Engine choice: VoiceStudio (OmniVoice, default) or VoxCPM2. VoxCPM2 is greyed out with the reason until it is installed and ready.
- VoxCPM2 speaks from a recording, so choosing it saves the cleaned sample (never the uploaded file) in the audio library under the voice name. Deleting the voice deletes that sample too, unless something else uses it (then a note says so). Voice Profiles shows the engine on each card and Narration speaks the voice with VoxCPM2.
- Checked: new server tests (create, not installed, unknown engine, library failure, delete, engine list), browser test at 390 px, typecheck. Not checked: speed and Tagalog quality of real VoxCPM2 speech on this PC. `tests/voxcpm2.test.mjs` has 2 failures that also happen without this change.

## Cancel works for narration spoken through VoiceStudio (branch fix/clone-transcript-length, 2026-12-22)

- The Cancel button on a narration being spoken did nothing for VoiceStudio voices: it called the local engine's cancel, and the VoiceStudio path had no way to stop. Cancel now stops the narration after the sentence in progress is abandoned, keeps the sentences already finished and lets Speak start again. VoiceStudio itself cannot stop a sentence it already began, so it may keep working on that one in the background until it ends.
- Checked: new server test (cancel keeps the finished sentence, the job ends as cancelled, a new run can start) and the narration test file; typecheck. Not checked: Cancel on the phone page.

## Voice Cloning refuses a transcript that does not fit the sample (branch fix/clone-transcript-length, 2026-12-22)

- Cause of a Tagalog narration that came out as 1 to 2 second mumbles: the voice "Pedro - Tagalog - Male" has an 18 second sample but a 101 word transcript (the whole script), so VoiceStudio worked out a speaking rate of about 5.6 words a second and spoke every sentence far too fast. Normal speech is two to four words a second.
- Voice Cloning now says how many words fit the sample (at most 5 per second), shows a warning, disables Create and the server refuses the same thing, before anything is made in VoiceStudio. Voices that already exist are not changed.
- Checked: new server tests, a 390 px browser test, related tests, typecheck.

## Long VoiceStudio sentences no longer fail with "fetch failed" (branch fix/voicestudio-long-wait, 2026-12-22)

- A Tagalog sentence that takes more than five minutes failed with "fetch failed": Node's built-in fetch stops waiting for a reply after 300 seconds whatever time limit is set (the job failed at 305 s). The default VoiceStudio connection now uses Node's HTTP client, which waits as long as the 20 minute limit or Cancel allows. Forms (recordings for the transcript) go through it too. Tests that pass their own fetch are unchanged.
- Checked: new tests against a local server (default connection without the built-in fetch, cancel, form upload), related VoiceStudio and voice tests, typecheck. A real run on this PC: your Tagalog narration (12 sentences) kept speaking past the point where it used to fail; 3 sentences were done after about 20 minutes (roughly 6 to 7 minutes each), and the full narration was still running when this was written.
- Not checked: a sentence longer than 20 minutes.

## Narration: VoiceStudio profile check and Tagalog default (branch fix/voicestudio-profile-match, 2026-12-22)

- Speaking in a voice failed with "The connected VoiceStudio service does not contain the same reference profile" when the transcript had line breaks or a dash: VoiceStudio keeps Windows line endings and can garble symbols, so the exact comparison always failed. The check now compares plain letters, digits and punctuation with spacing ignored; a different name, a different profile id or different words are still refused. Checked against the real "Pedro - Tagalog - Male" profile.
- Narration's Language now follows the chosen voice (a Tagalog voice starts a Tagalog narration), so Tagalog text is no longer read as English by default; it can still be changed.
- Checked: new connection test, new 390 px browser test, related voice, audio-production and VoiceStudio test files, typecheck. Not checked: listening to a real Tagalog narration.

## Tagalog voices can narrate (branch fix/tagalog-voice-narration, 2026-12-22)

- A voice cloned as Tagalog in Voice Cloning was listed in Narration but refused with "Only English has been checked so far, so only English voices can narrate." Narration now accepts English and Tagalog voices; Tagalog narration is still marked experimental. Voice testing and the English-only voice list for videos are unchanged.
- Checked: new test (a Tagalog voice speaks a Tagalog narration, asking VoiceStudio for Tagalog) and the related voice and audio-production test files. Not checked: listening to a real Tagalog narration.

## Narration in Audio Production (branch feature/audio-narration, 2026-12-22)

- Audio Production has a third tab, **Narration**: the existing Narration Studio. Write a script, choose a saved voice (the voices from Voice Profiles), speak it one sentence at a time, listen, approve, and the sentences are joined into one clip with a **Download WAV** link (and a script download). Tagalog stays experimental.
- A voice made in Voice Cloning keeps no recording, so narration used to stop with "This voice has no reference sample." Narration now speaks such voices through VoiceStudio without a reference file, and clips made that way have no source recording. The library's one-copy-per-original rule no longer applies to generated clips, so two sentences that sound the same are both kept (the old index was replaced by one that skips generated clips; nothing was deleted).
- VoiceStudio's speaking time limit went from 3 to 20 minutes, because one cloned sentence takes about 5 minutes on this PC (no graphics card). Cancel still stops it.
- Checked: new server test (clone-style voice narrates, approves, joins, downloads), new browser test (clone, then narrate and download at 390 px), the other audio-production, transfer, unified-audio and voice-studio test files, typecheck and build. A real run on this PC: your recording was cloned, "Good morning." was narrated through the real VoiceStudio in about 5 minutes, approved, joined and downloaded as a 1.8 second WAV; the test voice was removed from VoiceStudio afterwards (wander refuses to delete a voice a narration uses, so I removed it in VoiceStudio directly).
- Not checked: the old fake-engine narration browser test (it cannot run on Windows and failed the same way before this change), a real phone, other browsers.

## Voice traits and automatic narrator (branch feature/voice-gender-narrator, 2026-12-22)

- Every voice profile can carry a gender (male or female) and an age group (adult or child); both are optional. Voice Cloning prefills them from the sample's speaking pitch ("Guessed from the sample, please check") and Voice Profiles has Edit (name, voice, age) and shows a tag such as "Adult · Female". Picking Child changes the permission statement to the guardian wording.
- The pitch guess is a rule of thumb: under 165 Hz adult man, up to 255 Hz adult woman, above that a child with no gender. On this PC your two recordings came out as adult male (130 to 160 Hz); the English one is close to the 165 Hz line, so check it. No model was downloaded.
- The story plan now returns a narrator (gender and age group, or unspecified). Once, when a project's story names its narrator and nobody has chosen a narrator voice or recorded anything yet, wander picks an approved cloned voice with the same traits, else the same gender, else a system voice of that gender, saves it as the narrator voice and labels it "picked automatically". A voice you choose is never replaced and choosing one by hand removes the label. Only the narrator is matched, not characters.
- Departure from the plan: the automatic label is a second row (`@narrator-auto`) in `sequence_voices` rather than a new column, because many tests and the transfer code insert into that table by position. A system voice's gender comes from a short list of well-known names, so an unknown voice is never picked.
- Checked: new tests pass (profile traits 6, pitch guess 5, intake and create additions, narrator in the story plan 5, narrator pick 7, automatic narrator 5), the voice, sequence, audio-plan and creative test files rerun one by one show no new failures, browser test 3/3, typecheck and build clean. Six older test files inserted voice profiles by position and now name their columns.
- The full suite stalled partway on this PC, so it was not finished; the three failures it showed before that (discovery backup, VoiceStudio non-blocking in engine-management, audio mixing under load) fail the same way on main or pass alone.
- Not checked: the rest of the full suite, a live AI provider returning a narrator, a real phone, and listening to a narration in an automatically picked voice. The audio-production mixing test fails now and then under load and passes alone.

## Audio Production: Voice Cloning and Voice Profiles (branch feature/voice-studio-settings, 2026-12-22)

- Audio Production has two tabs. **Voice Cloning**: upload a video or audio file, VoiceStudio picks about 18 clear seconds and transcribes them, you check the words, choose English or Tagalog, confirm permission, and a voice is made. **Voice Profiles**: the cloned voices, each playable (its stored sample), renamable and deletable. Overview, My Voices, Narration Studio, Audio Intelligence and the library-based clone steps are no longer reachable from this page; their code, saved voices, recordings and narration stay.
- The uploaded file is never saved: it goes to a temp folder that is removed before the transcript step, only the cleaned sample (about 0.9 MB) stays in memory for up to 15 minutes, and nothing is written to the audio library or database. VoiceStudio keeps its own copy of the sample inside the voice. Deleting a voice here removes it from WanderHub (refused while a video uses it) and its profile from VoiceStudio.
- A voice made this way is approved at once with the note "not listened to yet"; it passes the existing voice router checks and speaks through VoiceStudio.
- Checked: new tests 4 + 9 + 8 + 5 pass (transcribe, create, intake, routes) and 3 browser tests at 1280 px and 390 px; `npm run typecheck` and build pass. Real run on this PC with your own recording and the real VoiceStudio: upload accepted in 1 s, transcript in 63 s, voice created in 6 s, sample played back (864 KB), library stayed empty, no temp folder left, delete removed the VoiceStudio profile.
- Not checked: speaking a new line in a made voice from this page (about 5.5 minutes per short line on this PC, so there is no test-line button), the full test suite, other browsers, a real phone.
- 16 older browser tests that open the removed Audio Production screens were taken out of `npm run test:browser` (files kept); `tests/preview-mode.test.mjs` now expects 2 tabs but already failed earlier on an unrelated Settings tab.

## Three.js stickman drawing: phase D (branch feature/threejs-stickman)

- Creative Studio has six stickman artwork styles, with thumbnails drawn by the app's own renderer. Genre, Visual theme, Content type and the motion settings are gone; the AI takes genre, mood and kind of video from the idea notes. Older styles are drawn as Bold Line Stickman.
- Content type is still stored. New projects cannot be marked factual by hand, so they do not require checked sources; existing factual projects and "Fact-based" Story Discovery cards still do. Any project can be a series episode.
- Drawn projects have their own Scene Production screen: Plan, References, Motion & Animation, Audio & Effects, Approval. Shots can be staged by hand and returned to the plan; each needs a motion review before approval. AI refinement of shots stays in Creative Studio.
- Departure from the plan: the old Scene Production screen still serves picture projects and is removed in Task 9. Camera presets and intensity are replaced by the shot's camera and shot size.
- Thumbnail maker in Publish: any moment of a shot, a title, PNG at the video's size.
- Not checked: a live AI provider, the Whole scene preview button, the narrow-screen layout of the new screens.

## Three.js stickman drawing: phase C (branch feature/threejs-stickman)

- Scene planning now asks the AI for a stage per shot (cast, timed actions, camera, weather, comic marks, crowd) instead of picture states. Speech allocation is unchanged. Impossible actions are refused with the shot named.
- Visual Identity has Three.js references: design, refine, regenerate and approve characters, props, locations and atmosphere effects. A scene plan or shot using an unapproved design cannot be approved.
- Stickman design library (Assets, Stickman Designs): save from a project, add a copy to another, delete. New additive tables stick_library and sequence_stick_sounds.
- Automatic footsteps, vehicle engines and rain use recordings chosen from the audio library (Audio & Effects, Automatic sounds). None are shipped. A recording shorter than its event ends early; it is not looped.
- Tests of the removed picture-state planning were deleted or rewritten. Stored motion planning settings are accepted but no longer change the planning request.
- The full suite has no failures on this Windows machine that main lacks, apart from backup and transfer tests that failed until the two new tables were registered; those 66 files were rerun and add none.
- Not checked: a live AI provider, the Automatic sounds card on screen, and listening to an exported video with these sounds.

## Three.js stickman drawing: phases A and B (branch feature/threejs-stickman)

- Shots that carry a stage are drawn with Three.js in both preview and MP4 export: six stickman styles, animal flight and jumps, vehicles, living settings, shot sizes, expressions, mouth movement from recordings, interactions, time of day, transitions, comic marks and crowds.
- Nothing creates a stage yet. AI planning (Task 5) and references (Task 6) come next, so the app looks unchanged to a user.
- Departures from the plan: drawing modules are .mjs under app/shared/stick (compiled once from the wanderer JSX, rendered by a small runtime) instead of figures.ts and scenery.ts; loudness() is synchronous and cached because shots compile synchronously; recordings are attached to the shot as speech, separate from captions.
- Typecheck passes. The 53 stick tests pass. A 30-person crowd added 19% to a 10 second export. All six styles were compared by eye in preview and export. The full suite's failures on this Windows machine match main.

## Review and Approval batch repair layout

- Grouped batch selection, selection counts and proposal requests in a responsive panel. Added clear action icons and a separate scene selection control.
- Existing repair requests, approval safeguards and selection limits remain unchanged.
- TypeScript checking passed. Visual browser verification remains pending.

## Planning-time motion review

- New scene plans annotate clearly described subject changes and link a movement only when one executable composition matches at both export rates. Manual planning and explicit links remain untouched.
- The main creative review no longer repeats advisory motion coverage findings. Detailed guidance remains in the Action-aware motion plan. Required execution failures remain visible.
- Focused planning and motion coverage tests pass. Live provider planning, browser review and video playback remain unverified.

## Motion and audio review fixes

- Effect recommendations reconnect to their server job without holding the editor busy. Failed applications retain the proposal for retry.
- Subject motion uses the longest continuous matching still range and rejects outdated ranges after plan changes. Looped rotation returns to its starting orientation.
- Composition trims shift caption word timestamps. Audio jobs distinguish ready recordings, pending reviews and failures, with partial failures marked for retry.
- Focused regression tests and TypeScript checking passed. Live browser interaction, local voice inference and native video export remain unverified in this environment.

## Sequence voice generation timeout

- Give cloned sequence speech a finite budget based on engine, startup and text length. Show reference loading and line speaking in the job stage.
- Preserve completed takes and report the engine and budget when generation times out. No voice or model fallback is added.
- Budget and voice routing tests and typecheck pass. Real inference on the affected computer remains unverified.

## Narrator voice inside Voice Generator

- Moved the existing project narrator voice, sample, pace and pause controls into the Scene Editor Voice Generator. The separate Narrator voice card below it is removed; saved assignments and pending take review use the same endpoints.
- Clarified that this is the project default and scene, shot or line overrides take priority. Standard-only guidance no longer appears when approved cloned voices are available.
- Typecheck and preview build pass. Live speech generation and visual review on a local computer remain unverified.

## Voice Generator scopes and approved engines

- Voice Generator now defaults to the current selection and can generate missing speech for all scenes, one scene, one shot or one line. It lists pending takes for individual review and skips approved or waiting takes.
- Approved cloned voices expose their pinned engine (VoxCPM2, VoiceStudio or Zonos3-Mini) and can be explicitly assigned to a scene, shot or line. VoiceStudio still requires its selected model and profile to be available; no engine fallback or implicit assignment occurs.
- The server restricts voice-only batch jobs to narration and dialogue. Fifteen focused voice safeguard tests, typecheck and preview build pass. Live local engine inference and visual browser review remain unverified.

## Scene Editor Voice Generator

- Added a Voice Generator card to Scene Editor → Audio & Effects for the selected narration or dialogue cue. It shows the saved script, voice, engine and recording state; generates a new local take for that cue; and lets the user approve or reject a pending take. Existing approved recordings continue playing until approval.
- The card uses the existing sequence audio job and pending-take workflow, with no model installation, engine switching or script changes. It is responsive on narrow screens.
- Typecheck and preview build pass; 12 voice safeguard tests pass. The sequence audio export test is blocked in this environment by missing Chromium for HyperFrames, unrelated to the card. Live local voice generation and visual browser review remain unverified.

## SAM 2 effect cleanup after mask deletion

- Mask review and deletion now reload the parent sequence sheet, so Effects in current selection immediately reflects removed mask effects and invalidates the previous preview.
- Deleting a rejected mask or tracking group also removes any remaining effects explicitly linked to those masks in the same database transaction. Independent scene effects remain untouched.
- SAM 2 lifecycle tests (9/9) and TypeScript typecheck pass. Live Windows inference and visual browser review were not run.

## Restore Studio styles

- Restored the complete stylesheet after a truncated command output was accidentally committed as source in the Motion & Animation layout change. Retained the new layout rules.
- Static preview build passes and emits a 304 KB stylesheet. Browser visual review remains pending.

## SAM 2 mask unapproval fix

- Confirming unapproval removes live effect assignments for that mask atomically and clears cached approval status. The mask moves into rejected masks, where deletion remains guarded by saved production versions.
- Unapproval errors now appear by the selected mask. Typecheck and 14 focused tests passed.

## Motion & Animation layout

- Target a character or object is the first section and opens by default. Preview follows it, with AI effects and the library below.
- Added clearer section headings, spacing and responsive controls. Typecheck and production build passed. Visual browser review remains unverified.

## Automatic subject motion selection

- Move this subject uses the approved SAM 2 mask directly and derives the pivot from its top center.
- A live cutout preview shows motion without a second artwork selection.
- Typecheck and four focused pivot/motion tests passed. Browser playback remains unverified.

## SAM 2 subject motion and mask unapproval

- Added still-image cutout motion with pivot, amount, rate, loop and damping controls. Swing, sway, rotate, float, bounce, shake and pulse use the shared preview/export renderer.
- Background exposed by movement is reconstructed locally from surrounding pixels. Detailed artwork may need refinement.
- Approved masks can be unapproved and deleted through the existing rejected-mask flow. Active effect references must be removed first.
- Motion settings are included in project transfers. Tracked and video masks are not supported for cutout motion.
- Typecheck, build and 20 focused tests passed. Browser visual playback could not be verified in this environment.

## Reusable motion effects visibility (2026-12-19)

- Position masked reusable overlays within the selected mask bounds, respecting artwork crops. Increase visibility of fog, weather, water, clouds and lighting presets in the shared preview/export renderer.
- Version the updated rendering for newly compiled effects while retaining the legacy rendering of stored snapshots without a version.
- Typecheck, production build and 13 focused tests passed. Real browser playback on Windows and macOS remains unverified.

## SAM 2 subject lighting effects

- Added soft subject glow, subject outline, warm subject light and background dimming using approved SAM 2 masks. The same renderer is used for preview and export.
- Subject effects require a valid approved mask and remain outside full-frame AI suggestions and library presets.
- Typecheck, browser-renderer bundling and 11 focused tests passed. Live visual playback remains unverified.

## Visible smoke preview (2026-12-19)

- Give Smoke its own rising-wisp renderer instead of the faint ground-fog treatment. Add a count of effects drawn to the preview player.
- Verified the saved effect reaches the shot preview and tested pixel changes and motion with a software canvas. Typecheck and 13 focused tests passed.
- Chromium could not launch in this environment because its executable is missing. Windows visual playback remains unverified. Previously approved snapshots retain their stored effect kinds.

## Scene Preview effects and direct preview (2026-12-19)

- Preserve saved effects in artwork-only scene playback and invalidate preview caches when effects change. Keep unapproved masks out of previews.
- Add Preview Effect for a selected shot in Motion & Animation. This uses visual-only playback and does not approve the shot.
- Typecheck and 12 focused tests passed. Visual playback on Windows remains unverified.

## SAM 2 Motion & Animation workflow review (2026-12-19)

- Reviewed subject selection, tracking, mask review and effect application. Added a guided, collapsible subject workflow and an explicit shot picker.
- Added mask overlay inspection, original and mask-only views, and undo/clear for prompt points. Effects remain visual overlays; object deformation and physical motion are not implemented.
- Typecheck and 13 focused SAM 2 tests passed. Native inference and visual browser acceptance remain unverified in this environment.

## SAM 2 settings layout verification

- Updated the preview acceptance selector for the renamed runtime verification control.

## VoiceStudio guided setup (2026-12-19)

- Added an in-app setup guide with the official installer downloads link and a local API address form. WanderHub verifies the service before saving the address and uses it immediately for discovery and voice operations.
- Connection addresses remain local to the computer. Remote requests and non-loopback addresses are rejected. The separate VoiceStudio installer still requires user interaction.
- Typecheck and 20 targeted setup, connection and engine-management tests passed.

## Voice engine layout and installer feedback (2026-12-19)

- Reorganized Voice generation into responsive VoxCPM2, ZONOS3-Mini and VoiceStudio cards. Unsupported Zonos controls are hidden and technical details are expandable.
- Fixed selection of the latest VoxCPM2 installation job. Historical failures are collapsed and dismissible; current failures remain visible. Retries reuse verified model files.
- Rejected redirects now report only the hostname, omitting signed URL parameters. HTTPS allowlisting and model integrity checks remain in force.
- Targeted server tests and TypeScript checks pass. Browser tests were added for desktop and mobile widths but could not run here because the Chromium executable is missing.

## VoxCPM2 download redirect fix (2026-12-19)

- Verified that the pinned VoxCPM2 model files redirect from Hugging Face to `us.aws.cdn.hf.co`. Added that exact HTTPS host to the verified download allowlist. Size and SHA-256 checks remain mandatory.
- Added regression coverage for the CDN and rejected lookalike, insecure and credential-bearing redirects.

## VoxCPM2 optional CPU voice engine (2026-12-19)

- Added an opt-in local installer in Settings → Production → Voice generation. It requires local confirmation, Python 3.11 or 3.12 and 15 GB free disk. Model files are pinned to revision 7936080b41163874f38610f46f438e2c0757f9fd and checked against SHA-256. Installation never changes voice assignments.
- Added VoxCPM2 selection to guided voice cloning, offline inference, pinned model provenance, pending-take review and video narration routing. Existing Zonos and VoiceStudio remain available.
- An isolated Linux CPU smoke test generated English and Tagalog from a synthetic reference. Model load took about 29 seconds, generation about 51–60 seconds per 3.5–4.2 seconds of audio, and peak RSS was about 7.2 GB. A separate run exercised the actual worker. Listening quality, Windows and macOS installation and inference remain unverified.
- Focused regression tests passed 60/60, including mocked installation and existing cloning/narration tests. Typecheck passed. No model files or runtime packages are included in the repository.

## Intelligent Motion & Visual Effects V1 — Phase 3 remote integration (2026-12-18)

- Added approved full-shot upload tracking with server-side clip resolution, source SHA-256 revalidation, bounded FFmpeg sampling (≤2 fps, ≤48 frames, 1024 px wide), and SAM 2 video-predictor integration. Tracked masks are new pending assets tied to the clip, model version and explicit device; original uploads and artwork remain unchanged.
- Added an uploaded-video prompt/review surface in Scene Editor → Motion & Animation. Include/exclude prompts for video and saved images are separate. The existing effect application path still requires mask review and production review. Updated the SAM mask schema additively and made effects reads tolerate databases/tests without optional SAM tables.
- Focused validation: SAM, effects, and image-generation regression tests pass 32/32; responsive browser tests pass 3/3 at desktop and mobile widths; typecheck, production build and `git diff --check` pass. A synthetic FFmpeg fixture confirms trim offset, shot duration and bounded output. Build retains the existing large-chunk advisory.
- Full `npm test`: 1,613 tests, 1,592 passed, 4 failed, 17 skipped. Failures: three native HyperFrames export tests (`audio-recording-acceptance.test.mjs`, `export-12s.test.mjs`, `sequence-audio-acceptance.test.mjs`) and one Whisper installer test. Follow-up diagnostics confirmed the installer refusal was the 165 MB free-space guard and each native export refusal was the low-disk guard reporting about 0.2 GB free in `/tmp`; these did not reach inference/render execution. No uploaded-video tracking test failed. An earlier optional-SAM-table regression was fixed and its tests pass in the final run.
- Physical SAM installation/inference, M1 16 GB benchmarking, output quality review, and native macOS/Windows validation remain deferred. SAM tracking is sparse (≤2 fps, ≤48 frames); inference is stage-reported, synchronous, and has no in-flight cancel control. No checkpoint was downloaded and no inference dependency was installed. Phase 3 remote work is reported complete; this branch is not merged, and no later phase has started.

## Intelligent Motion & Visual Effects V1 — Phase 1 implementation (2026-12-18)

- Added a permanent built-in effects registry, validated full-frame effect configs, structured AI suggestions through existing creative jobs, explicit pending-review application, shot library presets, real sequence preview/export compilation, and an Assets → Motion & Effects tab.
- Effect additions are project-scoped and change compiled shot signatures. Existing scripts, artwork, authored motion, camera direction and duration are preserved. No models, installers, masks or paid services were added.
- Validation: `npm run typecheck` and `npm run build` pass; focused API, renderer, and portable-transfer tests pass (4/4); responsive browser tests pass at 1280 px and 390 px (2/2); `git diff --check` passes. The build retains the repository's existing large JavaScript chunk advisory.
- Full `npm test` reported failures in native HyperFrames exports in this environment; the 12-second export test also fails on untouched `main` with the same Chromium setting. Physical/native export validation remains an environment limitation. No effect-specific test failed.
- Phase 2 is not started. This feature branch is synchronized with the PR #308 merge commit; no merge back into `main` was performed.

## Feature branch sync — PR #308 merged into main (2026-12-18)

- Integrated merge commit `0406ae399199a5978ddfbd6b5cb98868188b7e71` from `main` into this feature branch.
- Preserved the Motion & Effects tab alongside the new Production Settings navigation and kept both progress histories.
- Validation after synchronization is pending.

## Unified Audio Intelligence & Production V1 — Phase 3 (2026-12-18)

- Added a permanent Whisper catalog (Tiny, Base, Small, Medium, Turbo Q5, Large V3 Q5, Turbo and Large V3) pinned to verified upstream files and SHA-256 digests. Model installation uses plan-bound confirmations, redirect host allowlists, disk checks, hash/size verification, atomic promotion, Jobs progress and cancellation. Activation is explicit; removal is ownership-checked and blocks the active model. Install records and portable active-model preference are included safely in backup/restore; restored machine paths are invalidated. Existing Whisper CLI and timed-word output remain the production path.
- Recording review now reports measured peaks/silences/clipping and duration against planned cue coverage. Script comparison highlights potential missing/extra or differently recognized words. Listener-confirmed text corrections are one-to-one with existing recognized words and timestamps; the original recognition evidence is retained and correction freshness is bound to engine, model revision, language and timed words.
- Supplied mobile layouts informed the model catalog, confirmation/progress dialogs and recording/script review cards. The full Audio Production IA, storage manager and remaining design deliverables belong to Phase 4. Persistent whisper.cpp server mode remains unavailable: the pinned API can emit word timestamps, but its timestamp output has not been validated against WanderHub's production timed-word contract. GPU acceleration, memory/performance and real inference remain unvalidated. No model weights were downloaded.
- Verification: npm run typecheck passes; npm run build passes (existing Vite large-chunk advisory: 1,287.50 kB minified JS); final focused recognition/alignment/migration suite passes 21/21; full HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium npm test run reported 1,588 passed, 0 failed, 5 skipped (real whisper model/voice tests skipped where model/OS resources are unavailable). The final transcript evidence fingerprint consistency adjustment was covered by the final focused 21-test rerun. No actual inference or native macOS/Windows validation was performed.
- Phase 3 report: [docs/audits/UNIFIED-AUDIO-PHASE-3.md](docs/audits/UNIFIED-AUDIO-PHASE-3.md). Phase 4 has not started. Branch remains unmerged pending review.

## Unified Audio Intelligence & Production V1 — Phase 2 (2026-12-17)

- Implemented on `feature/unified-audio-intelligence-v1`. VoiceStudio model catalog snapshots now persist independently from installation state and are included in audio-production backup/restore. Model install, incomplete-install repair, cancellation, and uninstall use only the pinned upstream catalog/API; operations have local confirmation plans, required license disclosure acknowledgment, Jobs progress, resource leases, cancellation and interrupted-state recovery. Removed models remain listed; remote requests cannot initiate management actions; active/unknown VoiceStudio model use blocks uninstall.
- New voice versions can pin a VoiceStudio model identity/version and external profile identity, while existing Zonos3 version behavior stays intact. Guided cloning stores consent and transcript, sends the authorized reference to the local VoiceStudio API, generates test takes into the WanderHub library, and keeps tests pending review. Narration through VoiceStudio likewise writes pending takes; existing approvals and recordings remain intact. Exact engine/model and external profile identity are rechecked before generation to avoid silently using a different model/profile after uninstall or workspace restore.
- Upstream scope limits: VoiceStudio's public model catalog does not expose its resolved immutable revision or managed install path, so the confirmation displays these as unknown/resolved upstream. The upstream contract offers install, cancellation, status and removal, but no selected-revision update API; direct update is not represented as supported. Model repair uses its documented install path only for entries VoiceStudio flags incomplete. Physical model download, inference, voice quality, license acceptance behavior on-device, and macOS/Windows validation were not run. VoiceStudio service must already be installed/connected; WanderHub does not install that application.
- Verification: `tests/unified-audio-phase2.test.mjs` (5/5, mocked VoiceStudio and synthetic DB), `tests/transfers-foundation.test.mjs` and `tests/transfers-production.test.mjs` (14 total pass); `npm run typecheck`, `npm run build` and `git diff --check` pass. Vite reports the existing large-chunk advisory. No model files downloaded and no real voice generated. Phase 2 is awaiting review; Phase 3 has not started and no merge to main was performed.

## Unified Audio Intelligence & Production V1 — Phase 1 (2026-12-17)

- Implemented on `feature/unified-audio-intelligence-v1` from main `75e8af3`; Phase 0 source audit is preserved at [docs/audits/UNIFIED-AUDIO-PHASE-0.md](docs/audits/UNIFIED-AUDIO-PHASE-0.md). Added optional engine adapters, retained Zonos3/Whisper as existing implementations, added a permanent catalog separate from local installation records, host inventory and conservative compatibility evidence, verified generic installer/remover foundations, persistent operations/Jobs records, restore-time invalidation of machine paths, and a loopback-only VoiceStudio API connection/discovery adapter.
- Resource leases now coordinate Zonos operations and verified model installation through the existing heavy lock. Generic downloads require an exact plan confirmation, allowlisted HTTPS source, exact size and SHA-256, and are never marked ready solely after download. No model weights were downloaded; no inference was run.
- Phase 1 intentionally exposes only read-only manager routes. No manager UI, arbitrary VoiceStudio model lifecycle control, new candidate model artifacts, GPU detection, physical compatibility evidence, or unsupported Filipino/Taglish claims were added. Those remain gated later-phase work. No merge performed.
- Verification: `npm run typecheck` and production build pass. Focused engine-management/VoiceStudio tests pass 15/15 with synthetic artifacts and a mocked API. `npm test` completed with three native-export fixture failures because `HYPERFRAMES_BROWSER_PATH` was unset; all three affected tests pass when rerun with Chromium configured at `/usr/bin/chromium`. The Phase 0 audit recorded a failing/cancelled baseline CI run on main `75e8af3`; compare against it during later regression validation.
- Full-suite failures were the three existing native HyperFrames export tests in `audio-recording-acceptance.test.mjs`, `export-12s.test.mjs` and `sequence-audio-acceptance.test.mjs`; failure detail states Chromium could not be used because `HYPERFRAMES_BROWSER_PATH` was unset. These do not exercise the new manager modules. Legitimate skips included unavailable native macOS/Windows voices and browser-dependent checks.

## Review round 5: retry message match, dropped-step note (2026-12-17)

- The approval retry carries on when the "nothing to prepare" message arrives with extra text around it, not only on an exact match.
- The "dropped N movement steps" planning note is added once per scene, however many times the scene is compiled.
- Verification: `npm test` 1490 pass, 0 fail, 4 skipped; typecheck passes; frame upload browser tests pass (3 of 3). Full browser suite not rerun.

## Review round 4: planner steps on the real compile path, retry wording, popup test (2026-12-17)

- Correction: the previous fix for invalid planner steps only applied when validation was marked as AI output, and the scene compile step is not. A bad step still failed the whole scene. A shared `sanitizeSteps` now drops invalid steps where the planner output is compiled, and says so in the planning notes.
- A person's invalid step text again gets its specific error message.
- The server and the approval helper share one constant for "nothing left to prepare", so rewording it cannot silently break the retry.
- Popups return focus without scrolling the page; browser tests cover three popups.
- Verification: `npm test` 1488 pass, 0 fail, 4 skipped; typecheck passes; popup, import/export and frame upload browser tests pass (8 of 8). Full browser suite not rerun.

## Review round 3: planner steps, popup focus, approval retry, stale tests (2026-12-17)

- Planner steps that are invalid (out of range, repeated, empty, not a list) are dropped when the plan comes from the AI, so one slip no longer rejects the whole scene. A person's invalid step is still refused.
- Popups return focus to what opened them when they close. This fixes the Settings import/export browser test that kept CI `verify` red on main.
- Retrying a refused upload approval works: the approval helper no longer treats "nothing left to prepare" as a failure when the picture was already prepared. Found by the new browser test of the Approve Saved Candidate button.
- Updated tests that still expected the old UI after the unified prompt merge: scene summary text, the hidden shot-card "Upload Opening Frame" button, the shot summary line.
- Left as is: gallery frame cards open the image prompt directly while keyframe rows keep the image/video choice. Many tests depend on the direct button; one behaviour should be chosen for both.
- Verification: `npm test` 1487 pass, 0 fail, 4 skipped. Browser suite: 202 of 208 passed before the stale tests were updated; those files, the import/export test and the frame upload tests were rerun and pass.

## Unified Prompt & Upload: review fixes (2026-12-17)

- Reference Copy Prompt follows the target generator chosen in the dialog (image generators); video generators use the universal image format. Helper `referencePromptProfile` with a unit test.
- Keyframe rows again offer the image and video prompt choice; the direct-open behaviour is reverted for these rows, and its browser test is back to the menu.
- Failed "Upload & Approve" keeps the saved candidate and offers "Approve Saved Candidate", so approval can be retried without uploading again. Not covered by a browser test.
- Verification: typecheck passes; `npm test` 1484 pass, 0 fail, 4 skipped; browser tests for keyframe workspace, external prompts, one-tap copy, prompt copy sync and frame upload picker pass (30 of 30).

## Unified Prompt & Upload UI/UX V1: test fix after checking the branch (2026-12-17)

- Checked the branch in a clean worktree. Earlier browser failures were caused by a stray nested `node_modules` in the scratch worktree (a duplicate React), not by the branch.
- One real stale expectation: the frame Copy Prompt test expected the generic copy message in the external prompt dialog. The dialog now says "Copied. Attach references separately.", as its other tests already expect. Test updated; no app change.
- Verification: typecheck passes; the six browser files the branch changed pass 41 of 42 before this one test was corrected, and that test passes alone; `npm test` 1482 pass, 0 fail, 4 skipped.
- Branch is up to date with main (376b82d). Still a draft; no merge.

## Unified Prompt & Upload UI/UX V1 — Phase 6 verification checkpoint (2026-12-17)

- Synchronized the dedicated feature branch with main through `376b82d` using two merge commits on the feature branch only. Preserved both PROGRESS histories and all parallel adaptive-motion changes.
- Fixed image upload retries and stale preview responses. Added browser regression coverage of refused single-image approval (exact returned candidate, no duplicate upload, no approval bypass) and live narration summaries. CI captures fresh prompt/upload/summary screenshots as an artifact.
- Actual verification: inspected GitHub CI, which remained queued; no executable checkout, dependency install, runtime browser execution, or actual screenshot comparison performed here. Original seven design references are accessible. Typecheck/build/test results and visual acceptance remain outstanding, including macOS/Windows. Do not mark Phase 6 complete or merge into main.

## Unified Prompt & Upload UI/UX V1 — Phases 2–6 (2026-12-17)

- Source implementation: unified upload controls and batch drop area; exact-candidate approval via existing gates; direct Copy Prompt; duplicate opening upload action removed; theme-based keyframe hover/focus; authored scene/shot summaries in audio and effects.
- Updated browser regression tests for the unified prompt entry and type selector, clipboard synchronization, and disabled combined upload actions with no file. No compiler, database, motion policy, video activation or new provider changes.
- Verification: GitHub CI was queued on the inspected commit; no local checkout or browser/screenshot execution in this session. Runtime, macOS/Windows checks and visual acceptance remain outstanding. The feature branch is not merged; all changes require integration review before merging.

## Unified Prompt & Upload UI/UX V1 — Phase 1 (2026-12-17)

- Source implementation committed: shared whole-shot prompt layout primitives, individual image/video and reference dialog migration, responsive theme styles, reference preview/download/copy actions, exact raw text and existing editable prompt workflow.
- Added focused browser assertions for two-panel layout and lossless Overview / Full Prompt / Raw Text switching. No prompt compiler, motion policy, database or upload changes. Individual and reference dialogs initially display Full Prompt to preserve immediate access to the existing text editor/viewer; whole-shot/scene keep Overview.
- Verification pending: GitHub Actions runs requested by the branch commits; no local executable checkout, browser visual comparison, or macOS/Windows acceptance performed here. Phase 1 is not marked fully verified. Phase 2 not started; no merge.

## Unified Prompt & Upload UI/UX V1 — Phase 0 (2026-12-17)

- Dedicated branch based on main `0618f3b`; read-only source review and [roadmap](ROADMAP-UNIFIED-PROMPT-UPLOAD-UI-V1.md) recorded. Existing whole-shot prompt layout, external prompt selector, upload dialogs, batch approval helper, keyframe controls and audio grouping identified for reuse.
- No runtime changes, no provider requests, no dependency installation, no merge. Phase 1 awaits review per AGENTS.md. GitHub-only source review; local executable checkout, browser screenshots, tests and macOS/Windows acceptance remain unverified. Preserve the parallel adaptive-motion work and existing approval/activation gates.

## Adaptive motion: fixes from the review of main (2026-12-17)

- Shot refinement keeps the steps of a movement it retains, when the reply has none. Before, refining a shot dropped them silently.
- The planner prompt says step times are seconds from the start of the shot, the same clock as movement start and end.
- The world-rule correction appears only when the caller says the project has an approved rule. Projects without one get no world-physics text.
- Step text uses the movement type as a short label, so the full description is not repeated on every step. Movements without visible text are skipped.
- Verification: `tests/adaptive-motion-review-fixes.test.mjs` (5 tests; the refinement test confirmed to fail without the fix). Related motion, prompt and planning tests pass (38 of 38). Typecheck passes. Full `npm test` not rerun.

## Motion steps: keyframe timing fix (2026-12-17)

- Found in the review of the merged Phase 2–4 changes: movement steps in a keyframe video prompt were shifted by the interval start twice, so they showed at the wrong time or were dropped.
- Fixed: the helper now returns absolute times, as the frame states do. The regression test compiles a keyframe interval starting at 4s through the video compiler.
- Verification: `tests/motion-steps.test.mjs` (7 tests, 1 new, written failing first); the prompt and adaptive-motion tests pass (29 of 29). Typecheck passes. Full `npm test` not rerun for this fix.

## Adaptive motion Phases 2–5: summary and verification (2026-12-17)

- Phase 2: optional text-only `steps` on movements, in the timed video prompt. No pictures added (#299).
- Phase 3: the planner lists every significant visible movement and gives steps, when motion planning is on (#300).
- Phase 4: motion suggestions in visual review (#301).
- Phase 5: full `npm test` on the stacked branch: 1470 pass, 0 fail, 4 skipped. Typecheck passes.
- Not verified: how real providers plan with the new prompt, and whether generated video follows the timed prompts. Needs live provider runs that were not done.
- Not built: explicit acceptance of intentionally limited animation, a missing-movement review question, a motion correction button on video clips, the world rule in prompts (from Phase 1), and the interactive brief's environment conflict.

## Adaptive motion Phase 4: motion suggestions in visual review (2026-12-17)

- The existing copyable corrections for motion criteria (progression, action, preservation, playback) now name the direction, the displacement, walking, surroundings that should stay still, and the approved world rule.
- Already in place before this phase, not changed: the "continuous movement holds too long" warning (new and old plans alike, gated by continuous movement), and scoped repair for shots with a required movement.
- Not built in this phase: an explicit "accept intentionally limited animation" control, a separate review question for missing movements in a shot, and a motion correction button on a video clip. Each needs UI and is left for review.
- Verification: `tests/visual-review-motion-suggestions.test.mjs` (1 test, written failing first); the visual review tests pass (5 of 5).

## Adaptive motion Phase 3: planner lists every movement and its steps (2026-12-17)

- With motion planning on, the scene planner is asked to list every significant visible movement (not minor incidental motion), and to give each movement optional text-only `steps`. Steps are stored on the movement and reach the video prompt (Phase 2).
- Legacy projects keep their exact schema and prompt.
- Verification: `tests/adaptive-motion-phase-3.test.mjs` (3 tests, written failing first). The existing adaptive-motion, motion-settings, motion-steps and scene-generation-resilience tests pass (67 of 67).
- Not verified: whether a real provider lists more movements or uses the density targets. That needs a live planning run, which I did not do. The run would also use paid provider calls.
## Adaptive motion Phase 2: text-only movement steps (2026-12-17)

- A movement can carry optional `steps`: a time and a physical change, text only. Validated to lie inside the movement, in order, at most 16, each up to 200 characters.
- The timed video prompt includes them, timed from the start of the interval.
- Steps never create pictures. Existing movements and projects have no steps and are unchanged.
- Verification: `tests/motion-steps.test.mjs` (6 tests, written failing first), prompt tests (19 pass). Typecheck passes.
- Not yet: the planner writing steps (Phase 3).

## Adaptive motion Phase 1: timed external video prompt (2026-12-17)

- Copy Video Prompt now includes the intermediate visual states with times from the start of the requested interval, and the planned movements that overlap the interval with their timing. Before, neither reached the prompt.
- Fixed: the video prompt compiled every project with the Illustrated style. It now uses the project's rendering style. The picture prompt's metadata gets the same fix.
- Not in this phase: the world rule (section 16) and the "preserve the environment" conflict in the interactive brief. Both still open.
- Verification: `tests/external-video-timed.test.mjs` (4 tests), the existing external prompt tests, the four browser prompt tests (23 pass), typecheck, and `npm test` 1466 pass, 0 fail, 4 skipped. On a copy of a real workspace the boat shot's prompt lists its ten timed states and two movements.
- Not verified: how external generators respond to these prompts. Windows not run.

## Import & Export: eleven fixes from the full review (2026-12-17)

- Package file ids, export ids and `missingFiles` entries must be plain file names on every OS. Closes a path that could make a later project deletion remove a file outside the workspace on Windows.
- Cleanup of old upload folders can fail without stopping startup or imports; unfinished `.work-*` folders are removed at startup.
- A project can be imported back after being deleted: its kept pictures are linked again.
- An audio file or Asset Library item that already exists here under another id is reused. A clash that cannot be merged is named at the review step, which now tries the import and rolls it back.
- A notification's read state is not a conflict, and foreign-key problems that existed before an import do not block it.
- A package upload may take as long as it keeps arriving (closed after 2 minutes of silence). Other requests keep the 5-minute limit.
- The import screen keeps waiting through dropped progress checks, and the app shows a banner when a restore needs a restart.
- Saved exports are listed in Settings with their size and can be deleted there.
- Verification: `tests/transfers-review-eleven.test.mjs`, `tests/transfers-upload-timeout.test.mjs`, `tests/browser-transfer-review-eleven.mjs`; `npm test` 1461 pass, 0 fail, 5 skipped; typecheck passes; each video in a copy of a real workspace was exported, deleted and imported back, and a complete backup of it restored. Windows was not run.

## Import & Export: seven review fixes (2026-12-17)

- `.DS_Store`, `Thumbs.db` and `desktop.ini` are ignored, so they no longer block Complete Backup or Restore.
- A package made before an update added a column or a non-core table still imports. A package from a newer version is refused with a message to update.
- AI rate-limit flags stay on their computer, and settings are not pulled into project or story packages.
- A media file that is already missing from disk is named in the result and the rest is backed up.
- Settings import keeps the current values unless "Replace my current settings" is ticked.
- A merge keeps no database copy, a finished restore keeps no unpacked package, and unpacked packages are cleared after a day. Safety copies of complete restores are listed in Settings and deleted only on request.
- A workspace locked for recovery shows a banner with what to do.
- Verification: `tests/transfers-review-seven.test.mjs` and `tests/browser-transfer-recovery.mjs`; `npm test` 1431 pass, 0 fail, 5 skipped; typecheck passes; full backup, restore and per-project round trips re-run on a copy of a real workspace. Windows was not run.

## Import & Export: three restore safety fixes (2026-12-17)

- A rollback that cannot finish (for example, the disk is full) now locks the workspace, reports "Recovery is incomplete" and keeps its journal. The next start retries it and unlocks only when the original files are back.
- A package is rejected at inspection when a column the app parses as JSON is damaged, and an import or restore is not committed if the app cannot build its state from the result.
- An export no longer contains its own running job, and a job that was running when an older package was made compares as interrupted, so the same activity backup imports twice.
- Verification: 10 new tests in `tests/transfers-import-safety.test.mjs`; `npm test` 1410 pass, 0 fail, 6 skipped; typecheck passes. `tests/browser-import-export.mjs` fails the same way on unmodified main (focus does not return to Export Projects after Escape) and is not changed here. Disk-full was simulated; Windows was not run.

## Audio & Effects: scene and shot toggles (2026-12-16)

- Cues in Narration and the other audio sections fold into one toggle per scene and, inside it, one per shot with its status. Only the first shot starts open. Choosing a line on the cue timeline or in the synchronization report opens the toggles around it. Test: `tests/browser-voice-clone-video.mjs` (1280, 390, 320 px).

## One interactive Copy Prompt; reconnecting by itself (2026-12-17)

- A reference has one Copy Prompt button. Prompts for a reference, all references, a frame, a shot, a scene and a video are interactive and carry project settings, artistic direction, reference requirements, visual continuity rules and output specifications. Automatic Batch is removed.
- A Copied alert shows after a prompt is copied.
- The page reconnects by itself: a live-update stream the browser gave up on is replaced, and a failed workspace load is retried. A stopping server no longer keeps a connection open for those retries (it would otherwise never finish stopping).
- Verification: `npm test` 1367 pass, 4 skipped, 0 fail; `npm run test:browser` 206 of 207, the remaining test hit a Chrome launch timeout and passes when run alone. Not run: Safari on a real iPhone.

## Prompt popup restored, with copy on open (2026-12-16)

- The owner wants the Copy … Prompt popups back. A tap opens the popup again and still copies the prompt as it opens.
- The popup's own Copy buttons now write a clipboard item first (the method that works on the owner's iPhone), then fall back to `writeText` and the selection method. That this was why they failed on the phone is inferred, not reproduced.
- Verification before merge: typecheck; `tests/browser-one-tap-copy.mjs` 12 pass. Merged at the owner's request before the full suites finished. Not run: Safari on a real iPhone.

## Loading WanderHub on a slow phone connection (2026-12-16)

- Over Tailscale on 5G the app stayed white, then kept reconnecting: nothing was compressed or cached.
- The app's files and large API answers are gzipped for browsers that accept it. Files under `/assets/` are cached as immutable; the page is rechecked on every visit. The page shows "Loading WanderHub…" until the app has downloaded.
- Measured on a copy of the real workspace: first load 3.6 MB to 0.9 MB. The Scene Production data of the largest open project goes from 3.9 MB to about 0.47 MB.
- Not changed: that Scene Production data still takes 8 to 19 seconds to prepare on the server.
- Verification: `npm test` 1361 pass, 4 skipped, 0 fail; `npm run test:browser` 198 pass.

## One-tap prompt copying and shot video upload (2026-12-16)

- The Copy … Prompt buttons opened a popup and copied nothing until a second Copy button inside it was tapped. They now copy on the first tap, show a short "Copied" message and open no popup. The tap starts the clipboard write and the popup, kept out of sight, supplies the text once it has loaded. The popup opens only if the prompt cannot load or the browser refuses to copy.
- Added Upload Video to This Shot to an animated shot's artwork actions.
- Older browser tests about the popup's contents run with the one-tap copy refused (`tests/helpers/popup-copy.mjs`).
- Verification: typecheck; `npm test` 1356 pass, 4 skipped, 0 fail; `npm run test:browser` 182 of 198 passed on the first run, the 16 failures expected the popup to open and their files all pass after updating them. Not run: Safari or Chrome on a real iPhone.

## Shot video prompt, and copying on a phone (2026-12-16)

- A shot's artwork actions offer Copy Entire Shot Prompt (Image) and, for an animated shot, Copy Entire Shot Prompt (Video).
- The external prompt popup says Copied or why it could not copy beside the Copy button. It was said at the top of the form, scrolled out of view on a phone. A refused copy leaves the text selected, a loading prompt says so on the button, and a failed load offers Try again.
- Publish & Export and the audio validation report now copy through `copyText`, which has the phone fallback.
- A video prompt lists the references its coverage needs: characters, objects, place and frames, and names the ones with no approved picture yet. It also loads the production plan once instead of twice.
- Verification: typecheck; `npm test` 1356 pass, 4 skipped, 0 fail; `npm run test:browser` 187 of 188 passed, and the one failure asserted the old loading-button label, was updated and passes on its own. Checked at iPhone width in Chrome on a copy of the real workspace. Not run: Safari on a real iPhone.

## Scene generation: fixes from the failure review (2026-12-16)

- Narration word counts and dialogue line counts that are slightly off are divided again (at sentence ends where one is close). Counts nowhere near the script are still refused.
- A registered character or prop that moves joins the shot. Movement intervals are fitted inside their shot.
- Over-long titles and shot directions are shortened, a direction written twice is merged, a frame that only says "Unchanged" is dropped, and frames with one repeated description become a still.
- More than 500 characters of narration in a shot becomes several narration lines in that shot. The request asks for a new visual state about every sentence or two, and a long narrated still is noted on the draft.
- Regenerating a scene keeps frames that were edited by hand, including their shot's title and ID.
- Generate all continues past a scene that cannot be saved (stops after two in a row). Each such scene gets its own failed job with its paid answer and response receipt.
- A failed scene answer stays recoverable after other saves in the project, as long as that scene and its request are unchanged.
- Three existing tests asserted the old behavior (off-by-one refusal, batch stopping, reworded protected frame refused) and were updated.
- Verification: typecheck; `npm test` 1354 pass, 4 skipped, 0 fail; `npm run test:browser` passes. Not run: a live provider request.

## Scene & shot planning: identity list mismatches no longer block a draft (2026-12-16)

Reported: "Subject state overrides require distinct visible registered identities." and, on the previous attempt at the same scene, "Primary conditioning identity must be visible in this state." A visual state names its people and props in three places (visible list, main reference, per-subject directions), and the shot lists them again. The AI filled in one and left another out. The 2026-12-09 fixes covered one of these combinations.

- `repairShotPlan` now reconciles all of them before strict validation: a registered identity used as the main reference or in a subject direction is shown in that state, anything shown joins the shot's cast or props, a repeated ID counts once, and two agreeing directions for one identity merge. Each addition is a note on the draft. The same visible-list rule applies on the non-staged path (`repair.mjs`).
- Still refused: an identity not registered for the scene, and two conflicting directions for one identity. Saved and hand-written plans keep the blocking rules.
- Regression tests in `tests/staged-creative.test.mjs`, including all 512 combinations of shot lists, visible list, main reference and subject directions for one cast member, one prop and the environment.
- Both reported responses pass the app's recovery preview on a copy of the workspace, with no provider request.
- Verification: typecheck; `npm test` 1311 pass, 5 skipped, 0 fail. Not run: browser suite (no client changes), live provider request.

## Narration fit: edit narration (branch feature/narration-edit, stacked on feature/narration-fit)

- **Edit narration** on each spoken line: change the words, **Regenerate**, listen, then **Use this** or **Reject**. **Use the script's words again** brings back the earlier words and recording.
- Edited words belong to the line's voice and captions only. The approved plan is not written to, so the script, artwork and other lines are unchanged.
- Tests: `tests/narration-edit.test.mjs`, `tests/browser-narration-edit.mjs`.
- Verified on a copy of a real project with the ZONOS3-Mini cloned voice: a line was regenerated in about 10 s, used, then fitted into its 3 s shot with Fix all. One of the takes came out much longer than its words; regenerating is the remedy.

## Narration fit: trim and speed (branch feature/narration-fit)

- **Fix all Too Long lines** in the synchronization report: cuts measured dead air around each line first, then speeds up by 1.15x at most (same pitch). A line that needs more is left untouched and named.
- **Trim and speed** on each spoken line: start, end, speed 0.9x–1.3x, listen first, warning when the cut reaches into the voice, **Back to original**.
- Each scene has **Cut the dead air from every line** and **Set speed** for all its lines.
- Every adjustment is rendered from the original recording, so adjustments do not stack. Captions and mouth timing move with it; volume and corrected captions are kept.
- Tests: `tests/narration-fit.test.mjs`, `tests/browser-narration-fit.mjs`.
- Verified on a copy of a real project (ZONOS3-Mini narration, 13 lines too long): Fix all fitted 10 in 10 s and named the 3 that need shorter words or a longer shot.

## Story DNA Phase 3: Intelligent Discovery (branch feature/intelligent-discovery, stacked on feature/story-dna-media)

- A new discovery has two modes, **Quick** (unchanged, the default) and **Intelligent**: genre, six creative directions, optional Story DNA (up to 3 profiles, Light / Balanced / Strong), 1–6 ideas, length and free instructions. **Discover Stories** opens an ordinary conversation, so refining, saving and Create Project are the existing ones.
- Ideas carry a full `story` object (synopsis, world rules, characters, conflict, foreshadowing, revelation, ending, payoff, strengths, concerns and more). The DNA version used is pinned to the conversation; reference texts are never sent.
- No field is dropped: refinements send the whole story and omitted fields are kept from the previous version; saving, saved edits, restore and Create Project keep everything. An over-large answer is rejected instead of cut. Earlier versions have **Restore this version**.
- Story ideas on a project now hold 40,000 characters (was 8,000), and script planning reads the whole idea (was the first 3,600 characters). A story over 40,000 is reported, not shortened.
- Tests: `tests/intelligent-discovery.test.mjs`, `tests/browser-intelligent-discovery.mjs`.
- Verified with real requests (Codex gpt-6-luna medium, DNA built from the user's 10 transcripts): three ideas in 37 s; **Change ending** took 18 s, changed ending, payoff, strengths and concerns and left the other 14 story fields identical.

## Story DNA Phase 2b: video and audio references (branch feature/story-dna-media, stacked on feature/story-dna-text)

- A Story DNA profile takes MP4, MOV, WebM, MP3, WAV and M4A files. The person picks English or Filipino; the file is checked, stored once by fingerprint and transcribed on this computer with the existing whisper.cpp recognizer, one file at a time under the heavy-job lock.
- Transcripts have timed lines, can be corrected, retried or cancelled, and are cached by file + language + model. Transcribing again never replaces corrections without an explicit choice. The file can be deleted while the transcript stays.
- Without the speech model the dialog shows the size, source, licence and a Download button (the existing installer). Nothing downloads on its own.
- Also: Saved Stories can be added as references, and a ready profile has **Read all again**.
- New tables `dna_media`, `dna_transcripts`; files in `workspace/story-dna/`. Tests: `tests/story-dna-media.test.mjs`, `tests/browser-story-dna-media.mjs`.
- Verified on the Mac (M1, 16 GB) with ggml-small.bin (sha256 1be3a9b2…987b, installed with the user's approval): an 86 s English video made with `say` transcribed in 56 s, 1.9% word error against the source text. Filipino accuracy on real speech and Windows are not verified.

## Story DNA Phase 2a: profiles from text references (branch feature/story-dna-text)

- Story Discovery has a **Story DNA** view. Create a profile, add references by pasting text or choosing .txt/.md files (a file with `## ` headings can be added as one reference per story), then **Build DNA**.
- Building is confirmed first (route, how many references are sent, how many requests). Each reference is read once and cached by its text; a final request combines the readings into a numbered version. No automatic retry or fallback; a usage limit stops the job; a result is not applied if the references changed while it ran.
- References can be corrected (original kept), left out or removed. DNA can be edited; every edit and restore is a new version. Profiles can be renamed, duplicated, archived and deleted.
- The combining prompt puts premise scale first, the fix from the Phase 1 experiment (DNA had made ideas smaller).
- New additive `dna_*` tables, database backed up before they are first created. Server: `app/server/story-dna/`; tests: `tests/story-dna.test.mjs`, `tests/browser-story-dna.mjs`.
- Verified with a real run in a throwaway data folder: 10 transcripts, Codex gpt-6-luna medium, 11 requests, 192 s, 117k tokens in, 7.6k out.
- Not included: video/audio upload and transcription (Phase 2b), and using a profile when generating ideas (Phase 3).

## Audio & Effects readability and narration Regenerate (2026-12-16)

- Each cue card shows **Scene N · Shot N** first, then the words, a bar showing how the recording fits its planned time, and the details as chips. Ready and Too long have their own colors. Sections have icons.
- The Generate narration card has **Regenerate** for this shot, this scene or the whole project. It asks first, includes lines that already play the voice, and the new takes wait for review while the current recordings keep playing. Lines already waiting for review are skipped.
- Tests: `tests/voice-clone-video.test.mjs`, `tests/browser-voice-clone-video.mjs` (1280, 390, 320 px).

## Approve all narration lines, including the ones that run long (2026-12-16)

- The review list in Audio & Effects has **Approve all N**. When some lines run longer than their time it asks first, saying how many and that export waits until they are fixed. **Approve all N that fit** stays. Test: `tests/browser-voice-clone-video.mjs` (1280, 390, 320 px).

## Voice clone redesign, Phase 5: the Audio Production workspace (2026-12-16)

Branch `feature/voice-clone-workspace`. Client only; no server or data changes.

- Audio Production has five sections: **Overview**, **My Voices**, **Narration Studio**, **Audio Library**, **Settings**. It opens on Overview, with four starting actions and any unfinished voice.
- Music mixing is a view of Narration Studio, voice samples are a view of Audio Library, and the voice engine, local resources and computer check are under Settings.
- A voice card shows its engine, languages and current version.
- On a computer that cannot run the voice engine, Overview says which tools still work, and cloning and narrating a script are disabled with the reason.
- Tests: `tests/browser-audio-workspace.mjs` (every earlier tool reachable, no sideways scrolling at 1280, 768, 390 and 320 px, Windows state). Existing browser tests only had their navigation retargeted. The Windows state is tested by simulating the platform; it has not been run on a Windows machine.

## Voice clone redesign, Phase 4: voice overrides and version upgrade (2026-12-16)

Branch `feature/voice-clone-overrides`.

- A voice can be set for one line, a shot, a scene, or as the video's default. Priority: line, shot, scene, character or narrator, then the video's default. Each line shows which voice it speaks in and why, and an override can be removed.
- Lines in different voices are still spoken in one engine load per job. Overrides count as uses of a voice and block deleting it.
- **Upgrade Voice Version** appears when a newer version of a voice the video uses is approved. It moves the narrator, characters and overrides to the new version and changes no approved line. It waits while lines made with the older version are waiting for review.
- **Experimental:** a Filipino video can be narrated in a cloned voice, spoken as Tagalog. Cebuano and Taglish are not offered.
- Verified on this Mac with ZONOS3-Mini and synthetic speakers: a 32 s export with two cloned voices, and a Tagalog sentence (6.7 s of audio in 9 s). Tagalog pronunciation has not been judged by a listener. Tests: `tests/voice-clone-overrides.test.mjs`, `tests/browser-voice-clone-overrides.mjs` (1280, 390, 320 px).

## Voice clone redesign, Phase 3: a cloned voice narrates a video (2026-12-16)

Branch `feature/voice-clone-video`.

- An approved cloned voice is offered by name under **My cloned voices** in Audio & Effects, and **Use in Video Production** on a My Voices card makes it a video's narrator. Unapproved, archived and revoked voices cannot be newly chosen; the version a video already uses stays valid.
- **Generate narration**: This shot, This scene, Whole project, Missing only. Lines that already play this voice or wait for review are skipped. All lines of a job are spoken in one engine load, under the existing heavy-job lock, with universal progress and cancel. Lines finished before a cancel or failure are kept.
- Every generated line waits for review beside what the video plays now: Approve, Reject, or Approve all that fit. A take longer than its line is flagged with the seconds over and kept at full length.
- After permission is revoked, approved audio keeps playing and is marked; no new lines are offered.
- Verified on this Mac with ZONOS3-Mini and a synthetic speaker (macOS voice Daniel): clone, 4 lines in 8 s, approve, export of a 32 s 720p MP4 with the speech at each shot start. Tests: `tests/voice-clone-video.test.mjs`, `tests/browser-voice-clone-video.mjs` (1280, 390, 320 px).
- Not done here: per-character/scene/shot/line voices, upgrading a video to a newer voice version, Tagalog (Phase 4).

## Voice clone redesign, Phase 2 — guided clone (2026-12-16)

- The Voices tab opens on My Voices. Clone a voice is one flow: Upload (WAV, MP3, M4A or a video), Sample (a suggested part or your own, with the permission confirmation), Test voice, Approve voice (Sounds right). No other tab is needed.
- A clone in progress survives closing the page or the app and resumes at the same step. An unfinished voice cannot be selected for narration. Improve voice runs the same flow for a new version and leaves the approved one working.
- One-click approval needs a completed test; ratings are optional, and a rating that marks a fault still blocks it. Manual profiles, versions, ratings, approve with a reason, revoke and dependencies are under Voice Details and All voice settings.
- Verified once with the real ZONOS3-Mini on this Mac, from a computer-generated speaker: three test sentences in about 10 seconds, then approved.
- Not in this phase: selecting a cloned voice in Audio & Effects (3), overrides and Upgrade Voice Version (4), workspace redesign (5).

## Voice clone redesign, Phase 1 — safeguards (2026-12-16)

- Approved speech belongs to what a cue says, not to the voice selected now. Changing the narrator, pace or pauses leaves it playing, previewing and exporting. A later take waits to be approved; a take in a cloned voice always waits, also the first one. Rejected takes go to the cue's history and can be restored.
- Narration Studio: spoken sentences wait to be heard and approved. Speaking a sentence again, editing the text, changing the voice or changing the language deletes no audio; earlier clips are under Earlier audio and go only with the narration.
- A voice version that was approved keeps speaking for whatever chose it after a newer version is approved or the voice is archived. Permission for a voice can be revoked: nothing new is made with it, approved audio is untouched.
- A voice cannot be deleted while a video, take, narration or running job depends on it, and a clip a narration holds cannot be deleted from the library. View dependencies shows the same list that blocks deletion.
- Existing recordings and sentences count as approved. Additive schema changes; the database is copied once to `wanderer.sqlite.before-voice-safeguards` first.
- Not in this phase: the guided clone wizard (2), selecting a cloned voice in Audio & Effects (3), overrides and Upgrade Voice Version (4), workspace redesign (5).

## Audio Production — Tagalog narration, experimental (2026-12-16)

- Each narration has a Language choice: English (default) or Tagalog (experimental). Tagalog uses ZONOS3-Mini's own Tagalog mode with the same approved voice. Changing the language of a spoken narration asks first and speaks it again.
- Experimental means exactly that: no quality is claimed until a person has listened. Taglish and Cebuano are not offered, and Malay is not used as a substitute. Voice testing and approval stay in English.

## Audio Production — tabs, samples, and a higher memory limit (2026-12-16)

- The page is split into six tabs in the order the work is done: Recordings, Samples, Voices, Narration, Mix music, Setup (engine, local resources, computer check). Tabs stay mounted, so uploads and jobs carry on.
- Suggested samples are folded away under a toggle on each recording. A new Samples tab lists every saved sample with what it was cut from and which voices use it.
- Adding a voice version groups the choices into saved samples and whole recordings, each with a player, and says what to do when there are no samples yet.
- At the person's request the memory guard now allows 2 GB of swap growth before it stops the voice engine (was 512 MB). Critical memory pressure, sustained warning pressure and the time limit still stop it.

## Audio Production — voice engine found automatically, or downloaded on request (2026-12-16)

- **Found automatically:** when no engine folder was chosen, WanderHub looks in its own data folder and in `voice-lab` for a complete ZONOS3-Mini (the three model files at their known sizes plus its Python) and uses it. A folder the person chose always wins; Disconnect stays disconnected until "Find it on this Mac" is pressed.
- **Download button:** when none is found, the Voice engine card offers "Download voice engine". It first says what will be fetched, from where, how big it is and which folder it goes into, and starts only on "Start download". It clones ZONOS3-Mini at the tested commit, installs Python 3.12 and the packages from that commit's lock file with uv into the same folder, and downloads the three model files, each checked against its SHA-256. One tracked job under the heavy-job lock, with progress and Cancel; a retry continues with what is there. If git or uv is missing the button is disabled and says what to install.
- Real checks on this Mac: the existing engine in `voice-lab` was found and reported ready with no typing; the size and SHA-256 that Hugging Face publishes for all three files match the pinned values.
- **Deleting a video keeps its audio:** the WAV extracted from a video, and any samples cut from it, stay in the library when the video is deleted. The delete confirmation says so.
- **Not run:** a complete real download and install (several GB) has not been performed; the steps are tested with stand-ins for git, uv and the server.

## Audio Production — page redesign, voice management and downloads (2026-12-16)

No new engine, download, paid API or visual generation.

- **Page:** Audio Production uses the whole width. A banner with the totals (voice profiles, approved, archived, library files, jobs), a section bar (Library, Voices, Narration and mixing, This computer) and four sections: the library with its recordings in two or three columns on a wide screen, voices beside the engine, narration beside mixing, and the local resources beside the computer check. One column below 1100 px. Checked at 1600, 900, 390 and 320 px with no sideways scrolling.
- **Voice profiles:** rename, archive, **restore** an archived one, and **delete for good**. Delete asks first, names what goes (the profile, its versions and permission records) and what stays (recordings, samples and test clips stay in the library). It is refused with the narration names when a narration still uses the voice. Models and engine files are never touched.
- **Downloads:** any ready library file (recordings, extracted audio, samples' sources, generated clips, enhanced copies and mixes) under its own name; each generated test clip; a narration's script as text (the whole narration was already downloadable); a voice's permission and test record as JSON; and the computer report as text. Text files are made in the page; nothing is sent anywhere.
- Checks: unit 5 new tests (rename, restore, delete, delete refused while used, download header); browser test `browser-audio-redesign.mjs` (4 widths, download, rename, archive, restore, delete with Keep, report download).
- Not done: no bulk download as one archive, no undo for a deleted profile, no drag and drop reordering, no change to what the engine can do.

## Audio Production — Phase 11: Cross-platform validation and final documents (2026-12-16)

Looking, not assuming. No new engine, download, paid API or visual generation.

- **This computer:** Audio Production → This computer → Check this computer lists FFmpeg and FFprobe (found, version), which features work (recordings and reference samples, enhanced copies, mixing, narration and dialogue, using audio in a video, optional cue placement), which need setup and which are not available, each with a plain reason. A feature that needs an FFmpeg filter this FFmpeg lacks (loudnorm, sidechaincompress, concat and so on) is reported as unavailable by name while the others keep working. Low disk space and low memory are warned about. It says whether this kind of computer is the one that was tested, shows speed and memory measured from the real voice clips made here, and gives a plain-text report to copy that names no folders or user names.
- **Honest platform reporting:** tested by the author: macOS on Apple silicon (M1, 16 GB, macOS 26). Not tested: Windows, Linux, Macs with an Intel processor. On those the voice engine is reported unavailable with its reason, and every other feature is marked as expected to work but not verified.
- **Windows CI:** a new "Audio Production tests" step runs the unit tests that do not need the engine on GitHub's Windows runner (soft-failing like the external audio step). Tests that use the shell-script stand-in engine skip on Windows. The step has not been seen to run yet, because it only runs once this pull request is on GitHub.
- **Real check on this Mac:** the report ran in 0.03 s with the real engine connected. It first reported enhancement, mixing and narration as unavailable although they work here: the FFmpeg 9.1 filter list has two flag columns, not three. That was a real bug the stand-in tests could not catch; the parser now reads both formats (tested) and the real report shows every feature working.
- **Final document:** `docs/AUDIO-PRODUCTION.md` lists every phase, the rules the program keeps (consent, synthetic labelling, languages, no silent actions, safety, originals never changed), what is verified and what is not, and the known limits.
- Not done: no Windows or Linux run by a person; no automatic remedy for a missing FFmpeg (it says what to install); no speed benchmark beyond what real clips measured.

## Audio Production — Phase 10: Music bed and mixing (2026-12-16)

Local ffmpeg only. WanderHub does not supply, download or generate music: the person brings a music file of their own. No new engine, no paid API, nothing visual.

- **Mix with music:** choose a voice (a recording, narration or enhanced copy) and a music file from the library, and settings: music level under the voice (default −20 dB, −40 to 0), fade in (1 s) and fade out (2 s), music kept after the voice ends (2 s), and lowering the music while the voice speaks (on). Short music loops to fit; the result is a stereo 44.1 kHz WAV up to 30 minutes, brought to −16 LUFS with peaks under −1.5 dB (measured before and after).
- **Ducking:** a side-chain compressor listens to the voice and steps the music down while it speaks (8:1, 15 ms attack, 350 ms release). Tested by measuring the music's pitch: with ducking at least 3 dB quieter while the voice speaks than after, without it at one level.
- **Permission:** a mix cannot be made until the person confirms they may use the music, with a statement of at least 10 characters. It is saved with the time next to the mix and shown on it. It is a declared permission; WanderHub cannot check it.
- **Honesty:** the voice and music files are never changed; the mix is a new library file labelled Mix, or Mix, AI voice when the voice is synthetic (kept through enhanced copies and mixes). A mix is removed with its voice, the music stays. One mix at a time with progress and Cancel.
- The mix works in video projects like any library WAV (Phase 7).
- Real check through the app: the real 15 s Phase 6 narration with a plain generated three-note tone as the bed (no real music was available): completed in 2.0 s, 16.97 s long (15.0 s voice plus the 2 s tail), −16.2 LUFS, peak −4.1 dB, stereo.
- Not done: no real music, no music library or music generation, no EQ or reverb, no more than one music bed, no fades timed to the script, no per-scene mixing inside a video (use the existing project sound levels), and no judging of how it sounds. English only.

## Audio Production — Phase 9: Dialogue (2026-12-16)

Uses the same engine, approved voices and Narration Studio. No new engine, download, paid API or visual generation.

- **Scenes with several speakers:** a narration can be marked "This script has several speakers". A line starting with `Name:` sets the speaker; a line without a name continues the last speaker, starting with "Narrator". Plain narrations are never read as dialogue, so "Note: this is…" stays ordinary text. Up to 6 speakers and the same 6,000 character / 40 sentence limits.
- **A voice for each speaker:** the narration's main voice is the default; each speaker can be given another approved voice, and the page warns when everyone still shares one. Only approved, unarchived voices can be chosen. Changing a speaker's voice speaks only that speaker's sentences again; editing text keeps the audio of every unchanged line (matched by speaker and words).
- **One job, several voices:** the engine worker now takes a reference voice per sentence and reads each reference once, so a whole scene is still one tracked job in one worker process with the same lock, memory guard and Cancel. The joined clip pauses 0.35 s between sentences of one speaker, 0.6 s when the speaker changes, and 0.8 s between paragraphs.
- Real run through the app (temporary instance, machine lock on, the user's .mov): two voices made from two different 20 s samples of the user's own voice, a four-line scene (Narrator and Ben in voice A, Anna in voice B) in one job of 11.6 s to a 10.3 s joined clip; the worker reported the reference each line used and every line used its speaker's own sample. Quality was not judged by software. One earlier attempt was stopped by the memory guard (swap grew over 512 MB; this Mac's swap is about 4.1 of 5.1 GB used) before any line was finished, with nothing kept, which is the guard working; the retry completed. No worker left running.
- Not done: no different languages per speaker, no per-line emotion or pace, no overlap or interruption between speakers, no automatic speaker detection, and the two voices in the real run were both the user's own voice, so how well the engine keeps clearly different people apart is not tested. English only.

## Audio Production — Phase 8: Library management and enhancement (2026-12-16)

Local processing with ffmpeg only. No new engine, no download, no paid API, nothing visual.

- **Library tools:** every file can be renamed (1 to 200 characters) and given a note (up to 500), is searchable by name and note, can be filtered (everything, my recordings and videos, AI-generated, enhanced copies), and says where it is used (video projects and narrations). Renaming never changes bytes, measurements or links.
- **Enhanced copies:** three presets, each a new file next to the original: "Level only" (loudness to −16 LUFS with peaks under −1.5 dB), "Remove rumble and level" (adds a 70 Hz high-pass), "Remove rumble, even out and level" (adds a gentle 2.5:1 compressor above −21 dB). Done in four ffmpeg passes (measure the original, measure the effect, apply with the measured values, measure the result), as one tracked job with progress and Cancel. The loudness before and after is measured, not assumed, and shown on the copy together with the steps. The original is never changed. One enhancement of a file at a time; the same preset is not made twice; a copy cannot be enhanced again, so copies never pile up.
- **Honesty rules:** it does not remove noise, change the voice or remove any watermark, and a copy of an AI voice stays marked "AI voice" (synthetic) all the way. Deleting an original deletes its copies; deleting a copy leaves the original.
- Real check through the app on the real Phase 6 narration (uploaded as an ordinary recording, so it shows as a recording, not synthetic): measured −17.7 LUFS, peak −1.8 dB before; −16.6 (clean) and −16.2 (smooth) after, peak −1.5 dB; 1.2 s each; length unchanged at 14.97 s. This voice was already near speech level, so the change is about 1 dB. Level and rumble processing cannot fix an artificial or uneven sound, and it does not make the cloned voice sound more like you: that depends on the reference sample and the engine, not on this phase.
- Not done: noise removal, de-essing, EQ matching, restoration of the voice, batch enhancement, and automatic enhancement before a narration is joined. English only.

## Audio Production — Phase 7: Video Production integration (2026-12-16)

Reuses the existing project recording pipeline (analysis, windows, alignment, captions). No new engine, no download, no paid API, nothing visual.

- **Use a library recording in a video:** the "Upload a whole recording" card in the scene editor now has "Or use audio from Audio Production". It lists ready WAV and MP3 files from the library (generated narrations first; reference samples are left out) and copies the chosen one into the project as a recording, for the whole project or chosen scenes, exactly like an upload: same duplicate check (409 if the same file is already in the project), same 128 MB and 3 hour limits, same analysis and the same windows, alignment and caption timing afterwards. The recording shows a "From Audio Production" label and the project keeps its own byte-for-byte copy; deleting or changing the library file later never changes a video.
- **Reuse across projects:** the same library recording or narration can be used in any number of projects, each with its own copy.
- Refused plainly: an unknown file, a file that is not finished, video files and formats other than WAV or MP3 (the library keeps those; use the audio extracted from a video instead if it is a WAV).
- **Real check:** the real 15 s narration made in Phase 6 (the user's cloned voice, 4 sentences) went library to project to analysis through the app: ready, 14.97 s, 4 silences found, no clipping, library link recorded.
- Not done: no one-click "narrate this scene" from the video's script (the narration text is written in Narration Studio), no automatic placement of narration in cues (use the existing window suggestions and alignment), the scene editor itself already scrolls sideways at 320 px (not changed here; the new control was checked at 1280 and 390 px). English only.

## Audio Production — Phase 6: Narration Studio (2026-12-16)

Uses the Phase 4 engine and an approved Phase 5 voice only. No download, no paid API, no new engine, nothing visual.

- **Narrations:** a title, an approved English voice version and a script of up to 6,000 characters and 40 sentences. The text is split into sentences that remember their paragraph (abbreviations such as "Mr." do not end a sentence; a sentence over 300 characters is cut at spaces). Only an approved version can narrate; an archived voice cannot.
- **Speaking:** "Speak the narration" is one global job "Narrating" in one worker process, with a step per sentence and a joining step. Each sentence is kept as a library clip labelled Generated by AI (engine version, seed, text). The clips are then joined with ffmpeg into one 44.1 kHz mono WAV, with a 0.35 s pause after a sentence and 0.8 s between paragraphs, and saved as a "Narration: title" clip you can play and download.
- **Edit and redo:** changing the text keeps the audio of every sentence whose words did not change; only new or changed sentences are spoken and the whole is joined again. Any sentence can be spoken again alone with a new random seed. Changing the voice speaks everything again. If the engine stops part-way (cancel, memory guard, crash) the finished sentences are kept and the next run speaks only the rest; if only the joining failed, it joins again without the engine.
- **Safety unchanged:** same heavy-job lock, memory guard and cancel as Phase 4; one voice job at a time; deleting a narration removes its clips and joined file only, never the voice, its samples or any model.
- Real run through the app (temporary instance, machine lock on, the user's .mov, 19.7 s sample, voice approved with a written reason because no rating was entered): 4 sentences in 2 paragraphs in 9.6 s to a 15.0 s joined narration; one sentence spoken again in 6.5 s with the other three kept. The first attempt of the run was stopped by the memory guard after one sentence (swap grew over 512 MB; this Mac's swap was 3.6 of 4 GB used), which is the guard and the keep-the-finished-sentences rule working as designed; the retry completed. No worker left running. Quality was not judged by software: listen to the files.
- Not done: no loudness matching or music (Phase 10), no per-sentence pause control, no pronunciation fixes, no scene attachment (Phase 7), English only, Windows. Very long scripts must be split into several narrations.

## Audio Production — Phase 5: Voice testing and approval (2026-12-16)

Uses the Phase 4 engine only. No download, no paid API, no new engine, nothing visual.

- **Test a voice version:** "Speak N test sentences" speaks up to six sentences (default script of five, edited in the page, up to 400 characters each, English only) in the version's reference voice, as one global job "Testing voice" in one worker process, with a step per sentence. Every finished sentence is kept as a library clip labelled Generated by AI, tied to the version and the batch, with engine version, seed, text and timings. If a sentence fails, the finished ones are kept and the job says "Only 1 of 3 sentences were finished". A version that was never completed stays a draft; a completed test marks it tested.
- **Listen and rate:** each test clip plays beside the original reference. A person gives naturalness and similarity from 1 to 5 and an optional note; a rating can be redone. Self-check clips and non-test files cannot be rated. Nothing is scored by software: no similarity metric is claimed.
- **Approval gate:** a version is approved only if it was tested, at least 3 clips are rated, none was rated 1, and both averages are 3.5 or more. Otherwise approval is refused with the reasons. "Approve anyway" needs a written reason of 10 to 300 characters, which is saved with the approval and shown on the version. Approving retires the previously approved version of that profile.
- **Voices page:** profiles, adding a version (choose samples, the first is the reference; permission statement and confirmation, saved with the time), testing, rating and approving all happen on the Audio Production page, at 1280, 390 and 320 px.
- The Phase 1 approval test changed on purpose: approving a version that was never tested now needs a reason.
- Real run through the app (temporary instance, machine lock on, the user's own .mov, a 19.7 s sample): five sentences in 14.6 s in one job, load 5.1 s, 4 to 7 s clips, real-time factor 0.19 to 0.33, MLX peak 2.6 GB, no worker left, version tested, approval refused before any rating. The five clips were not judged by software and no rating was entered: listening and approving is the user's decision.
- Not done: the engine still has no raw-reference or accent adapter, a retest of a version replaces nothing (old clips stay until deleted with their reference), no comparison of two versions, English only, Windows. Narration (long text) is Phase 6.

## Audio Production — Phase 4: Engine integration (2026-12-16)

Optional local engine only. No download, no copy, no paid API, no network. It does not authorise ComfyUI or any visual generation.

- ZONOS3-Mini (MLX) is connected by pointing WanderHub at a folder that already holds it (`gguf/` with three model files, `src/.venv`). WanderHub checks the file sizes and the Python, remembers the folder, and never downloads or copies anything. Set it with the Engine folder field or `WANDERHUB_ZONOS3_DIR`. Unsupported on anything but a Mac with Apple silicon, and says so.
- One worker process per job (`zonos3-worker.py`, in the repo, offline, atomic file writes). The model loads when a job starts and is unloaded when the process exits, so no model stays in memory. The worker gets a minimal environment, never the app's keys.
- Safety: the job takes the machine's heavy-job lock (refused with a plain message if another heavy job holds it), heartbeats it, and releases it on every exit. A guard stops the worker on critical memory pressure, sustained warning pressure, swap growing 512 MB past its start, or the time limit; Cancel stops it with SIGTERM then SIGKILL. All five paths were tested: success, cancel, memory stop, crash, finished-without-a-file.
- A "Speak a test" check speaks a chosen sentence (up to 400 characters, English) in the voice of a chosen sample or recording. It is a global job with stages and real progress, and saves the clip in the library labelled Generated by AI, with the engine and version, text, seed, reference, timings and memory peak. Generated clips are not analysed as recordings, and go when their reference is deleted.
- Languages: only English is called checked. Tagalog is listed as not yet checked, and Cebuano and Taglish are not offered.
- Real run through the app on a temporary instance with the machine lock on, using the user's own .mov: load 5.1 s, a 5.5 s clip at 44.1 kHz in 1.8 s of speaking (real-time factor 0.33), MLX peak 2.6 GB, whole job 10.1 s, no worker left running, lock released. Engine commit 77a3bafdeb2e, the one chosen in Phase 0.1.
- Not done: hashes are not re-checked by the app (sizes only; the three files were hashed once by hand against Hugging Face). Long texts, more than one clip per job, accent and steering adapters, raw-reference mode and Windows are not covered. Quality is not judged here: listen to the clip. Voice testing and approval is Phase 5.

## Audio Production — Phase 3: Analysis (2026-12-16)

Optional local tools only. FFmpeg and plain arithmetic: no model, no download, no network.

- Every audio file in the library is analysed automatically after upload (for a video, its extracted audio). `POST /api/audio-production/library/:id/analyse` runs it again. It is a global job with three measured steps (levels, sound, samples), cancellable, one at a time.
- Result: quality (good, usable, poor) with plain-language warnings (no sound, too little sound, clipping, very quiet, background noise, low sample rate), the stretches of sound, voice level, noise reading, a waveform outline and up to 8 suggested reference-sample windows of 5 to 25 seconds, cut in pauses and skipping clipped passages.
- Honest limit: "sound" means louder than the pauses around it. Nothing recognises words or voices, so music or a second speaker counts. The page says so and asks that only the person being cloned speaks in the parts kept. Continuous speech with no pauses reports no noise reading rather than a guess.
- Reference samples: `POST /library/:id/samples` cuts a chosen window (3 to 60 s) into its own WAV in the library, recording its recording and window. The recording is only read. A sample can be a voice profile source; a recording or sample used by a voice profile cannot be deleted. Deleting a recording removes its extracted audio and samples, and stops any analysis still measuring them.
- Page: quality card, waveform with sound and suggested parts marked, play each suggestion on its own, save it, choose a part by hand, play and delete saved samples.
- Real check on the user's own 95.7 s recording (temporary instance): 76.5 s of sound in 32 stretches, voice level -20.6 dB, noise 17.4 dB below the voice (a warning: a quieter room would help), no clipping, 5 suggested parts of 7 to 23 s; one saved as a 19.7 s, 3.5 MB sample. The analysis result matches what the ZONOS3 audition found: usable, not studio clean.
- Not done: engines and voice testing (Phases 4 and 5). Thresholds (20 dB noise, -36 dB level, 20 s of sound) are first values, checked on synthetic audio and this one recording. Hour-long files not measured. Windows not run.

## Audio Production — Phase 2: Upload (2026-12-16)

Optional local tools only. No engine, no model download, no network. Files stay on this computer.

- Library: `POST /api/audio-production/library` takes one audio file (WAV, MP3, M4A, FLAC, OGG) or one video (MP4, MOV, WebM). The server reads the first bytes to decide what it is; the browser's label is only a hint. Files are saved untouched under a random name as global assets, with a SHA-256, so the same file twice is refused.
- Limits, all configurable (`GET/PUT /api/audio-production/limits`, bounded): audio 256 MB, video 1 GB, 30 minutes. Oversized files are stopped before sending in the page and again by the server as soon as the file type is known. Free disk space is checked first (twice the file plus 64 MB). A video with no audio track is refused.
- A video keeps its original. Its audio is extracted as a separate 16-bit WAV that records which video it came from (stereo at most). Extraction runs one at a time, can be cancelled, and a video or its audio cannot be deleted while a voice profile uses it. Deleting a video removes its extracted audio.
- Progress: the upload and the extraction are global jobs (`scope='global'`, no scene) with real progress, shown in the page and in Jobs. A stopped upload leaves no file and a cancelled job.
- Page: Recordings and videos panel with a file picker, upload progress with cancel, a list with a player for audio, extraction progress, delete with confirmation, and an Upload limits form.
- Checked with the user's own 95.7 s, 7.2 MB .mov on a temporary instance: stored in 0.1 s, audio extracted as a 16.9 MB 44.1 kHz stereo WAV, both jobs completed at 100%. The live app was not touched.
- Not done: analysis (levels, silence, clipping, noise), speaker or sample selection, engines (Phases 3 to 5). Large-file behaviour (hundreds of MB) was not measured. Windows not run.

## Audio Production — Phase 1: Foundation (2026-12-16)

Authorised scope: optional local audio engines only. No mandatory paid API or GPU, no ComfyUI or visual generation. No engine is connected in this phase.

- Database: jobs gain a scope (`scene` or `global`; global jobs need no scene). Assets gain an owner (`linked`, `global`, `retained`). Both are detected by table structure, not by `PRAGMA user_version`, because version 6 belongs to retire-generation. An old database keeps every job, notice and asset id, and a second start changes nothing.
- All 12 `INSERT INTO jobs` sites now name their columns. Removing a project marks its kept assets `retained`.
- Voice profiles: `voice_profiles` and `voice_profile_versions` with engine, settings, library source files and a server-stamped consent record (statement, time, record version 1). Consent is declared permission, not verified identity. Approving a version retires the previous approved one.
- API: `GET /api/audio-production` (counts and local resources, starts nothing), profiles list, create, archive, add version, approve.
- UI: an "Audio Production" navigation item and page with an overview, Local Resources (whisper.cpp state; voice engines shown as not connected) and a voice profile list.
- Not done: upload, analysis, engine integration, voice testing, narration, video integration (Phases 2 to 7). Global jobs have a table and counts but no producer yet, so no job progress is wired in this phase. Windows not run.

## Scene Production V3 — Phase 8: verification (2026-12-15)

Run on the final tree on macOS (this Mac), with temporary data and stand-in AI providers.

- Typecheck and build pass. Unit: 933 tests, 930 pass, 0 fail, 3 skipped. Browser: 116 of 116.
- New acceptance test `tests/browser-v3-acceptance.mjs`: a 12 s film with recorded tones, muted ambience, two caption styles, a corrected caption and a camera pan, exported natively.
  - Preview against export: mean difference 2.8–3.4 of 255 at four times. Caption boxes agree within one pixel at 320×180.
  - Sound returns at each shot start (within 0.15 s); the subtitle file carries the corrected line.
  - A later style change asks only that shot for review; the approved version is retained; settings survive a restart.
  - A database without the two caption tables gains them and keeps its shots and recordings.
  - No sideways scrolling at 375, 768, 1024 and 1440 px in the three editor tabs and Scene Preview.
- Measured here once: 12 s export at 720p30 in 25 s; scene preview ready in under 0.1 s. Not a benchmark.
- Not verified: real artwork and speech, local voice generation (Flite cannot speak these lines on this Mac), the user's own projects, other machines. The export's font size differs from the smaller preview by about 1% through rounding.

## Scene Production V3 — Phase 7: Scene Preview review (2026-12-15)

- Playback scope is a clear choice: this shot, the whole scene or all scenes.
- Each shot has one review card: camera setting and movement confirmation, audio readiness, effects, captions, its blocker, a fix button for that blocker, and links to Scene References, Scene Keyframes, Scene Editor and Creative Studio.
- Nothing is approved automatically; approval still needs a current preview. Approved scene versions are retained as before.

## Scene Production V3 — Phase 6: Captions (2026-12-15)

- Six presets, size, position, enable/disable and advanced colour, background, outline and shadow, inherited Project → Scene → Shot with reset to inherited.
- Caption text and timing can be corrected per recording; the approved script is never rewritten. Without a recording the timing is shown as estimated and is not editable.
- Preview and native export draw captions with the same code (`app/shared/caption-look.ts`). Untouched projects compile and export as before; a style changes a shot's fingerprint, so approval is needed again, and versions already approved keep their look.
- The export's size and position now apply only to shots without a caption style of their own.
- Audited leading-trim and video-window caption sync: both are correct since the imported-video fix; a test now covers them.
- New additive tables: `caption_styles`, `caption_edits`, with revision checks.

## Scene Production V3 — Phase 5: Audio & Effects (2026-12-15)

- The tab has six compact groups: Narration, Character Dialogue, Ambience, Sound Effects, Scene Music, Visual Effects. No multitrack; cue timing is folded away.
- Each cue shows its approved words, readiness, voice language, timing and recording, with upload onto the cue, volume, mute (not for speech), history and Copy Audio Prompt. Local speech is offered only where an engine exists.
- Visual effects list only planned effects the renderer draws, with enabled, intensity and reset. Sound effects are added in the shot plan; project music stays in Video Production.
- Playing any one recording pauses the preview and other recordings.
- Fixed: a finished audio job did not refresh the page, so a new recording could stay "Not prepared".

## Scene Production V3 — Phase 4: Motion & Animation (2026-12-15)

- The tab names the shot, its actual motion source and planned movement, with nine camera presets and a 0–200% intensity (100% is planned).
- Presets map to the existing camera adjustment; no new camera engine. A choice previews on the shared player and sends nothing until saved.
- Reset to planned removes the adjustment. An imported full-shot video keeps its own movement, so camera settings are not offered for it.
- Motion review and approval are in the tab as well as in Scene Keyframes. Exact timing, speed, easing and the timeline are under Advanced motion settings.
- The repeated keyframe strip is gone. A refreshed preview now keeps the playhead.

## Scene Production V3 — Phase 3: shared preview and compact keyframes (2026-12-15)

- Scene Keyframes and Scene Editor use one preview and keyframe workspace for a shot, a scene or all scenes; the player stays when moving between the two.
- Display Layout: 4:8 (default), 6:6, 8:4 and 12:0. Remembered, shared by both, and it only restyles: no reload, request or playback reset.
- Compact keyframe rows grouped by shot: status, then Preview, Copy Prompt, Upload and History. A narrow panel folds the last three into one menu.
- Preview opens the picture or video with its status and source. Approve, Prepare, Review look and Add text are in that popup; looking approves nothing.
- The preview says whether it is artwork only, partial or complete, and when it is the approved version.
- Version history moved to the shared dialogs, so it opens from either workspace.
- The gallery below Scene Keyframes is unchanged. Scene Preview, motion, audio and caption tools are later phases.

## Scene Production V3 — Phase 2: four workspaces (2026-12-15)

- Scene References, Scene Keyframes, Scene Editor, Scene Preview. Motion & Animation and Audio & Effects are now tabs in Scene Editor, under one shared preview.
- Changing editor tab keeps the player, playhead, selection and unsaved input and sends no request. The chosen tab is remembered; an old Audio & Effects selection opens the audio tab.
- The Captions & Caption Styles tab only says where captions are chosen today; editing is Phase 6.
- Removed the "Advanced animation tools" menu, which repeated the workspaces.
- Not done here: the shared keyframe panel and Display Layout (Phase 3). The tabs sit under the preview, not yet under a preview and keyframe pair.

## Scene Production V3 — Phase 1: component split (2026-12-15)

- `app/client/sequence-production.tsx` is now only the coordinator. State and actions are in `app/client/scene-production/use-production.ts`; each workspace, player and dialog group is its own file in that folder.
- No behaviour, markup, style, server or data change. Code was moved by line range, not rewritten.
- Not done here: Automatic composition still shares the coordinator, and `use-production.ts` is still large. Phase 2 (four workspaces) has not started.

## Imported video export fixes (2026-12-15)

- Fixed: the kept audio of an interval clip that starts after 0 s was dropped or cut short in export.
- Fixed: trimming a shot in the timeline now trims its full-shot video and moves its interval clips, in preview and export. A trim of a shot with interval clips is taken to the nearest frame.
- Shots without imported video, and untrimmed shots, compile as before; shot approvals are unaffected.
- A timeline with trimmed imported video that was approved earlier stays approved although its video now changes: review it again before exporting.
- Verified: `tests/imported-video-export.test.mjs` (7 tests, three of them real native renders) fails on the previous code and passes now. Not checked: the composed preview in a browser.

## Unified Prompt Engineering V3 — Phase 3 appearance-state resolution

- Added a shared explicit-state resolver. Age/hair facts in the selected state replace only corresponding inherited facts; stable facial features, build, accessories, ethnicity and unaffected clothing remain. Clothing overrides replace the Clothing field only. No selection preserves legacy inputs exactly.
- Native and external reference compilers now consume selected existing `subjectStates`. The unified Copy Prompt appearance selector also resolves the state for Actual ComfyUI Prompt through the authoritative native request path. Reference inspection passes sequence/state IDs into the existing recipe flow and rechecks the choice before compiling.
- Verified: 63 focused unit/integration tests passed; selected-state Actual ComfyUI output matches final workflow payload fields exactly and submitted zero mock generations; 324 native reference snapshots unchanged; typecheck/build/diff checks passed. Existing external prompt browser regression passed at 375/390/430 px.
- Limitations: the native generation inspection dropdown was not independently checked in browser; explicit state references still use the existing candidate/version approval lifecycle; no live/artistic generation or real project mutation. Details: [Phase 3 appearance-state record](docs/PROMPT-ENGINEERING-V3-APPEARANCE-STATE.md). Phase 3 is on `feature/prompt-engineering-v3-phase3`; PR review gate pending.

## Story Discovery — Phase 6 (2026-12-15)

- Upgrade: databases written by `main` and by Phase 1 open with their data intact, and `main` still opens them afterwards.
- Duplicates: the same start, reply or save sent eight times at once happens once.
- Load (300 conversations, one with 101 messages and 606 cards, 300 saved stories): list, search, open and library each under 10 ms on this Mac.
- Accessibility: names, contrast and width checked in light and dark from 320 to 1440 px. Fixed: closing a dialog now returns focus to its button (all app dialogs), a focused button is no longer hidden behind the message box, and replies are announced to screen readers.
- **Not verified:** a real Codex, Claude Code or OpenRouter reply; a real web search; a physical phone; a screen reader.

## Story Discovery — Phase 5 (2026-12-15)

- Create Project on story cards and saved stories prefills the normal creation screen. Nothing is created, generated or approved automatically.
- Research sources arrive unchecked; an unfinished draft is replaced only after asking.
- Corrects the Phase 0 report: unchecked sources do not reach the script request.

## Story Discovery — Phase 4 (2026-12-15)

- Research mode through Claude Code's web search: findings marked Fact, Folklore, Speculation or Unverified, links accepted only when the search returned them, sources on cards and saved stories.
- Other providers say live research is unavailable and offer Copy Discovery Prompt. Imported links are marked "not checked".
- Fixed: on small or short screens the message box was meant to stop being pinned and did not.
- **Unverified:** no real Claude Code search has run. The adapter is tested with a fake SDK stream shaped like the SDK's published types.

## Story Discovery — Phase 3 (2026-12-15)

- Cards: Refine (quick changes or your own words), Save/unsave and Copy. A refined card is a new version.
- Saved Stories: search, filter by genre and type, edit, copy, keep refining, open the source conversation, delete. Stories survive their conversation.
- Checked with a fake provider only, as in Phase 2. Create Project is Phase 5.

## Story Discovery — Phase 2 (2026-12-15)

- Replies arrive as numbered story cards with follow-ups, versions of changed ideas, status, cancel, try again, and notices. Automatic, Brainstorm and Surprise me.
- AI use is confirmed once per conversation and again when the provider or model changes. New "Story Discovery" route in Settings.
- Copy Discovery Prompt and Import AI Response work without a provider ([format](docs/STORY-DISCOVERY-FORMAT.md)).
- Checked with a fake provider only. No live Codex, Claude Code or OpenRouter request was made, so real reply quality and format are unverified.

## Story Discovery — Phase 1 (2026-12-15)

- New top-level tab, "Story Discovery" ("Discover" on narrow screens). Ideas are saved as conversations without any project: new, list, search, rename, delete. Unsent words and the open conversation survive a reload. See [the plan](ROADMAP-STORY-DISCOVERY.md).
- No AI replies yet; the screen says so. No provider request is made.
- Two additive tables. An existing database is backed up once before they are added; `user_version` is unchanged.

## All scenes preview and artwork section (2026-12-15)

- All scenes has the same player and keyframe list as a scene; its motion is built when asked. The Add missing artwork buttons are gone, and Artwork Actions shows approval progress.

## Scene prompt, scene upload and matching layout (2026-12-15)

- A scene is laid out like a shot. Its Artwork Actions copy one interactive prompt for all its shots and upload their pictures, with Upload & Approve All.

## Scene keyframes and faster scene opening (2026-12-15)

- The scene player lists the scene's keyframes beside it, by shot. It shows the pictures at once, adds motion when built, and keeps the result until the page is reloaded or pictures, timing or approvals change.

## Scene preview player (2026-12-15)

- A selected scene has a player that runs all its shots in order. Shots not ready to play show their keyframe pictures; scene sound and music are included only once the whole scene can be previewed.

## Compact keyframe list and simpler shot player (2026-12-15)

- Keyframe rows are shorter, and stay short with wide fonts on narrow phones. The Play, Compare and Difference tabs are gone from the shot player, and its keyframe dots sit on the progress bar in amber.

## Upload progress bar (2026-12-15)

- The batch upload popup shows a progress bar, for uploading and then for approving, with a count and percentage, pinned above its buttons so scrolling does not hide it. Each picture shows whether it is waiting, working, done or failed.

## Copying the whole shot prompt closes the popup (2026-12-15)

- "Copy Entire Prompt" closes the popup and shows a short message that goes away on its own. If copying is refused the popup stays open with the raw text. The single reference copy buttons leave it open.

## Artwork actions for the whole selection (2026-12-15)

- Artwork Actions has "Prepare All Artwork" and "Approve All Artworks"; approving asks first and leaves out pictures marked as needing correction.
- Frame cards no longer show "Generation Evidence" (version history still does).
- "Copy interactive prompt" on a reference card takes its own full row instead of wrapping in half a column.

## Review fixes after the ComfyUI removal (2026-12-15)

- "Copy Missing Reference Prompts (N)" now asks for exactly the N references it counts; the dialog can still be widened.
- An image quality saved while WanderHub generated pictures no longer overrides the production quality target.
- The comparison with the preceding visual state is back, in the version history popup.
- Uploaded versions no longer show an empty "seed" label. Two tests for kept behaviour are restored in `tests/reference-results.test.mjs`.

## ComfyUI removal — Phase 5 (database cleanup) (2026-12-14)

- At its first start the server backs the database up to `workspace/db-backups/`, then in one transaction marks unfinished image jobs interrupted, drops the seven queue and settings tables and sets `user_version` 6. A second start does nothing. Pictures, references, approvals, job history and media files are untouched.
- Rollback: stop the server, copy the backup over `workspace/wanderer.sqlite`, delete `wanderer.sqlite-wal` and `-shm`, and run the previous version.
- Verified: typecheck, build, unit 894 tests (890 pass, 0 fail, 4 skipped for missing local speech voices and a HyperFrames path), `tests/browser.mjs` and 64 of 64 browser tests. Tests cover upgrade, second start, a failed migration leaving the database unchanged, and restore. On a copy of the saved workspace: 87 pictures, 88 assets, 81 jobs, 20 references and 90 media files unchanged, integrity and foreign key checks clean, and no frame or reference link changed.
- Not done: the live workspace has not been upgraded; it happens when a build with this change first starts there.

## ComfyUI removal — Phase 4 (backend) (2026-12-14)

- Deleted the generation engine (`app/server/imagegen/`, `sequence/revision.mjs`), its routes, startup recovery and settings. What survives lives in `app/server/references/pictures.mjs`. The server cannot generate pictures any more.
- A queued or running image job left by an older version is marked interrupted at startup, with a notice.
- Deleted the generation-only tests and rewrote the others to upload pictures. An uploaded picture records no rendering style, so a later style change does not mark it outdated (as before for uploads).
- Verified: typecheck, build, unit 890 tests, 886 pass, 0 fail (4 skipped: missing local speech voices and one HyperFrames path), `tests/browser.mjs` and the browser suite (62 of 65 on the full run; the 3 failures were outdated tests, fixed and rerun by file); on a copy of the saved workspace both projects open with the same results as `main`, and no frame or reference link changed.
- Not done: queue tables remain (Phase 5); shared modules and documents that mention generation remain (Phase 6). No live run by eye.

## ComfyUI removal — Phase 3 (screens)

- Branch `feature/remove-comfyui`, not merged. Screens offer copy prompt, upload and review only; no screen starts an image generation. The server routes and engine remain until Phase 4.
- Details: [removal plan, Phase 3 results](COMFYUI-REMOVAL-PLAN.md).

## Unified Prompt Engineering V3 — Phase 2 semantic visual context

- Added the ephemeral typed contract and reference/frame adapters in `app/shared/visual-context.ts`. Native reference planning and external reference compilation now adapt the same approved source shape; full-frame resolution attaches context to its external copy path and keeps it outside saved compiler receipts/fingerprints.
- Context records authored details, source provenance, state-specific appearance, visibility, composition, lighting, atmosphere, style-registry version, constraints, continuity, and ambiguity without adding persistence or inferring creative information. Prompt formatters retain the exact source projections; the native 324-case reference snapshot remained byte-identical.
- Verification: `node --test tests/visual-context.test.mjs tests/reference-prompt-profiles.test.mjs tests/external-prompt-frame.test.mjs tests/external-prompt-image.test.mjs tests/full-frame-production.test.mjs` — 53 passed, 0 failed; `npm run typecheck` and `git diff --check` passed. No generation, AI/provider request, project mutation, or live artistic check.
- Limitations: generic field maps are still used; legacy reference call sites may lack stable source IDs; this phase does not classify all legacy prose, resolve appearance states, reconcile conflicts, or change composition policy. Details: [Phase 2 semantic context](docs/PROMPT-ENGINEERING-V3-SEMANTIC-CONTEXT.md). Phase 2 review/PR gate pending; Phase 3 has not started.

## External Prompt Compiler V2 — Phase 11 regression review

- Added `tests/browser-external-prompts.mjs` to check the shared workspace against its API output, generator profile changes, temporary edits and restore, exact copied clipboard text, no ComfyUI submission, and 390 px mobile layout. The browser test found and verified a fix for selected-profile state resetting on rerenders in `app/client/external-prompt-workspace.tsx`.
- Verified: focused external compiler/style/attachment/validation and native snapshot tests (33 passed, 0 failed); the new Chromium browser test (1 passed); `npm run typecheck`; `npm run build`; `git diff --check`.
- Full local `npm test`: 997 tests, 981 passed, 6 failed, 10 skipped. Four installer tests hit the workspace's 1 GB free-space guard (625 MB available); two local HyperFrames/media export checks failed and still failed with `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium`. Ten native rendering checks skipped for unmet local prerequisites. Both CI runs passed typecheck/build and all 997 unit tests (996 passed, 0 failed, 1 skipped); browser CI had 59 passes and only the same seven documented base-branch failures. The new browser test passed in both runs. No external generation or live ComfyUI request was used. External artistic acceptance and M1 performance remain unverified.
- Details: [Phase 11 verification](docs/EXTERNAL-PROMPT-V2-PHASE11.md); 7 pre-existing base-branch browser CI failures remain documented in [the verification record](docs/EXTERNAL-PROMPT-V2-VERIFICATION.md).

## External Prompt Compiler V2 — Phases 4–6 (implementation branch)

- Based on merged Phase 1–3 PR #146 at `298c49b`; work is on `feature/external-prompt-v2-p4-6` and has not been merged.
- Phase 4: external reference prompts can use an explicit existing per-shot `subjectStates` override without adding schema or guessing. Base appearance fields that the override replaces are omitted; unresolved conflicting age/hair facts remain verbatim with actionable review warnings. The existing external prompt endpoint accepts `sequenceId` plus `stateId` for explicit selection.
- Phase 5: full-frame prompts for openings and keyframes now use the approved resolved visual specification, actual project aspect ratio, scheduled state time, current state and previous state when available. Native prompts, generation and video prompts are unchanged.
- Phase 6: the existing shot-aware `libraryReferenceIds` drive a manifest of exact, available, current approved library versions with deterministic filenames, subject, role, approval status and attachment purpose. Prompt text says images must be attached separately. Prompt & Attachments shows reference thumbnails and offers individual and batch downloads; the legacy reference field stays available.
- Verification: focused suites `tests/external-prompt-frame.test.mjs`, `tests/external-attachment-manifest.test.mjs`, `tests/external-prompt-image.test.mjs`, `tests/external-prompt-styles.test.mjs`, `tests/external-prompt-contract.test.mjs`, `tests/external-prompts.test.mjs`, `tests/picture-references.test.mjs`, and `tests/reference-prompt-profiles.test.mjs` — 35 passed, 0 failed, including the 324-output native reference snapshot. `npm run typecheck`, `npm run build`, and `git diff --check` passed. Vite reports its large-chunk advisory.
- Not verified: a populated approved-library manifest and multi-download interaction in a browser; a UI state picker (explicit state selection is available at the prompt endpoint; absent selection gets warnings); any external rendering/artistic improvement. No AI/provider/ComfyUI request, image/video generation, or project mutation was made.
- Details and exact limits are in [docs/EXTERNAL-PROMPT-V2-PHASE4-6.md](docs/EXTERNAL-PROMPT-V2-PHASE4-6.md). Phases 7–11 are not started.

## External Prompt Compiler V2 — Phase 3 image templates (implementation branch)

- Added asset-specific full-body character, close-up face, empty-environment and isolated-object prompt templates in `app/shared/external-prompts/image.ts`. Merged in PR #146. The existing external reference-copy route supplies the approved project style/theme, actual project aspect ratio, linked identity fields and saved overrides to the new compiler; native prompt paths remain unchanged.
- The templates preserve saved manual positive/negative text, add deterministic missing-detail and limited conflict warnings, keep readable-text requests compatible, exclude object handling/location context from isolated-object references with traceable notes, and do not infer a transformed appearance state. Existing quick copy displays returned notes without changing stored project data.
- Verified: `node --test tests/external-prompt-image.test.mjs tests/external-prompt-contract.test.mjs tests/external-prompt-styles.test.mjs tests/reference-prompt-profiles.test.mjs tests/reference-upload.test.mjs` — 29 passed, 0 failed; `npm run typecheck` and `npm run build` passed; `git diff --check` passed. Vite reported its existing large-chunk advisory. No generation/provider request or project-data mutation.
- Phase 3 is complete and merged in PR #146. Phase 4 appearance selection now reuses the existing per-shot state fields; no schema changes were made.

## External Prompt Compiler V2 — Phase 2 rendering style direction (implementation branch)

- Added `app/shared/external-prompts/styles.ts`, resolving all 18 selected rendering styles from the shared registry. Merged in PR #146. Registry defaults and optional already-approved project directions are shown separately; non-person assets omit people-specific registry phrases. Unknown historical styles are preserved and produce a review warning, with no substitute style.
- Verified: contract, style and existing native snapshot suites — 11 passed, 0 failed; `npm run typecheck` passed. No native compiler files changed and no generation/provider request was made.
- Phase 2 is complete and merged in PR #146; Phase 3 reference templates are also merged.

## External Prompt Compiler V2 — Phase 1 foundation (implementation branch)

- Based on `main` `5181448` after Phase 0 PR #145. Phase 1 is merged in PR #146. Added `app/shared/external-prompts/` with a deterministic formatter boundary, public result/input types, universal profile default, compiler version, optional authoritative aspect ratio/duration/attachments/warnings, and exact manual text passthrough. No native compiler changed.
- Verified: `node --test tests/external-prompt-contract.test.mjs tests/reference-prompt-profiles.test.mjs` — 7 passed, including the complete existing native reference snapshot (324 cases). `npm run typecheck` passed. `npm ci` installed the locked dependencies; install scripts remained disabled by environment policy. No external model/provider or ComfyUI requests.
- Phase 1 is complete and merged in PR #146; phases 2 and 3 are also complete and merged.

## WanderHub — External Prompt Compiler V2, Phase 0 audit (merged)

- Read-only source audit on base `8113d54`; merged as PR #145 (`5181448`). Findings, compiler/copy source map, deterministic prompt examples, native baseline evidence and proposed contracts are in [docs/EXTERNAL-PROMPT-V2-AUDIT.md](docs/EXTERNAL-PROMPT-V2-AUDIT.md).
- Existing native reference fixture has 324 saved outputs (9 fixture cases × 18 styles × SDXL/Animagine XL). It has no transformed-character state case; complete full-frame native prompt snapshots were also absent at audit time.
- The user authorized Phases 1–3 after review of the audit. Phases 1–3 are implemented on `feature/external-prompt-v2-p1-3`. No phase beyond 3 is authorized by that instruction.

## Adaptive Motion V3 — Phase 8 (offline verification)

- Mandatory checks pass on main: typecheck, build, 875 unit (0 fail), smoke, 62 browser. Expansion browser test added to the suite (2 pass). Production-capability browser test left out: stale before this phase. Artistic acceptance not run.

## Adaptive Motion V3 — Phase 7 (offline part)

- Export timing checks for planned states at 24/30 fps across benchmark scenarios; cost per accepted image that reports unknown without measurements. Full unit suite 875 pass, 0 fail. Live export, measured cost, M1 resources and opening-gate interaction not verified.

## Adaptive Motion V3 — Phase 6 (for review)

- Speech and face checks per spoken line (speaker visibility, face readability, overlapping movement, mouth unverified), shown in the motion readout; planner wording forbids lip-sync claims. No mouth or facial animation added. Tests: 5 unit. Readout section not browser-verified.

## Adaptive Motion V3 — Phase 5 (for review)

- Visual-state timeline, insert/timing/decision controls, proposal diff, stale refusal, movement-scoped AI expansion with preview and per-movement accept, local state suggestions and local replan (app/shared/motion-review.ts, scoped repair, readout). Tests: motion-review (9), motion-expansion (4), readout browser test at 1440/390 px. Gap closure: shot summary, state-by-state preview, artwork status with thumbnails, browser flow for request/preview/accept, approval withdrawal for a changed shot (draft-save path), duration/dialogue preservation. NOT verified: retime effect on approved artwork; artwork status with an approved plan; engine apply with a real provider response.

## Adaptive Motion & Visual State Planning V3 — Phase 4 (2026-12-11)

- User authorized Phase 4 only. `feature/adaptive-motion-coverage`, based on unchanged latest main `05aa796` plus unmerged Phases 0–3. No merge performed.
- Extended the existing coverage validator with separate technical, planned and artistic-evidence statuses. Diagnostics cover sparse/equivalent progression, missing phases, long continuous holds, visibility/framing, object changes, simultaneous actions, cycles and budget conflicts. Ranges/phase annotations remain advisory, not creative whitelists or hard image-count gates.
- Shot-scoped technical checks enforce bounds, registered subjects, stale links and unsupported methods through existing server/compiler paths. Required invalid execution stays blocked; a free-text alternative note cannot bypass it. Native procedural effects do not require unnecessary new artwork states.
- Existing readout and Review & Approval show grouped actionable findings. Budget inspection reuses the actual generation-budget decision, including occupied/running slots, rather than summing movement estimates. Human artwork reviews and saved data remain unchanged.
- Verification: 22 new coverage tests; 175 focused tests passed. Four desktop/mobile browser checks passed at 1440/390 px with screenshots inspected. Typecheck/build/diff checks passed; existing bundle advisory remains. No live generation, benchmark, native render, new dependency/model or real-project change.
- [Full evidence, heuristics and limits](docs/ADAPTIVE-MOTION-V3-COVERAGE.md). Artistic motion remains unverified by planning. Phase 5 expansion/review controls remain separate. Stop for review; no later phase or merge authorized.

## Adaptive Motion & Visual State Planning V3 — Phase 3 (2026-12-11)

- User authorized Phase 3 only. `feature/adaptive-motion-scene-planning` builds on unchanged main `05aa796` plus unmerged Phases 0–2. No branch was merged.
- Integrated the shared policy into configured scene/batch generation, regeneration, scoped repairs and shot/action refinement. New-shot planning remains a single provider request, guided by policy examples; returned authored movements receive deterministic recommendations. Adaptive/AI/manual guidance remains distinct; no movement whitelist or hard advisory minimum introduced.
- Added optional movement hints, per-subject phase/face visibility and bounded planning-review notes through existing contracts/validators. The compact shot-refinement path reuses scene compilation, preserves exact speech/duration and required movements, and keeps other shots plus existing effects/audio/style/reuse data intact. Advanced/cyclic records retain their old path.
- Preserved unambiguous state IDs and compatible artwork fingerprints during expansion, with manual-direction protection. No image generation, deletion or media version overwrite occurs during planning.
- Added a collapsed shot motion readout and scoped saved-artwork inspection using the existing planner/readiness/estimate endpoint. Sparse motion is explicitly reviewable even when temporal coverage passes. Costs use actual unique saved requirements; unmeasured time stays unknown.
- Verification: 153 focused tests passed; new 1440/390 px browser checks passed with screenshots inspected, plus existing settings checks. Typecheck/build/diff checks passed; existing bundle advisory remains. No live provider/ComfyUI requests, artwork, benchmark, native render, paid service, dependency addition or real-project change.
- [Full evidence and remaining limits](docs/ADAPTIVE-MOTION-V3-SCENE-PLANNING.md). Artistic movement remains unverified. Phase 4 adequacy diagnostics and Phase 5 expansion UI remain separate. Stop for review; no further phase or merge authorized.

## Adaptive Motion & Visual State Planning V3 — Phase 2 (2026-12-11)

- User authorized Phase 2 only. Dedicated `feature/adaptive-motion-policy`, based on unchanged latest main `05aa796` plus the still-unmerged Phase 0/1 commits. No branch was merged.
- Added one shared, deterministic advisory motion policy: meaningful ranges and phase suggestions, duration/complexity/story/concurrency adjustments, visibility/framing review, native camera/effect guidance and open-ended/custom actions. Explicit stills remain one image.
- Desired progression is preserved independently of feasible 24/30-fps/schema capacity and image budget. Unknown reuse stays unknown; budget conflicts request review, never silently delete action phases. The unchanged 24-state ceiling is shared with the staged schema.
- Cycle reuse requires compatible compiled native-loop evidence, stable identity/composition and no forward/screen travel. Speech does not become per-word images or a lip-sync promise. Artistic verification always remains unverified.
- Verification: 20 new policy tests; 102 focused tests passed. Typecheck/build/diff checks passed; existing bundle advisory remains. No UI, runtime planning/approval, native renderer, project data or artwork changed; no live generation or new dependencies.
- [Full policy, heuristics, evidence and limitations](docs/ADAPTIVE-MOTION-V3-POLICY.md). Phase 3 must wire recommendations into scene planning and repair; this phase deliberately does not. Stop for review; no Phase 3, merge or live generation authorized.

## Adaptive Motion & Visual State Planning V3 — Phase 1 (2026-12-11)

- Explicitly authorized Phase 1 only. Dedicated `feature/adaptive-motion-settings` includes the unmerged Phase 0 audit commit atop latest main `05aa796`; no merge performed.
- Added optional versioned Motion & Animation settings in Research & Ideas: detail, planning mode, facial and multi-character priority. Shared definitions drive UI choices, strict server validation and request guidance. Existing projects remain opt-in; advanced text is retained with explicit precedence.
- Wired relevant scene/full-plan/shot/action/repair requests and repair estimates. Script-only/identity-only prompts and existing approved script/scene receipts remain unchanged. Revision checks and legacy request compatibility remain protected.
- Corrected misleading image-quality count-cap help. Added read-only saved-budget inspection using the existing planner/reference/reuse/timing paths before plan approval; execution remains approval-gated. No new budget or generation engine.
- Verification: 120 focused tests passed; two desktop/mobile browser tests passed (1440/390 px), including saved selection/reload, disabling, exact budget counts and no horizontal overflow. Typecheck, production build and diff checks passed. Existing bundle advisory remains.
- [Full report and limitations](docs/ADAPTIVE-MOTION-V3-SETTINGS.md). Adaptive is request guidance in this phase; deterministic state recommendations and adequacy diagnostics remain Phase 2+. No live provider/image generation, media regeneration, native render, user-data change, or M1/artistic claim. Stop for phase review; no merge or further implementation authorized.

## Adaptive Motion & Visual State Planning V3 — Phase 0 (2026-12-11)

- Baseline: latest fetched `jeromeongcz/wanderhub` main `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`; clean initial branch/worktree, dedicated `feature/adaptive-motion-baseline`.
- Confirmed all seven proposed baseline findings. One distinct, visible, correctly timed transition currently satisfies full-frame motion coverage, including sparse sustained walking. Different stationary-pose wording can also pass: technical timing is not physical-motion verification.
- Existing brief preferences, staged planning/repair, state overrides, full-frame count rules, budget enforcement, cycles, shared preview/export, conditional three-pose/landmark mouth techniques and unsupported capabilities are documented in [the Phase 0 report](docs/ADAPTIVE-MOTION-V3-BASELINE.md). No accurate full-frame lip-sync or artistic-motion guarantee is claimed.
- Proposed one optional versioned config object; preserve absent legacy settings, script/scene receipts, approved speech, state IDs and artwork. Phase 1 scope: additive settings/context wiring and correct misleading quality-cap help text, not an adaptive policy rewrite.
- Verification: 10 new offline characterization tests; 139 total focused tests passed. Typecheck, production build and diff checks passed. Existing large-bundle advisory and historically documented Linux native-export parity issue remain; browser/native rendering not rerun for this documentation/test-only phase.
- No application source/data/media changes, live provider/ComfyUI calls, speech generation, artwork or video render. M1 hardware/artistic performance unverified. Phase 0 review pending; no later-phase implementation or merge authorized. See [roadmap](ROADMAP-ADAPTIVE-MOTION-V3.md).

## Visual Production Quality V3 — Phases 7 and 8 (2026-12-11)

- Phase 7: hardware audit and measurement gap report (docs/VISUAL-QUALITY-V3-PHASE7-8.md). Controlled experiments NOT run (need authorization; no memory threshold agreed).
- Phase 8: coverage map of automated tests; added a test that all 18 styles compile compact reference prompts. Artistic acceptance video NOT done (needs separate authorization).

## Visual Production Quality V3 — Phase 6 (2026-12-11)

- Nine new optional review criteria (face, anatomy, count, action, style, object, preservation, continuity, playback), an unverified state, a per-criterion look review with deterministic editable suggestions. Approval protection verified by tests. No browser test for the review form yet.

## Visual Production Quality V3 — Phase 5 (2026-12-11)

- Structured subject assignment (facing, depth, target, stillness) in plan and prompt; reference choice follows the primary or acting subject; extras and crowds never conditioned; two planning checks. Regional refinement investigated, not built. Mock-verified; no image generated.

## Visual Production Quality V3 — Phase 4 (2026-12-11)

- Area-based change measure for generated pictures, subtle-change warning for large movements, seven action corrections. Mock-verified only; no image generated; the motion check cannot separate subject movement from background or light.

## Visual Production Quality V3 — Phase 3 (2026-12-11)

- Optional face references derived from the approved character, framing-aware selection, viewer zoom and face corrections. Verified with a mock ComfyUI only; artistic effect unverified. No face inpainting.

## Visual Production Quality V3 — Phase 2 (2026-12-11)

- Visual states can record face detail, subject importance and action; non-blocking plan checks appear while planning and inspecting. AI planner schema and instructions updated, not exercised against a provider. No image generated.

## Visual Production Quality V3 — Phase 1 (2026-12-11)

- Character identity references are cropped from the top so the head reaches the adapter; facial characteristics come before clothing in new reference prompts; "Visible subjects" is dispatched once.
- No image generated. Whether faces improve is unverified until an authorised live comparison.

## Visual Production Quality V3 — Phase 0 baseline (2026-12-11)

- Added eleven benchmark scenarios, a captured mock dispatch of each and baseline tests with seven `todo` gaps. No production behaviour changed; the test ComfyUI mock gained optional conditioning nodes.
- Main finding: tall full-body character references are centre-cropped by the adapter, which discards the head region. Findings and acceptance criteria: `docs/VISUAL-QUALITY-V3-BASELINE.md`.
- No image generated; artistic quality unverified.

## Regeneration Reliability V2.1 — Phase 7 verification (2026-12-11)

- Added the 306 directed style changes, queued-job style change, partial-failure retry, recovery of earlier approved artwork and end-to-end Regenerate all / Update outdated at 1280 and 390 px. Coverage map: `docs/REGENERATION-VERIFICATION-V2.1.md`.
- The matrix found a defect: reusing a photographic prompt in another style kept "manga" excluded, which blocked Anime. Fixed.
- The export comparison now reports the difference pattern; its limit is unchanged and CI's Linux failure is not resolved.
- Fixed: one browser test had no mock and read the developer's real ComfyUI (status and model list, no generation), so it passed locally and failed on CI. The shared test helper now never points at a real ComfyUI.
- Live artistic verification not performed and not authorised.

## Regeneration Reliability V2.1 — Phase 6 evidence (2026-12-11)

- Inspection receipts and batch recipe comparison include the exact dispatched text. Each new version records why it was made, the version it follows and a recipe hash.
- The reference and frame inspectors show the recipe (protected settings, your own settings, exact prompts) in a closed section of the existing dialog. "Generation Evidence" now shows the sent text, not the editable one, separates requested style, sent wording and your review, and marks records without a dispatched workflow as unverified. Reference cards and version history use it too.
- Frame confirmations name the states being remade. No image was generated.

## Regeneration Reliability V2.1 — Phase 5 eligibility (2026-12-11)

- One policy (`reference-eligibility.ts`) decides what may be generated for the server and the screen: missing or failed. Outdated has its own batch scope; usable drafts and approved references are not "missing".
- The style-change warning also names affected references, counts approved opening frames and keyframes, and lists shot approvals and the final composition that need review.
- Approved references with no recorded style are labelled unverified and stay usable.
- Tests cover export refusal after a style change and that replacing one shot's picture leaves the other approved. Reference-replacement dependency is covered only by existing tests. The new warning text and label were not checked on screen; no image was generated.

## Regeneration Reliability V2.1 — Phase 4 dispatch and retry safety (2026-12-11)

- Immediately before each ComfyUI submission the saved recipe is checked: project style, style definitions, checkpoint availability and support, reference and source pictures, outdated library references and the exact text to be sent. Existing reference, revision and opening-approval checks remain.
- An outdated item is not submitted and says why; finished pictures keep their own metadata. A retry whose recipe no longer matches is refused, never rebuilt.
- A title change does not stop a running reference batch. A shot job's review lease still covers the whole plan, so editing another scene also stops it; narrowing that is not done.
- No image was generated.

## Regeneration Reliability V2.1 — Phase 3 regeneration settings (2026-12-11)

- When an earlier candidate's checkpoint cannot make the current style, the plan is refused with two explicit choices ("Use current project style", "Reuse compatible settings"), each listing what changes. Nothing is swapped or sent until one is picked.
- Shot frame version history can reuse a saved seed with the current recipe.
- Tests cover: batch stages, a new seed for another reference, saved settings reaching the workflow, opening and keyframe actions touching only their states, the approved opening staying active, and the settings button in a browser.
- Batch buttons are tested at the selection level, not end to end. No image was generated.

## Regeneration Reliability V2.1 — Phase 2 structured corrections (2026-12-11)

- Motion corrections send only the instruction and the selected frames. The server assembles the prompt from current requirements: style, visual state, correction, identity and continuity, then scene and optional detail. The 3300-character cut is gone; the dialog can show the final prompts before generating.
- Optional parts are left out whole. If the required parts do not fit, nothing is generated and nothing is cut. Counts are characters and words, not tokens.
- A correction naming another technique, or a negative prompt excluding the project style, is refused with the reason. Only known technique names are detected; other contradictions are not.
- A whole-prompt replacement that omits a full-frame shot's current visual state has it added at dispatch.
- No image was generated.

## Regeneration Reliability V2.1 — Phase 1 generation recipe (2026-12-11)

- One resolver defines each style's complete positive and negative guidance, per picture with or without people (anatomy wording is left out of places and objects). Style protection now completes a partly stated style instead of accepting one phrase.
- Every image item carries a recipe built at dispatch: protected requirements (style and registry version, identity, visual state, visible subjects, continuity), editable settings, and the exact dispatched text. It is saved with the result.
- Stored shot prompts and artwork fingerprints are unchanged; no AI request was added. Identity, state and continuity are recorded as protected but not yet enforced against edits (Phase 2). The inspector UI is Phase 6.
- CI on Linux still fails the preview/export comparison (5.4–6.2 against 4; 2.7–3.0 on macOS). Unresolved.

## Regeneration Reliability V2.1 — Phase 0 baseline (2026-12-11)

- Fixed the four failing tests: three were outdated against the mandatory motion review and the redesigned shot player; one had caught a real layout defect (the shot player clipped at 1280px), now fixed in `studio.css`. No validation was weakened.
- Audited the regeneration entry points (`docs/REGENERATION-AUDIT-V2.1.md`). Six gaps have `todo` reproductions; a seventh (mid-batch style change) is already handled and is locked by a passing test.
- No prompt compilation or production validation was changed. Phase 1 is not started.

## Rendering Style Consistency V2 — Phase 5 style information (2026-12-11)

- One line, from what each record holds, on reference cards and history, artwork cards and history, Shot Selection (short form), jobs and generation confirmation: requested style, match with the project, checkpoint, whether the style wording was in the sent prompt, and "look not verified".
- Creative Studio states that the style is sent with requests and that the look is checked by the user.
- New browser check at 1440px and 390px with a mock ComfyUI. Live artistic verification remains unverified: no image was generated.
- Three browser tests fail on main as well (motion review gate and Shot Selection opening image): `browser-artwork-scope` (2) and `browser-repair-render` (1), plus the one unit test.

## Rendering Style Consistency V2 — Phase 4 artwork compatibility (2026-12-11)

- A reference or candidate made in another style reads as outdated (not missing or ready to review) and cannot be approved, adopted or restored. Matching the style again makes it usable. Nothing is deleted or regenerated.
- Artwork with no recorded style is "unverified", never a match; it is not blocked, so existing projects keep working.
- Creative Studio shows how many approved references and shot pictures a style change would mark outdated, before it is saved.
- Shot frames were already outdated by a style change through their fingerprints. The new notice and card labels have not been checked in a browser; no image was generated.

## Rendering Style Consistency V2 — Phase 3 regeneration and correction (2026-12-11)

- The project style is applied at one dispatch step. Hand corrections, motion corrections, "Regenerate with these settings" and hand-written asset prompts keep it; another style's wording and exclusions are removed from edited text, with a note.
- Editable prompts stay as written. Inspection shows the style as a separate line, and results record both the editable and the dispatched prompt.
- Failed jobs are refused for retry after a style change (reference and shot); unchanged jobs retry with their saved recipe.
- Stale-wording detection matches the registry's own phrases; a style described in the user's own words is not detected. No image was generated.

## Rendering Style Consistency V2 — Phase 2 prompt compilation (2026-12-11)

- One `resolveRenderingStyle` over the registry supplies every image compiler. Object references ask for a product photograph only in photographic styles.
- References state the style after the opening subject details (reference compiler 3). Shot prompts sent to ComfyUI state it right after the current state and framing.
- Fixed: the existing "subject first" reordering never applied to compact shot prompts, because two reworded sentences did not match. It now does, so dispatched shot prompts are reordered as a whole.
- Animagine quality tags now follow the routed checkpoint for shots as for references. ComfyUI workflows are unchanged.
- Stored shot prompts are unchanged (`stored-frame-prompts.json`), so saved artwork stays current. Image quality under the new order is unverified: no image was generated.

## Rendering Style Consistency V2 — Phase 1 Creative Studio (2026-12-11)

- Script, missing-script, creative-plan, scene-shot, targeted-refinement and repair requests now start with the chosen rendering technique, its exclusions and the visual theme. No extra AI request; saved approvals and plan bases are unchanged.
- AI-proposed script art direction that names another technique is replaced or dropped. Art direction the user wrote or approved is left alone. A project with no chosen style gets no directive.
- Answers saved under the previous wording are still recognised for reuse and recovery.
- Planning wording only: whether providers follow it is unverified. Image prompt compilation (Phase 2) is unchanged.

## Rendering Style Consistency V2 — Phase 0 baseline (2026-12-11)

- Added compiled-prompt and dispatched-workflow evidence for all 18 styles (`benchmarks/rendering-style-v2/`) and `tests/rendering-style-baseline.test.mjs`. No application code changed.
- Seven gaps for Phases 1–4 are recorded as nine `todo` tests. Live artistic verification remains unverified; no image or AI request was made.
- The existing CI failure is separate: `tests/sequence-production.test.mjs` approves shots without the motion review that `1cfd80f` made mandatory. Not changed here.
- Phase 1 is not started.

## Rendering style grid alignment — December 11, 2026

- Removed the 350px grid and 112px tile caps; equal-width cards now fill the available Creative Studio column, wrap responsively and retain a compact 76px preview-height cap.
- A non-suggested current style appears as the last selected tile in the same grid with an explanatory note rather than an isolated row. All 18 styles remain available.
- Updated browser assertions for full-width alignment, compact preview height, 390px and 1440px viewports, and selection preservation. Connector session cannot execute tests; CI and live visual review pending. Prior PR #87 passed typecheck and build but failed an unrelated-scope sequence-production unit test (endpoint repair returned 409 instead of 200); browser suite did not run. This change does not modify that endpoint.

## Suggested rendering art styles — December 11, 2026

- Creative Studio now proposes Anime, Graphic Novel, Semi-realistic, Stylized 3D, Painterly and 2D Cartoon for the user's M1 / 16 GB local workflow; these are advisory, not measured performance claims or automatic hardware detection.
- Rendering-style thumbnails are more compact; all 18 styles remain accessible, and a selected non-suggested style is shown separately when collapsed. No saved configuration, checkpoint routing or artwork is automatically changed.
- Added browser regression assertions for the six suggestions, compact tiles, all 18 options, retained non-suggested selection and zero provider calls. Local typecheck/build/browser execution unavailable in the connector session; CI verification pending. No live image generation performed.

## Shot Selection V2.1 — December 11, 2026

- Refined the player into a compact segmented view control, a single timeline with clickable state timestamps and scrubber, and playback controls inside the dark preview. Native motion versus still-frame labeling and regular scene preview scrubbing remain intact.
- Organized keyframes, artwork actions, and motion review into separate sections. The preview stays sticky beside the 60% production column on desktop and stacks above it on phones. Motion status, warnings, and approval blockers now align in compact rows.
- Added deterministic correction suggestions from planned movement or full-frame state descriptions. Users choose dependent keyframes, select suggestions, edit optional instructions, inspect the per-state text, and confirm before candidates are generated. Opening frames remain excluded from subsequent keyframe correction.
- Typecheck, production build, desktop/mobile browser checks, motion preview controls, fixture generation eligibility, and motion approval transition passed. Tests used fixture artwork and no live image generation.

## Shot Selection V2 — December 11, 2026

- Shot Selection keeps the shot header and places playback beside keyframe review on desktop. On phones, playback appears above the artwork and motion controls. Guided preflight and the Artwork & Keyframes gallery follow the selection.
- Preview shows saved artwork at planned timestamps, including gaps and drafts. Native playback uses the production frame evaluator. Compare and difference modes, local near-duplicate warnings, and targeted corrections support human review of the intended movement and continuity.
- Missing, selected-keyframe regeneration, and opening regeneration use distinct server-validated targets. Opening approval unlocks subsequent states. Approving a replacement opening sends dependent artwork back to continuity review and keeps its version history. Motion confirmation is tied to the shot's approved artwork and playback timing and is required for new full-frame shot approvals.
- Typecheck and production build passed. The targeted test run passed 68 checks, including a native 12-second H.264 export and frame parity at 24 and 30 fps. The final focused rerun passed two checks covering the 7-second example, the browser approval flow, history, dependency review and scoped invalidation. Artwork came from local fixtures and a mock image generator.

## Reference AI review result display — December 11, 2026

- The saved review endpoint returned shot-frame reviews only, while reference candidate cards read from that same endpoint. A completed reference review could therefore appear in job history as usable while its draft card still said “Not reviewed.” Saved results now include reference versions and mark them outdated when the saved identity basis has changed.
- Reference draft review cards now place the artwork beside its controls on desktop and stack them on phones. A saved review summary and a direct “View review details” action appear with the verdict.
- Typecheck and production build passed. Artwork review unit tests passed (8/8). Chrome verified a simulated reference generation and AI review, visible saved verdict/details, and the responsive layout (3/3 browser checks, desktop and mobile). No live AI or image generation was used.

## Removed duplicate missing-reference action (2026-12-11)

- Removed the wide “Generate all missing references” button, which duplicated the required-reference button below it. The scoped Generate missing and Regenerate actions remain side by side.
- Updated browser coverage to assert the duplicate stays absent and keep the existing desktop/mobile layout and disabled-when-none-missing checks.

## Production sidebar movement and visual-state summaries (2026-12-11)

- Scene Production now includes the saved shot's movement intentions in its response. The sidebar uses the same summary calculation as Scene & Shot Planning, showing movement and visual-state counts and identifying full-frame shots as Animated shot or Still shot.
- The prior action counter only counted structured action records. It did not describe full-frame animation.
- Typecheck, production build, a saved-plan response regression and desktop/mobile Chrome navigation checks passed.

## Sidebar action counts and sequence labels (2026-12-11)

- Shot rows include the total structured actions across their sequences. Complete full-frame shots can have zero structured actions while using visual states for animation.
- The sequence selector displays Narration once when its name and kind match, and retains both for differently named sequences.
- Typecheck passed.

## Sidebar shot sequence summaries (2026-12-11)

- Shot rows show their sequence count beside duration and approval status. Shots using a full-frame background composition show Complete shot in that position.
- Typecheck passed.

## Reference Artwork — direct missing-reference generation (2026-12-11)

- Generate missing references prepares the current generation plan and starts its batch in one action. The existing action lifecycle provides busy state, progress and errors.
- Generate missing and Regenerate sit beside each other for the selected reference group on desktop and mobile. Generate missing is disabled when that group has no missing references.
- Typecheck, production build and Chrome checks passed at 1280px and 390px. Tests verified generation starts from one click, the two buttons share a row, and Generate missing becomes disabled after draft images are available. Image generation used a simulated local service.

## Scene sidebar scrolling (2026-12-11)

- The scene list scrolls inside the sidebar, with its header above the scrolling area. Scene cards keep their full height as the list grows. The desktop height leaves room for the production action bar, and the scrollbar uses the current theme.
- Production build and Chrome checks passed at 1280px and 390px, including an extended list that scrolls while its header stays in place.

## Scene Production — scene and shot sidebar (2026-12-11)

- Scenes appear as cards with duration, shot count, production status and approval progress. Selecting a scene reveals its nested shot rows and their approval state. The sidebar selects scenes and shots on desktop and mobile, replacing the duplicate workspace dropdowns.
- Sequence, action and image model controls are grouped under Selection & image options. A custom selection indicator appears when an option is active.
- Typecheck, production build and four Chrome scenarios passed, including scene and shot selection, expandable options, and responsive layout at six widths. Two broader tests also failed on untouched main: Camera easing was unavailable and an environment-reference fixture was missing.

## Scene Production — desktop and mobile layout (2026-12-11)

- The desktop workspace occupies its own column beside the scene navigator. This fixes the inherited full-width grid rule that placed the workspace underneath the navigator. The sticky navigator has a scrollable list sized to the viewport.
- Mobile shows a collapsible scene navigator above the workspace. Production steps form a two-column grid with the preview step across the last row, and scene filters use a compact responsive grid.
- Production build and Chrome navigation checks passed at 1280px and 390px. The checks verified separate desktop columns, mobile stacking without panel overflow, and scene and shot selection.

## Scene & Shot Planning uses approved speech directly (2026-12-11)

- Each provider assigns narration word counts and dialogue line counts to shots. WanderHub copies the approved wording and speakers in order, checks that each count adds up, and validates the resulting visual and speech plan. Failed jobs identify the affected scene.
- Older responses still use the existing validation and correction rules. When an older response has compatible word and line counts, saved-response review can propose restoring the approved speech. The proposal appears only after local validation and requires review before use. Compatible saved plans and retry records remain usable.
- Typecheck, 42 unit tests and four integration scenarios passed. The integration checks covered single-scene and batched planning, partial batch saving and review of a rejected older response. The tests used simulated providers.

## Creative Studio — Scene & Shot Planning layout (2026-12-11)

- The header brings scene progress and confirmation counts together. The selected scene groups approval, generation and saved-response reuse. The All scenes card groups batch generation and local confirmation. Cards stack on narrow screens, and scene warnings sit in a bordered panel.
- Typecheck, production build and the focused Chrome regression passed. The test verified action placement, desktop columns and phone stacking without horizontal overflow. No live AI request was used.

## Scene & Shot Planning — constrain generated identity references (2026-12-11)

- Each scene request supplies the provider with explicit choices for cast, props, speakers, visible subjects, primary references, subject overrides and movement subjects. Single-scene requests and each scene in a batch use the same constraints. The saved plan and approved script remain authoritative during validation.
- The local compiler also corrects movement subject typos when exactly one registered ID matches within the existing tolerance. Saved-response recovery uses that same compiler. Ambiguous identities still require review.
- 36 focused unit tests and two integration scenarios passed with simulated providers. No live generation was performed. The change addresses malformed identity references. Other provider, timing and script-validation failures remain possible.

## Creative Studio — filled approval and generation buttons (2026-12-11)

- Creative Studio uses its filled primary style for approval and generation actions, including bulk visual approval and all three scene generation buttons. Disabled buttons retain their existing dimmed state.
- Typecheck, production build and focused Chrome regression passed. The browser test verified the rendered fill on approval, generation and regeneration buttons, including disabled examples. The test used a simulated provider.

## Creative Studio — keep the compact desktop footer floating (2026-12-11)

- The Creative Studio footer stays pinned near the bottom while scrolling on desktop. Art-direction controls remain in their panel, and the phone footer remains in the page flow.
- Production build and the focused Chrome regression passed. The test checked the pinned position while scrolling at 1024 and 1738 pixels, checked the phone layout at 390 pixels, and exercised bulk approval and save using a simulated provider.

## Creative Studio — inline desktop actions (2026-12-11)

- The Creative Studio action row sits below its workspace and wraps when controls need more room. The desktop row uses the same surface and border treatment as the surrounding editor. Visual Identity keeps bulk approval, save and navigation in the row. The revision status, AI refinement and lock controls sit inside Project Art Direction.
- Typecheck, production build and the Chrome regression passed. At 1024 and 1738 pixels, the Visual Identity actions stayed below Project Art Direction and fit their container. Bulk approval and saving worked from the new row. The test used a simulated provider.

## Creative Studio — gate Next to Script Writing (2026-12-11)

- Research & Ideas enables **Next: Script Writing** once a generated script has been saved. The Script Writing tab still opens directly for manual drafting on a saved project.
- Typecheck, production build and the focused Chrome test passed. Chrome verified the disabled button on new videos and with an unsaved manual draft, then verified it opens Script Writing after a simulated generation succeeds.

## Creative Studio — confirm replacement of an unsaved script draft (2026-12-11)

- **Manual draft** now starts in Script Writing for saved projects. Full script generation can replace a working draft after explicit confirmation. The Research & Ideas and Script Writing generation actions use the same visible reasons for disabled states.
- Cancelling the confirmation, failing to start, or an unsuccessful generation keeps the working draft. A successful job replaces the confirmed working copy once the server saves its new version. If the editor was closed or the working copy changed, its unsaved edits remain available through existing draft recovery. Saved plan versions and artwork records use their existing storage.
- Typecheck, production build, 35 focused unit tests and the Chrome replacement regression passed. The existing Speech & Timing browser test timed out waiting for its tab to enable on both this branch and the unchanged main baseline. The replacement test used a simulated provider and a temporary database. No live generation, video render or deployment was performed.

## Scene Production — exclusive Reference Artwork and mandatory scene reference approval (2026-12-11)

- Reference batch tools, status counts and gallery render only in Reference Artwork. Artwork actions and visual-production preflight render only in Artwork & Keyframes. Reference scope buttons stack names and counts to prevent letter-by-letter wrapping on phones.
- Gate all downstream workspaces against the server's broad referenceReadiness for every required identity across the selected scene, including existing/deferred artwork; All scenes checks the entire planned project. Missing, draft, outdated and failed required references block tab navigation, Next workspace and the sticky Continue to Artwork action. Remembered downstream tabs and scene selection changes redirect to Reference Artwork while blocked. Approved compatible references remain reusable; optional unrelated references do not block the selected scene. Existing artwork/history is preserved.
- Strict workspace generation requests recheck all required scene reference approvals on the server before dispatch, with no automatic reference generation from those requests. Existing direct API callers retain their prior behavior unless they opt into the strict scene gate.
- Added fixture unit and browser regression specifications for missing/draft/approved references, refusal without generation, remembered-tab gate, and exclusive tab controls. Tests not yet verified; CI and physical phone acceptance pending. No live generation, data edits, deployment or merge. Dedicated branch fix/scene-reference-approval-gate.

## Scene Production V2 — simplified mobile dock before merge (2026-12-11)

- Following the mobile layout discussion, hide the redundant main-stage Back and Next arrows in the Scene Production dock at widths up to 870px. The project workflow stepper remains available; desktop and other stages retain their navigation. The dock shows status/progress and the full-width current workspace action, plus a contextual error shortcut when needed.
- Updated phone regression assertions to require hidden arrows and an adequately sized primary action. CI #352 passed typecheck, production build and 627 unit tests (one skipped), but failed in the pre-existing browser smoke test at the Creative Studio visual identity gate before reaching the new mobile tests. Latest mobile layout and physical phone validation remain pending. User explicitly authorized merging PR #51.

## Scene Production V2 — phone reference cards and compact action dock (2026-12-11)

- User screenshots show the reference category wrapping into individual letters, truncated reference names and a tall bottom bar during idle and local image generation. The old 391–620px two-column rule squeezed the cards; the mobile action bar wrapped its main and workflow navigation controls onto separate rows.
- Phone galleries now use one full-width card through 620px; reference headings and status pills wrap naturally and long titles are readable. Reduced nested phone padding and made narrow filters fit their available space. Desktop gallery layout is retained.
- The Scene Production-only dock now has a compact status/progress row and a single control row (44px back, flexible primary action, 44px next). Safe-area offset, actual measured progress, disabled workflow gates, accessible navigation labels and production error access remain. Long status labels are visually limited to two lines; full labels are retained and existing inline progress/Jobs details stay available.
- Added a browser regression using the existing loopback-only mock ComfyUI and an approved environment reference, covering 320/375/390/430/480/620 CSS px and held generation at 375/390/430px. Asserts readable role text, full-width cards, no horizontal overflow, aligned navigation and a dock no taller than 120px. Test added, not yet run in this connector session. CI and physical iPhone verification pending.
- Scoped client layout patch only. No engine, artwork, approval, persistence, production job, live generation or deployment changes. Dedicated branch fix/scene-production-mobile-layout; do not merge without explicit authorization.

## Scene Production V2 — motion and audio workspace completion pass (2026-12-10)

- Motion: interactive saved-timing track timeline, clip selection, player-synchronized scrubber, keyframe thumbnails and seek controls for unadjusted ordinary frames; exact compiled action-state seeking and visible action timing warnings. Existing validated timing, playback speed (supported frame sequences), intensity and reset retained. Added bounded manual pan/tilt/zoom/shake and easing for procedural camera clips, stored on the existing sequence adjustment keyed to the authored sequence. Shared compiler and renderer preserve automatic camera behavior by default. Full-frame cadence and authored subject movement remain Creative Studio responsibilities; no interpolation or video model introduced.
- Audio: selectable timed cue clips and synchronized scene-mix preview; original recording playback; optional real sampled waveform decoded locally in-browser at 8 kHz, bounded encoded download (12 MB), pointer/keyboard trim and seek, gain, non-speech mute and trim, fade-in/out, history and reset. Waveform progress is included in the existing operation feedback. Speech trim/mute/fades remain prohibited to protect approved wording/intelligibility. Fade bounds and stale recording revision checked server-side. Smooth source-clock envelope is evaluated in preview; native export stages an equivalent FFmpeg-filtered temporary WAV without modifying source media, with reuse for split clips. Composition offsets preserve the source clock.
- Added additive/idempotent camera and fade columns, no live migration run. No new mandatory provider, dependency, paid API, GPU-heavy generation, live project render or main merge.
- Tests: CI run 303 (c87f893) passed typecheck/build and unit tests (625 passed, 1 skipped, 0 failed); browser smoke failed because the fixture skipped the now-required visual specification approval, corrected in 33d9af2. CI run 321 reported strict TypeScript waveform array-index errors, fixed in 5c806b7. New regression tests cover source-clock fade math, invalid fades, speech protection, native fixture export with fades, bounded camera overrides, unaffected shot versions, reset, and browser timeline/real waveform interaction. Latest code has not yet passed complete CI or actual user-project output review. No claim of verified feature completion.
- Limitations: direct waveform seek/trim and numerical timing controls are implemented, not a full NLE with freely draggable/reorderable motion and audio clips; moving speech timing and authoring new movement still belongs in Creative Studio. Existing native animation capabilities only. Actual visual quality, audio synchronization and responsiveness must be validated on the user's running app.

## Scene Production V2 — continued implementation and CI corrections (2026-12-10)

- CI run 282 identified a TypeScript error in the scene navigator's compatibility re-export; corrected in a7a6f9a. CI run 284 then passed TypeScript and Vite build, but the unit suite failed on a stale assertion for the planning owner's message. Corrected that assertion in a2d282f. CI run 296 passed typecheck and build at 0be55a5; unit/browser checks were still running at observation. Subsequent commits optimize scene metadata refresh and extend audio fixture coverage; CI run 301 was in progress for db5551a. No final green CI claim.
- Phase 6: added non-destructive, exact-recording-scoped cue gain and non-speech source trim, optimistic revision checks, mute for non-speech cues, reset, and contextual UI. Existing shared compilation applies settings to both preview and native export. Speech cannot be trimmed or muted here; approved words/timing remain the authority. Existing recordings retained. Fades and more comprehensive waveform/direct manipulation controls remain outside this verified implementation.
- Phase 7: added immutable scene-shot snapshot history and active scene-version pointers, scoped to project/scene/frame rate/aspect ratio. After explicit shot/scene approval, a snapshot is captured only when all scene shots are current, approved and technically ready. An accepted scene survives draft shot edits; earlier snapshots stay retained. Without an approved master snapshot, composition uses accepted scene versions where available; approved master behavior and explicit replacement approval remain unchanged. Older projects have no automatic backfill or new approval; an explicit scene review can record the version. Rejected active media removes affected scene-version pointers; historical assets are protected from deletion. Snapshots cover compiled shots and their timed audio, not independent legacy scene-sound beds or project-wide music. No new standalone history playback/restore control.
- Phase 9: added fixture tests for retained scene versions, replacement and deduplication, recording-scoped gain, stale edit rejection, preserved captions/speech, non-speech mute and source trim. Existing CI runs unit and mocked browser suites inside a loopback-only network namespace; native export acceptance uses test fixtures. Latest source and tests are not yet fully verified.
- Additive schema code only; no live database migration applied. No real project render, live AI/image generation, paid services, deploy or main merge. Remaining acceptance requires successful latest CI, review of UI in the app and actual project video output on the user's development machine. Resolve PROGRESS.md overlap with design PR #49 when integrating.

## Scene Production V2 — cumulative implementation after user authorization to continue without intermediate review stops (2026-12-10)

- Draft PR #50 now contains cumulative implementation work on the existing dedicated feature branch, without merging to main or changing project data. Draft PR #49 remains the approved layout/design reference. User authorized proceeding through phases without intermediate questions; all runtime gates remain required and unverified.
- Phase 2: theme-aware five-stage navigation, desktop scene navigator with real shot-approval counts, mobile scene/shot selects, responsive artwork layout, no permanent right-side jobs panel, sticky contextual primary action and horizontally scrollable stage tabs.
- Phase 3: scene-scoped reference gallery and batch scope, explicit project-wide reference view, exact batch keys/counts and stale confirmation checks, existing inspection and approval pathways reused.
- Phase 4: visible missing-keyframe cards, scoped generation and existing candidate histories, aspect-ratio-aware gallery, existing progressive jobs and viewer.
- Phase 5: focused motion workspace, existing sequence player and real preview request, keyframe strip, on-demand motion adjustment controls. Native engine and capabilities unchanged; no new interpolation or unverified subject-animation claims.
- Phase 6: focused audio workspace, planned cue lanes based on saved timing, existing local speech/recording/import controls and preparation. No new audio mixing, waveform analysis or editing engine is claimed; full scene-level audio editing/optional effects controls require runtime and capability review.
- Phase 7: direct scene/shot preview, readiness summary, version-specific approval using existing server checks, explicit whole-scene review option, correct Creative Studio refusal guidance. Existing approved master-composition snapshot is preserved. Independently immutable scene-version snapshots are not implemented: the current engine pins the approved composition, not standalone scene snapshots. Any new persistence mechanism requires additive migration design and tests.
- Phase 8: real operation status in shared sticky StepBar, inline progress, adjacent error link, cancellation feedback, scoped reference-batch stale selection checks; existing Jobs and retry mechanisms retained. Exhaustive batch/refusal/recovery audit remains pending.
- Phase 9: new tests/browser-scene-production-v2.mjs checks five workspaces, selection persistence, actual missing cards, sticky actions and 375/390/430/768/1280/1440px; existing navigator test updated for mobile selector. Added to browser script. Typecheck, build, Playwright, native HyperFrames output, visual acceptance and actual resource use NOT run. No local authenticated checkout/runtime in this connector session; GitHub workflow runs returned empty at inspected head. These are code and test additions, not verification evidence.
- No live AI/image generation, GPU-heavy operations, renderer invocation, deployment, paid API use, data migration or merge. Before release: run typecheck, targeted fixture/browser tests and actual approved video acceptance on the authenticated development environment; fix failures; reconcile both draft PRs' PROGRESS.md changes. Full phase completion is not claimed.

## Scene Production V2 — Phase 1 foundation (2026-12-10)

- Dedicated feature/scene-production-v2-foundation branch. Scene Production exposes five execution workspaces; the embedded CreativePlanner and production-owned creative generation/approval callbacks are removed. The read-only plan context routes to Creative Studio using the stable scene key. Individual scene plan approval/revocation and server-supported single-scene generation (including approved creative plans) remain available in Creative Studio. Production view and scene/shot selection are remembered; unplanned scenes are selectable in the existing scene selector.
- Browser regression specification updated for five workspaces and the scoped planning return. Source changes inspected; typecheck, build, browser tests and actual output are **not run**: this GitHub connector session has no authenticated local repository checkout or app runtime. Audio remains a focus within the existing animation workspace; full responsive redesign, independent audio workspace, and other phases remain pending. Existing server routes, data, artwork, renderer and provider settings untouched. No live generation, deploy or main merge. Review and runtime validation required before next phase.

## Carry visual choices into the art direction (2026-12-10) — branch feature/carry-visual-settings

- Script Writing now receives the rendering style and atmosphere from Create Video, and the Visual group from Research & Ideas.
- Chosen values fill the matching art fields: rendering style to Art style; Illustration technique, Visual complexity, Color palette, Lighting direction to Lighting style, Cinematic style to Camera aesthetic, Camera preferences to Composition preferences, Character and Environment design preferences to their rules. A chosen value wins over the script's own answer, which fills the other fields. Atmosphere is sent to the AI only, not mapped to a field.
- An approved direction is still never overwritten.
- Tests: `tests/script-art-direction.test.mjs` (10) with `staged-creative`, `creative-approval-boundary` and `creative-v2` (68 pass).
- Not verified: a live Script Writing run. The Empty Bus still has an empty approved direction.

## Script Writing proposes project art direction (2026-12-10) — branch feature/script-art-direction

- The script-writing schema now asks for the project art direction fields, and the draft keeps the returned fields. Previously the script step never asked for art direction, so the saved direction was always empty.
- An approved, locked or already filled direction is never overwritten by a new script. A salvaged script response keeps the returned direction.
- Tests: `tests/script-art-direction.test.mjs` (5) with `staged-creative`, `creative-approval-boundary` and `creative-v2` (63 pass in total).
- Not verified: a live Script Writing run on The Empty Bus. That needs explicit authorization and a memory check. The existing project still has an empty approved direction and must be filled by hand or regenerated.

## Migration report: approved projects with speech overflow (2026-12-10) — branch docs/migration-speech-overflow-report

## Script approval navigation gate (2026-12-10)

- Staged projects must have a saved script approval before Next or another Creative Studio navigation route can enter Visual Identity, Scene & Shot Planning, or Review & Approval. Research, Script Writing and Speech & Timing remain available for corrections. Older projects and approved plans retain their existing paths.
- Verified: typecheck, production build, and three isolated browser tests covering phone-width navigation, successful approval, and speech timing at desktop and phone widths. No provider calls, live project edits, merge, or deployment. Review gate pending.

Read-only check of the local workspace: 0 approved creative plans, so 0 projects need timing correction. Recorded in `docs/MIGRATION-SPEECH-OVERFLOW-REPORT.md`.

## Titles in the preview, music trims, scene-audio ducking (2026-12-10) — branch feature/music-mixing-titles

Status: built; draft; not merged. Browser checks and renders not run. Record: `docs/FEATURES-TITLES-TRIMS-MIXING.md`.

- Titles: one shared per-project setting for the export and the preview; the preview runs the cards on the export's clock.
- Music: start and end trims (migration v5), loop inside the trimmed span.
- Mixing: scene beds and sound effects duck under narration and dialogue, in export and preview.
- Tests: music-trims-titles 4 pass; master-audio, background-music, sequence, export and gate suites pass; typecheck passes.

## Creative Studio stepper validation, Phases 3 and 4: navigation and server enforcement (2026-12-10) — branch feature/stepper-enforcement-navigation

Status: implemented; stopped at the review gate. Not merged. Browser checks not run.

- Server: script approval and final creative approval refuse speech overflow with the shared message. A timing-blocked shot cannot be newly approved; composition and scene export exclude it. Approved projects are not revoked.
- Navigation: one gate on every tab change (top stepper, Next, shortcuts, restored tab). Visual Identity, Scenes and Review are locked while the script's speech overflows; Speech & Timing and earlier steps stay open. Reasons shown.
- Tests: `stepper-speech-gate` 3 pass; regression set 86 pass, 2 voice skips. Typecheck passes.
- Open: browser checks; Phase 5.

## Creative Studio stepper and approval validation, Phase 1: shared readiness evaluator (2026-12-10) — branch feature/creative-step-readiness

Status: implemented; stopped at the Phase 1 review gate. Not merged.

- `app/shared/creative-readiness.ts` (`evaluateCreativeReadiness`): pure; reuses `sceneTiming`/`estimateSeconds`; statuses, approval and forward flags, blocking and warning reasons, correction actions, scene and shot deficits, and the historical-approval flag. Not yet used by the UI or the server.
- Decisions D1 and D2 recorded in `docs/CREATIVE-STEPPER-VALIDATION.md`, with the approval hierarchy, the phase plan and the regression requirements.
- Tests: `tests/creative-readiness.test.mjs` 7 pass. Typecheck passes.
- Phase 2 (client): speech gate on Approve Script and Next: Visual Identity, with the explanation panel and correction actions. Server enforcement is Phase 4. Tests: readiness, speech-duration and speech-timing pass (17). Typecheck passes. Browser checks not run.
- Open: Phases 3 to 5.

## Scene Production stabilization, Phase 5: end-to-end validation (2026-12-10) — branch feature/scene-production-stabilization

Status: blocked on memory; not run. Memory pressure at warning (level 2), about 346 MB free, 6.8 GB of 7.2 GB swap. The runbook is in `docs/SCENE-PRODUCTION-STABILIZATION.md`.

## Scene Production stabilization, Phase 4: scene-scoped UX and the shared action lifecycle (2026-12-10) — branch feature/scene-production-stabilization

Status: implemented; stopped at the Phase 4 review gate. Not merged. Browser checks not run (memory at warning).

- CR-SP-007 / D3: the planning banner shows the selected scene; global blockers stay visible; a collapsible project-wide summary (collapsed by default) lists counts per scene and navigates to the affected scene and shot; creative approval and production readiness are labelled separately.
- CR-SP-006: `runLifecycle` (`app/client/action-lifecycle.ts`) used by Creative Studio `send` and Scene Production `act`. Message channels are not unified.
- Tests: `scene-banner-lifecycle` 3 pass; regression set 65 pass, 2 voice skips. Typecheck passes. The capability browser test opens the summary before the bulk actions.
- Open: browser checks (F6); Phase 5.

## Scene Production stabilization, Phase 3: scene readiness and approval dependencies (2026-12-10) — branch feature/scene-production-stabilization

Status: implemented; stopped at the Phase 3 review gate. Not merged. Browser checks not run (memory at warning).

- CR-SP-003: on a staged plan, a new shot approval needs its scene's plan approval (`scenePlanApproved`, `approveShots`). Each shot row reports `scenePlanApproved`. Already-approved shots keep their approval (D1).
- Client: the shot approval button is disabled with the reason while a scene's plan approval is missing.
- Tests: `tests/scene-plan-readiness.test.mjs` 2 pass; regression set 70 pass, 2 voice skips. Typecheck passes.
- Decision (approved by the user): already-approved shots keep their approval when their scene's plan approval lapses (D1).
- Open: CR-SP-006 and CR-SP-007 (Phase 4, not started); browser checks.

## Scene Production stabilization, Phase 2: scene-scoped editing, locking and regeneration (2026-12-10) — branch feature/scene-production-stabilization

Status: implemented; stopped at the Phase 2 review gate. Not merged. Browser checks not run (memory at warning).

- D1: an approved plan accepts a save only if it changes production content of existing scenes (`sceneScopedChange`, `saveDraft`). Approvals and the composition are fingerprint-based, so unchanged content keeps its approval.
- D2: one scene regenerated on an approved plan with `sceneId` and `confirmRegenerate` for an approved scene; a failure or stale revision changes nothing. Batch regeneration on an approved plan stays refused.
- CR-SP-001 and CR-SP-002: the embedded editor and single-scene planning are open on an approved plan; `Save scene edits` added on the scenes tab.
- Tests: `tests/scene-scoped-editing.test.mjs` 10 pass; `tests/creative-v2.test.mjs` 23 pass after one deliberate assertion change (unchanged saves are now accepted under D1). Typecheck passes.
- Consequence: CR-SP-003 (production approval ignores lapsed scene approvals) is now reachable; Phase 3 should follow before this is merged.

## Scene Production stabilization, Phase 1: state synchronization and selection (2026-12-10) — branch feature/scene-production-stabilization

Status: implemented; stopped at the Phase 1 review gate. Not merged. Browser fixtures F4 and F5 not run (memory at warning).

- CR-SP-004: the production sheet reloads when the creative plan's version or approval changes (`planVersion`, `studio.tsx`, `sequence-production.tsx`).
- CR-SP-005: Creative Studio remembers the scene by identity (plan id, or title when unplanned) via `app/shared/scene-selection.ts`; a removed scene falls back to the first scene and the stored key is replaced. The shot editor replaces a stored shot ID that is no longer in the scene.
- Approved decisions D1 to D3 are recorded in `docs/SCENE-PRODUCTION-STABILIZATION.md` for Phases 2 to 4. Not implemented here.
- Tests: `tests/scene-selection.test.mjs` 4 pass. Typecheck passes. No browser run.

## Scene Production stabilization, Phase 0: baseline, findings and plan (2026-12-10) — branch feature/scene-production-stabilization

Status: Phase 0 complete at the documentation level; stopped at the review gate. No code changed. Not pushed, no PR. Tests and browser reproduction not run (per the instruction in effect this session).

- Baseline: `main` at `1d851e0`; review baseline `1d851e06` is an ancestor. No open stabilization branch.
- Findings: all seven (CR-SP-001 to CR-SP-007) confirmed by reading the code. CR-SP-005 is partly confirmed; the stale shot-selection fallback still needs tracing in Phase 1. Record: `docs/SCENE-PRODUCTION-STABILIZATION.md`.
- Phase 0 deliverable still pending: fixtures F1 to F5 are described but not built, and the baseline test run has not been done.
- Decisions needed before Phase 1: D1 (scene edit after plan approval), D2 (regenerate one planned scene on an approved plan), D3 (scope of the planning banner).

## Export: caption styling, placement and intro and outro titles (2026-12-10) — branch feature/captions-titles

Status: implemented on a branch from `main`. Not merged. Render validation pending: memory was at warning, so no export was rendered.

- Caption styling and placement (embedded captions). New export options: caption size (small, medium, large) and position (bottom or top). Defaults (medium, bottom) reproduce the layout the export has always used. Applied in the composition script through the shared `captionLayout()` (`app/shared/export-look.ts`). Captions are drawn only for sequence shots, as before.
- Intro and outro title cards. New export options: intro and outro text (up to 120 characters; empty means no card) and their length (1 to 6 seconds). Cards are drawn on an opaque background with a 0.4 s fade. The timeline gains lead and tail time (`makeTimeline(scenes, fps, {lead, tail})`), so scenes, audio, captions and master audio move with the intro; the SRT and quality checks use the new length.
- Validation: `optionsInput` checks the new fields and defaults them when absent, so exports saved before this change still validate and keep their layout.
- Not built: titles in the browser preview. The preview does not show intro or outro cards, so the preview and export differ when a title is set. Titles are off by default, so the preview parity test is not affected.
- Tests: `tests/titles-captions.test.mjs` (8 pass). With `export`, `subtitles-timeline` and `master-audio`: 19 pass. Typecheck passes. The composition script was bundled with esbuild using the same imports the renderer uses.
- Not verified: an actual render with captions styled or titles set. The render tests (`export-12s`, `sequence-audio-acceptance`, `quality-60s`) were not run.

## Name: WanderHub in the product text (2026-12-10) — branch feature/rename-wanderhub-ui

Status: implemented on a branch from `main`. Not merged. Behaviour is unchanged: text and comments only.

- Renamed to WanderHub: the README prose, the comments that describe this app (CR-021 follow-up), and the export document title (`<title>WanderHub export</title>`). The page title, header and visible client text were already WanderHub.
- Kept as they are, on purpose: the `X-Wanderer` request header (client and server check it), the `WANDERER_*` environment names, the `wanderer.sqlite` data file and workspace folder (existing data and the local launch setup depend on them), browser storage keys (`wanderer.*`), the `wanderer` package name, temporary ComfyUI file prefixes, and the references to the original Wanderer application and its repository.
- Docs history (`docs/`, PROGRESS.md entries from earlier batches) still names the original application where it describes that history.
- Verification: typecheck passes; `node --check` on each edited file; heavy-lock-machine, remote-access and imagegen-fixtures tests, 11 pass.

## Stabilization batch 7: repair warning and caption checks (2026-12-10) — branch feature/scene-first-review-repair-captions

Status: implemented on a branch from `main`. Not merged. Browser checks pending (client build and Chrome runs were held while memory pressure was at warning).

- Repair for a missing background (decision by the user). A shot with no background is now a **warning** with a **Repair** button, not an unlisted "unverified" item. Creative plan approval is not blocked; the shot's approval and export stay blocked by the sequence readiness check (CR-020 decision). Changed: `app/shared/creative-review.ts` (severity `Warning` for the missing-background issue), `app/client/creative.tsx` (the row's button is labelled Repair; the warning heading says "not blocking plan approval"). Test: `tests/missing-background-warning.test.mjs` (1 pass).
- Browser capability suite (`tests/browser-production-capability.mjs`): its three repair tests were kept as written. They should now find the Repair button on the warning row. Not run yet; it is still not in CI and needs a rebuilt client and a browser run once memory allows.
- Captions. Captions were already built end to end: the export offers off, embedded or SRT, sequence cues come from speech captions, and the project has a captions toggle. The open item was verification, not a missing feature. Added `tests/subtitles-timeline.test.mjs` (2 pass): cues are placed on the master timeline, blank and zero-length cues are dropped, and angle brackets are cleaned. Caption styling and placement are not built; the export has no such options.
- UI name. The page title is already "WanderHub • AI Cinematic Studio". The remaining "Wanderer" names are inherited and unchanged (the `X-Wanderer` header, `WANDERER_*` environment names, `wanderer.sqlite`, the workspace folder).
- Still open after this batch: CR-007 (deferred by the user), the browser runs listed above, and the narration and dialogue mixing check, which needs a render.
- Verification: typecheck passes. Targeted tests: creative, sequence, approval and the two new files, 113 pass, 2 voice skips.

## CR-017: approved scene library (2026-12-10) — branch feature/scene-first-cr-017

Status: first CR-017 feature implemented. Verification is limited to typecheck and node tests, because the browser checks were stopped for memory and the request was to proceed without them. The UI has not been viewed in a browser, and the client bundle has not been rebuilt, so the panel will not appear in the running app until the client is rebuilt.

- `app/shared/scene-library.ts`: pure rule. A scene is in the library when its shots are approved, in plan order, with its length and the total. Tests: `tests/scene-library.test.mjs` (3 tests pass).
- `app/client/scene-library.tsx`: read-only "Approved scenes" panel in Video Production, above the master timeline. It lists approved scenes, their total length, and which scenes are not yet approved. Editing stays in Scene Production and the timeline.
- `app/client/sequence-production.tsx`: shows the panel in review mode, and the planning prop now carries each scene's length.
- Typecheck passes.
- Transitions (second CR-017 feature): a per-shot "Dip to black at this shot's start and end" option in the master timeline editor. It is additive: it adds to a transition the plan already set, and never removes one. The server stores it in the composition edits and applies it with the existing shot-level "Dip to black" rendering, so no render code changed. Tests: `tests/composition-transition.test.mjs` (5 pass). `tests/sequence-composition`, `sequence-production`, `approved-versions` and `workflow` pass with it (28 of 30, 2 voice skips). The render tests (export-12s, scene-12s, sequence-audio-acceptance) were not run. The editor checkbox is not browser-checked.
- Remaining CR-017 features, not started: background music, narration and dialogue mixing beyond gain, sound effects, captions, intro and outro.

## Decisions: missing background, app name, lock limitation (2026-12-10) — branch feature/scene-first-decisions

Status: decided and implemented; browser checks pending memory recovery.

- CR-020, a shot with no background. Decision: it is a warning in the plan, and it blocks that shot's approval and export. Creative plan approval is not blocked, which keeps the Phase 2 rule that approval does not need every shot complete. The server already refuses to approve or export such a shot (`app/server/sequence/assemble.mjs`), so the change is in the message: the readiness text now says that approval and export stay blocked until the shot is covered. The capability suite (`tests/browser-production-capability.mjs`) still expects the repair row in the blocking list; its expectations need updating when it runs. It stays out of CI until then.
- CR-021, app name. Decision: rename the visible UI to WanderHub. Changed: the page title, the header wordmark, visible messages, and download file names (`WanderHub-export.mp4`, `WanderHub-captions.srt`, `WanderHub-thumbnail`). Kept: the `X-Wanderer` request header (the server reads it), `WANDERER_*` environment settings, the `wanderer.sqlite` data file, the package name, and the server and terminal messages in `app/server` and `scripts/start.mjs`. Server and terminal messages are renamed too (visible strings in `app/server` and `scripts/start.mjs`; comments are unchanged). Kept on purpose: `X-Wanderer` (read by the server), `WANDERER_*` settings, `wanderer.sqlite`, the lowercase `wanderer-ref-` filename pattern that the server matches, the Codex client identifier `wanderer`, and the internal title of the export composition, which could change the export cache.
- CR-002, the original-repository limitation. Decision: documented in the README ("Limits"). The original Wanderer repository is not changed. Changing it needs separate authorization.
- Verification: typecheck passes. Node tests: creative-v2, creative-approval-boundary, remote-access and sequence-production, 43 of 44 pass, 1 skipped (voice). After the server rename, the targeted set (remote-access, workspace-isolation, imagegen, image-generation-v2, creative-v2, sequence-production, heavy-lock-machine) passes 126 of 127, 1 skipped (voice). Browser checks pending memory recovery.

## CR-004: scene and shot planning inside Scene Production (2026-12-10) — branch feature/scene-first-cr-004

Status: code complete and typechecked. Browser verification not yet run: the Mac is at memory warning level, and the browser suites need a rebuilt client. Stacked on `feature/scene-first-cr-002`. Not merged.

- Before: the Scene & Shot Planning step in Scene Production had a button that sent the user back to Creative Studio (`jump(0)`).
- After: `CreativePlanner` takes `scopedTab`, `sceneIndex` and `onSceneChange`. With `scopedTab="scenes"`, the planner shows only the scene and shot plan, and its header and tab bar are hidden. The selected scene comes from Scene Production. Story, script and brief stay in Creative Studio.
- `studio.tsx`: the planner element is built once in `renderPlanner(scope?)`. Creative Studio calls it without a scope, as before. Scene Production receives `renderPlanner` and calls it with the selected scene.
- `sequence-production.tsx`: when `renderPlanner` is provided, the Planning step shows the embedded planner under the scene list (`.seq-planning-editor`) and no longer shows the redirect button. The per-scene approval controls are unchanged.
- No planning engine was duplicated: generation, editing, review and approval all use the existing planner code.
- Test updated: `tests/browser-simple-steps.mjs` expects the embedded editor and no redirect button. It has not been run yet.
- Verification so far: typecheck passes.
- Still to do when memory allows: rebuild the client, run `browser-simple-steps`, `browser-scene-navigator`, `browser-sequence-controls` and the Creative Studio browser suites, and check the planning actions in the browser. Also run the full unit suite.

## CR-002: machine-wide heavy-job lock, WanderHub side (2026-12-10) — branch feature/scene-first-cr-002

Status: implemented for WanderHub. Partly done: the original Wanderer does not read the lock file, so that combination is still not prevented. Documented as a limitation.

- `app/server/heavy-lock.mjs`: the database lock is kept. A machine-wide lock file (`heavy-job.lock`) is added when `lockDir` is set. Acquisition creates the file exclusively, records owner, kind, pid, host and heartbeat, and refuses another live holder. A dead process on this Mac, a stale heartbeat or a damaged file is replaced. Heartbeat, release, releaseKind, transfer and holder keep the file in step with the database row.
- `app/server/index.mjs`: `start({machineLock})`. Off by default, so tests keep their own locks. When on, the lock folder is `WANDERER_LOCK_DIR` or `~/Library/Application Support/WanderHub/locks`. `scripts/start.mjs` and the server's main entry turn it on.
- Project databases stay separate. Only the lock folder is shared.
- Tests: `tests/heavy-lock-machine.test.mjs` (6 tests). Two workspaces on one lock folder: a job in one blocks the other; release lets the other start; a stale holder is replaced after the stale interval; regular heartbeats hold the lock; a dead holder is replaced at once; a damaged file is replaced. Also `tests/imagegen.test.mjs` and `tests/image-generation-v2.test.mjs`. 80 of 80 pass in the three files.
- Not run: the full unit suite. It includes video renders, and the Mac was still at memory warning. It should run once memory is back to normal.
- Limitation to document: a job started by the original Wanderer app is not seen by this lock. Changing the original repository needs separate authorization.

## Stabilization batch 6: request checks, CI coverage and repository identity (2026-12-10) — branch feature/scene-first-batch-6

Status: accepted by the user (2026-12-10) with the open items recorded below. CR-007, the capability browser suite (not in CI), the repair-dialog decision and the UI name remain open. Stacked on `feature/scene-first-batch-5`. Not merged.

- CR-019 done. `requestAccess` returned early for every method except POST, so DELETE, PUT and PATCH skipped the origin and `X-Wanderer` checks. All state-changing methods (POST, PUT, PATCH, DELETE) now get the same checks; reads still need neither. Test: `tests/remote-access.test.mjs` "every state-changing method uses the same origin and Wanderer-header checks, including DELETE". On the original code a PUT without the header returned 404 instead of 403, so the test fails there and passes now. Client requests all send `X-Wanderer`, so the app is unaffected.
- CR-020 partly done.
  - `tests/browser-workflow.mjs` was stale: it used the retired draft shape, a project created without a Creative config, and labels that no longer exist ("Timeline editor", "Visuals and animation workspaces"). Rewritten around the current flow: gating before approval, then the four stages at 1440 and 390 px with no overflow. Passes.
  - `tests/browser-speech-warnings.mjs` matched two `.speech-warnings` elements after the "Keep or lengthen" group was added. It now selects the status panel. Passes.
  - `tests/browser-production-capability.mjs` is still failing and is NOT in CI. Cause: a shot with no background gets severity "Unverified" in `creative-review.ts` (`add(issue.blocking?'Blocking':'Unverified', …)`), so its row is in the warnings list, not the blocking list the test reads. Whether missing background should block (and show Repair) is a product decision, so the three dialog tests were not rewritten. Decision needed.
  - CI: `npm run test:browser` now runs `browser.mjs` and 17 browser suites (the `tests/browser-*.mjs` files that pass, including the new export-parity, master-timeline and workflow suites). `.github/workflows/ci.yml` runs `npm run test:browser` once instead of the four explicit files. The job timeout went from 20 to 45 minutes. This has not been run on the GitHub runner; the Linux runner may differ.
  - Baseline on this Mac mini, before the CI change: all 16 suites passed except `browser-speech-warnings` (fixed above) and the capability suite (not in CI).
- CR-021 partly done.
  - `package.json` repository, homepage and bugs URLs now point at `jeromeongcz/wanderhub`. The package name `wanderer` is kept because it is internal. `docs/PHASE-10.md` PR links now point at the WanderHub repository.
  - README: the provenance line no longer says "not yet validated by build or tests". The original repository stays named as the source of the import.
  - Node requirement: `engines` stays `>=24` (CI uses 24). Decision (2026-12-10): keep `>=24`; this Mac mini must start the app with Node 24 or newer, not the default Node 22. Measured: the unit suite passes on Node 25.2.1 (518 pass, 0 fail, 2 skipped) and on Node 22.23.1 (518, 0, 2). The Mac mini's default `node` in a new shell is 22.23.1, which does not match the declared requirement. The README now says so and names Homebrew `node@25`. Decision needed: keep `>=24` and use Node 24 or newer, or lower the requirement to what was verified.
  - Not changed: the UI name "Wanderer" (page title `Wanderer • AI Cinematic Studio`, in-app text), `WANDERER_*` environment names, the data file name `wanderer.sqlite` and the workspace folder. These are inherited behaviour that the startup scripts and existing data depend on. Renaming the product in the UI is a decision for the user.
  - Historical docs (ROADMAP-*, SCENE-FIRST-PRODUCTION, the PR references in this file) still name the original repository where they describe its history.
- Verification: typecheck passes. Unit suite on Node 25.2.1: 518 pass, 0 fail, 2 skipped (the two speech-voice tests). `npm run test:browser` on the rebuilt client: 36 of 36 browser tests pass.

## Stabilization batch 5: export parity and the master timeline (2026-12-10) — branch feature/scene-first-batch-5

Status: accepted by the user (2026-12-10). CR-018 done for the sampled times; CR-017 partly done (master timeline only). Remaining CR-017 items are open. Batch 6 has not been started. Stacked on `feature/scene-first-batch-4`. Not merged.

- CR-018 done for shot boundaries and sampled times. `tests/browser-export-parity.mjs` exports the 12-second scene at 24 and 30 fps, seeks the preview to 0, 1, 2, 3, 4, 7, 10 and 11.5 seconds, and compares each preview canvas with the export frame at the same time (128x72 greyscale). Same-frame differences are about 2.7 to 3.0 (colour conversion and scaling floor, asserted at 4 or less); a frame two seconds away is at least 0.5 further. The fixture now has a `distinct` option so each artwork differs; the default stays white.
  - Not covered: keyframe boundaries (this fixture has no character keyframes), motion-state boundaries, trimmed regions, transitions, audio synchronisation, and caption placement. Frame-exact timing is not proven: one frame of motion on this content is below the metric's resolution, so the neighbour frames cannot be told apart. Those items need a fixture with faster motion and a separate audio check.
- CR-017 partly done. Already present before this batch: trim, order (drag and buttons), layer visibility, per-track gain, undo and redo, save and reset. Added: a graphical master timeline (`app/shared/master-timeline.ts`, rendered above the shot list in the Multitrack timeline). Each shot takes its trimmed share of the total; the strip follows trim edits and Undo. Tests: `tests/master-timeline.test.mjs` (geometry) and `tests/browser-master-timeline.mjs` (in the browser, at Video Production).
  - Not done: approved scene library, transitions, background music, narration and dialogue mixing beyond per-track gain, sound effects, captions, intro and outro. Each needs a decision or new backend support, so none was started here.
- Correction to batch 4: its browser runs used a stale client bundle (the server serves `dist/`, which had not been rebuilt). The CR-013 claim was not tested against the new code until this batch. On the rebuilt client, `browser-simple-steps`, `browser-sequence-controls` and the parity suite pass (18 of 18).
- Verification: typecheck passes. Unit suite: 517 pass, 0 fail, 2 skipped (local speech voices). Browser: 18 of 18 on the rebuilt client (see above), plus `browser-master-timeline` passing.

## Stabilization batch 4: audio focus and scene audio (2026-12-10) — branch feature/scene-first-batch-4

Status: accepted by the user (2026-12-10). CR-013 and CR-016 (sequence audio) done; CR-007 not started and awaiting a motion decision. Batch 5 has not been started. Stacked on `feature/scene-first-batch-3`. Not merged. CR-007 is not started: it needs a motion decision from the user.

- CR-013 done. The Audio & Effects step scrolled to `document.querySelector('audio')`, the first audio element on the whole page. It now searches only this production's root element (`productionRoot`). Verified by typecheck and by `browser-simple-steps` and `browser-sequence-controls` (16 of 16). No test isolates the scoping itself.
- CR-016 done for sequence audio. `tests/sequence-audio-acceptance.test.mjs` imports a 1-second local WAV into the project, prepares every narration cue from it (no speech engine), composes and exports the 12-second scene, and checks the file: an AAC audio stream of 12.0 s, and the export's own quality report shows a real peak (-20.3 dB) and no clipping. The earlier attempt used a scene ambience bed. That path is legacy only: sequence exports set `sound: null` on every shot, and the client has no bed synthesis for sequence projects. Scene beds are not carried into sequence exports; that stays a documented limitation unless you ask for it. The fixture gained an `audio` option (default off).
- CR-007 not started (motion decision pending).
- Verification: typecheck passes. Unit suite: 514 pass, 0 fail, 2 skipped (the local speech-voice tests). Browser: `browser-simple-steps` and `browser-sequence-controls` pass (16 of 16).

## Stabilization batch 3: approved versions protected (2026-12-10) — branch feature/scene-first-batch-3

Status: accepted by the user (2026-12-10). Batch 4 has not been started. Stacked on `feature/scene-first-batch-2`. Not merged.

- CR-008 done. The approved composition is the master whenever one exists. `masterShots` returns the pinned shots and lists as pending each shot whose working revision differs from its approved signature, or whose working version no longer compiles. Editing, the basis check and export all use the approved master, so a working revision no longer makes the timeline stale. Shot previews still show the working revision. Test: `tests/approved-versions.test.mjs` (the approved master and basis stay unchanged while a revision is pending, and a timeline save and preview still work).
- CR-009 done for the deletion path. `DELETE /assets/:id` refuses artwork whose id appears in an approved composition snapshot (409, "part of an approved composition"). The snapshot is JSON, so foreign keys do not see it. Test: `tests/approved-versions.test.mjs`.
- CR-010 done. Shot approval requires `expectedVersions` (400 when absent) and still matches them against the current fingerprints (409 when stale). The Approve button is disabled until a preview exists and sends only the reviewed versions. The fallback to working fingerprints is removed. Tests: `tests/approved-versions.test.mjs`; `tests/image-generation-v2.test.mjs` now passes the reviewed versions to its two approval calls.
- Verification: `npm run typecheck` passes. Full unit suite: 513 pass, 0 fail, 2 skipped (the local voice tests). Browser: `browser-sequence-controls`, `browser-action-render` and `browser-repair-render` pass (17 of 17) with the cached Chrome for Testing path.
- Not changed: CR-013, CR-016 and the other batch 4–6 items. CR-004 editing of shots inside Scene Production is still open.

## Stabilization batch 2: artwork generation, timing, selection and scene status (2026-12-10) — branch feature/scene-first-batch-2

Status: Batch 2 accepted by the user (2026-12-10), with CR-014 partly done as recorded above. Batch 3 was started afterwards on feature/scene-first-batch-3. The branch is not merged; merge needs separate authorization.

Batch 2 is stacked on `feature/scene-first-stabilization` (batch 1).

- CR-005 done. Generation now has explicit intents: `all` (every frame in scope, new candidates, approved artwork kept), `missing`, `regenerate`, and `another` (one frame). Selection is one exported function, `generationTargets`. Generate All sends `intent: 'all'`. A four-keyframe shot with two existing and two missing images yields 4, 2, 1 and 2 for all, missing, another and regenerate (`tests/generation-intent.test.mjs`). The confirmation and budget count follow the same intent.
- CR-006 done on the client. The keyframe time comes from the shared helper `keyframeSeconds` (app/shared/keyframe-time.ts), which uses the same timing as playback: authored pose times when they exist, otherwise an even span. The time is aligned to output frame boundaries and is null when unknown (`tests/keyframe-time.test.mjs`, 24 and 30 fps, including the review's 0 / 1.33 / 2.67 / 3.96 example).
- CR-011 done. The scene and shot selection is remembered per project. By default it is the first scene with an unapproved shot, and that scene's first unapproved shot. Two existing tests that assumed project-wide scope now choose All shots first.
- CR-012 done for the statuses that the records support: Not planned, Planning complete, Artwork pending, Ready for review, Completed (`tests/scene-status.test.mjs`). Each scene shows its length. Reference, motion and audio readiness are not derived yet.
- CR-014 partly done. The selected scene's title, length and shot count now head the gallery. The thumbnails, timestamps, approval pills, full-size preview and Generate counts were already present and are not re-tested here. Advanced controls were already in disclosures (Phase 10).
- CR-015 done for failures. `tests/generation-failures.test.mjs` runs a batch with one failed frame (4 saved, 1 failed, failure named in the job detail), retries only the failed frame through image-retry, and shows that a later failed generation for an approved frame leaves the approval in place. Progressive display remains covered by the existing mobile-gallery test.

Verification: typecheck and build pass. `npm test` 510 tests, 508 pass, 0 fail, 2 skipped. `npm run test:browser` 15 of 15. The CI browser suites pass.

## Stabilization: code review verification and Batch 1 (2026-12-10) — branch feature/scene-first-stabilization

Status: Batch 1 accepted by the user (2026-12-10). Batch 2 has not been started. The stabilization branch is not merged; merge needs separate authorization.

Review verified against main `7c85897`. Status per finding: Confirmed (21 of 21 confirmed or confirmed as a gap; none already fixed or not reproducible).

Batch 1 (authorized; decisions taken as defaults and listed below for redirection):
- CR-001 done. Startup no longer discovers `../Wanderer/workspace` or stops another app's launchd service. The default port is 4318. Another workspace is used only through `WANDERER_DATA_DIR`. Covered by `tests/workspace-isolation.test.mjs`. Docs and `.env.example` updated to 4318.
- CR-003 done. Reproduced first at runtime: after creative approval, scene-shot planning returned 409 "Unlock the approved plan before making a new draft", and an approved plan with no shot plans returned 409 from Scene Production. Fixed: planning an unplanned scene no longer requires unlocking, and the job result may land while the plan stays approved; the planned scenes' content still needs a repeat approval; an approved plan with a scene outline opens Scene Production. Covered by `tests/scene-planning-after-approval.test.mjs` (2 tests).
- CR-004 partly done (decision taken: per-scene approval). Scene Production now has a shot planning panel: each scene shows Not planned, Planned or Approved, with Approve shots, Revoke approval, and Plan or Edit shots in Creative Studio. Approval is stored per scene with a fingerprint of its plan, so re-planning lapses it (covered by `tests/scene-shot-approval.test.mjs`). Generation: an unplanned scene shows Generate shots in Scene Production, behind a confirmation. It runs the same creative generation for that one scene (the planner-free path; the server accepts a single scene id while the plan is approved, and only for unplanned scenes). Editing still happens in Creative Studio's scenes tab, which opens with that scene selected. Not browser-tested: the Generate button only appears for staged plans, and the browser fixture is not staged (the server path is tested in scene-shot-approval.test.mjs).

Decisions taken as defaults (redirect if wrong): CR-002 documented as a limitation until Wanderer participates; CR-009 deletion of assets used by approved versions to be blocked, not archived; CR-021 `engines` stays `>=24`; CR-007 deferred until the production motion method is chosen.

Verification: `npm test` 500 tests, 497 pass; one macOS narrator test timed out in the full run and passed alone twice (timing under load). `npm run test:browser` 15 of 15; CI browser suites and the Phase 10 browser suites pass.

## Scene-first Phase 10: six sequential Scene Production steps (2026-12-10) — branch feature/scene-first-phase-10

Status: accepted by the user at the phase boundary (2026-12-10). Not merged; merge needs separate authorization.

Implements the first part of the UI/UX simplicity revision (`SCENE-FIRST-PRODUCTION.md`, Phase 10). Branched from the docs branch.

- The four workspace buttons are now six sequential steps: Scene & Shot Planning, Reference Artwork, Artwork & Keyframes, Motion & Animation, Audio & Effects, Preview & Approval. Each step opens an existing workspace. Accessible names are the step labels, and the step bar has no numbers or hints.
- Step 1 opens Creative Studio, where shots are planned. Step 5 opens the motion workspace and scrolls to its audio section. No separate audio workspace was built.
- Test selectors were renamed to the step labels in `browser-scene-12s`, `browser-repair-render`, `browser-action-render` and `browser-sequence-controls`.
- New test: `tests/browser-simple-steps.mjs`: the six steps in order, each step's pressed state, and the planning link back to Creative Studio.

Verification: typecheck and build pass. `npm run test:browser` 15 of 15. The CI browser suites and the 12-second, navigator and artwork scope tests pass. `npm test` 494 tests, 491 pass, 0 fail, 3 skipped (speech-voice variance).

Remaining revision items (approved 2026-12-10), status:
- Done: the jobs queue sits behind a "Jobs and progress" disclosure in the right column. It opens while a job is running and stays closed otherwise. The progress bar stays visible. Covered in `browser-simple-steps`.
- Already present, now standard: the approval pill on each artwork thumbnail, the "Frame N" label, the full-size preview, and the Generate All and Generate Missing counts. Existing tests cover them, not new ones.
- Done (continued): each gallery thumbnail shows its time within the shot ("Frame N · t s"). It is computed in the client from the sequence span and the number of states, so no server data or approvals change. Frames without per-state timing show only the frame number. The AI review on each card is an expandable "AI review" section, closed by default. Prompts, seeds, version comparison and artwork import were already inside the closed "Advanced frame tools" disclosure. Covered in `browser-simple-steps` (uses a full-frame fixture).
- Kept visible by design: the "Generate artwork for selection" card (Generate All and Generate Missing with counts) and the progress statistics, which the revision requires.
- Satisfied by existing expandable sections (checked in `browser-simple-steps`): identity settings, conditioning and prompts sit in the closed "Advanced frame tools" disclosure; the advanced motion tools are a closed "Advanced animation tools" disclosure; the composition timeline sits in a closed "Multitrack timeline" section. No separate dialog was added, to avoid duplicating these. Video Production is unchanged.
- Limit: frames without per-state timing show only the frame number.

## Scene-first Phase 9: local 60-second measurement, gate not met (2026-12-10) — branch feature/scene-first-phase-9

Phase 9 measures a 60-second, six-scene, twelve-shot production run locally. The publishable-story gate needs live artwork and provider runs, which are not authorized, so it is not met.

- `tests/quality-60s.mjs` (opt-in, `npm run quality:60s`) runs plan, artwork preparation, approvals, composition and two native 720p/30 fps exports with local synthetic PNGs. It writes `benchmarks/quality-60s/results.json`.
- Measured: 60.0 s, 1800 frames, 1280×720 H.264. Two real renders took 80.8 s and 80.3 s, with identical frame-content hashes on this host. Peak process-tree memory was about 1.6 GB. Failed jobs: 0. Manual UI actions: 0. Provider requests and tokens: 0.
- Export cache: identical completed manifests are reused. Run B gives run A's history row a new fingerprint in the throwaway workspace, so it renders for real.
- Not measured: publishable artwork (the production reuses one background, so `artworkImages` is 1), motion quality, character consistency, live generation time and tokens, cross-host reliability, and retries under load. See `benchmarks/quality-60s/README.md`.

Verification: the measurement test passes. The opt-in test is skipped in `npm test`, so no unit or browser suite changed; no app code changed in this phase.

## Scene-first Phase 8: native export of the 12-second scene matches its preview (2026-12-10) — branch feature/scene-first-phase-8

Phase 8 renders the 12-second four-shot scene with the existing native HyperFrames export, then checks it against the approved preview. No app code changed.

- `tests/export-12s.test.mjs` (native render, 720p, 30 fps, draft quality, captions off, Cut transition):
  - The MP4 runs 12 seconds, with 360 frames, 1280×720 and H.264. The duration matches the composition preview within 0.05 s, and the frame count equals the preview length times the frame rate.
  - Shot timing is continuous: each shot starts where the previous one ends.
  - The export is in history as completed, with its options and 360 of 360 frames done.
  - A publishing kit saves a title, description, hashtag and a project image as the thumbnail. No platform is contacted.

Verification: `npm test` 494 tests, 491 pass, 0 fail, 3 skipped (speech-voice variance). The native render ran on the Mac mini with Chrome for Testing and the bundled FFmpeg.

Not verified:
- Per-shot content parity. The shots reuse one background asset, and the mock artwork is uniform, so a sampled frame cannot show which shot it belongs to. Parity here is timing, duration and frame count only.
- The quality review screen and the final-quality option (`quality.mjs`).
- Platform publishing. The kit is manual metadata only, by design.

## Scene-first Phase 7: approved versions pinned in the master timeline (2026-12-10) — branch feature/scene-first-phase-7

Phase 7 implements the spec's rule that a scene revision must not silently replace an approved version in the master. Before this change, a custom timeline refused to render after a source change, but the default timeline followed the revision immediately, with only the composition approval revoked.

- `approveComposition` stores a snapshot of the compiled shots and their signatures in `sequence_compose_approvals.snapshot`. The column is added idempotently. Approvals made before the column exists fall back to the current shots.
- While a shot's signature differs from its approved one, or a shot has been removed, the master (composition preview and project export) uses the pinned snapshot. The master reports the pending shot IDs as `pending` in the composition response. Shot-level previews still show the revision.
- Approving the composition again replaces the pinned versions. Until then the composition approval stays revoked.
- `SequenceComposition` shows a status line when revisions are waiting. It sits inside the collapsed "Multitrack timeline" section.
- New test: `tests/video-production-pin.test.mjs`. It checks that the revised shot differs in the shot preview, that the master keeps the approved shot, that the pending list names the shot, and that re-approval replaces it.

Verification: typecheck and build pass. `npm test`: 493 tests, 490 pass, 0 fail, 3 skipped (speech-voice variance). `npm run test:browser`: 15 of 15 pass. The CI browser suites and the 12-second scene browser test pass.

Not built (spec Phase 7): transitions, background music and audio mixing beyond per-track gains, captions and subtitles controls, titles, intros and outros, color adjustments, and an approved-scene library picker. The existing timeline supports drag reordering, per-shot trim windows, layer visibility, per-track gains, undo and redo.

Not verified: the pending-revision status line in a browser, and export of the pinned master (Phase 8).

## Scene-first Phase 6: a 12-second four-shot scene plays, reviews and composes (2026-12-10) — branch feature/scene-first-phase-6

Phase 6 builds one complete 12-second scene with four shots (4, 3, 3 and 2 seconds) through the existing pipeline. Artwork comes from local PNG uploads and is prepared locally. No live generation and no provider calls.

- `tests/scene-12s.test.mjs`: the sheet lists the four shots at 4, 3, 3 and 2 seconds (12 in total). The 30 fps preview spans 0–12 seconds in four ranges, and every shot boundary falls on a whole frame. Shot approvals and composition approval both succeed. A local ambience bed for the scene synthesizes as a 12-second track. A second request reuses it instead of generating it again.
- `tests/browser-scene-12s.mjs`: from the scene navigator, the scene's "Preview selected scene" opens the player. Its position range maximum is 12, with no page errors.
- Test support: `forestPlan({shotLengths})` and `sequenceControlFixture({shotLengths, duration})`. Defaults are unchanged.

Verification: typecheck and build pass. `npm test`: 492 tests, 489 pass, 0 fail, 3 skipped (speech-voice variance). `npm run test:browser`: 15 of 15 pass. The CI browser suites pass, and so do the navigator and artwork scope tests.

Not verified in this phase:
- Narration, dialogue and sound effects in the 12-second scene. The fixture removes them, and only the ambience bed was added.
- The native export (MP4) of this scene and its parity with the preview. That is Phase 8.
- Authored action states with a 24 fps preview. The tests use 30 fps throughout.
- The master video timeline, which is Phase 7.

## Scene-first Phase 5: motion gate evaluated, not passed (2026-12-10) — branch feature/scene-first-phase-5

Phase 5 asked whether an automatic pixel check can reject crossfades used for required subject movement and accept real movement. It cannot, and no gate was added.

- `benchmarks/phase0/src/motion-diagnostic.mjs` is a diagnostic only. Per 4×4 tile it checks whether a shifted copy of the previous 192×108 frame matches (up to ±6 px). It tests translation.
- On the six existing renders it detects the walk's scrolling background. It does not detect the press arm or the door panels, which are rotating or occluded, and it classifies their real motion the same as a crossfade. A pixel gate would be wrong in both directions.
- `benchmarks/phase0/motion-diagnostic.test.mjs` (3 tests) checks translation, crossfade, exposure change and identical frames. The phase0 suite passes, 7 of 7.
- `benchmarks/phase0/MOTION-FEASIBILITY.md` has the sweep table, the findings and three options for the next decision: per-frame rig state for procedural rigs, a sub-pixel method for imported clips (needs a justified dependency), or human review with the metrics as support.

Decision (per-frame rig state): `motion/scene.js` now exposes the articulated state of the three prototypes through `window.__rigState(t)`, and the drawing uses the same values. `motion/verify-rig.mjs` (`npm run verify:rig`) samples it at 30 fps and checks each action's own rules. The walk, press and doors rig variants pass. The keyframe-crossfade variants fail on the same data: feet lift, arms and hips stall, the button is missed, and holds of 0.5–1 s appear. A negative control (zero walk amplitude) fails. Re-rendering the rig variants gives the same continuity numbers as before the refactor. Results are in `motion/results/rig-*.json`, and the report is in MOTION-FEASIBILITY.md.

Limits: this verifies the authored state of procedural prototypes. Pixels were not verified automatically. Imported clips and the production renderer's sequence methods have no state export yet, so the gate does not cover them.

Not done: continuous-movement improvements in the production renderer, motion editing, and changes to clip import. Scene import already accepts MP4 and WebM (README); it was not re-tested here. No app code changed, so the app suites were not re-run in this phase.

## Scene-first Phase 4: artwork and keyframe actions named by scope (2026-12-10) — branch feature/scene-first-phase-4

Phase 4 started from existing generation: scope-based artwork generation, per-frame "Generate a new version", the reference batches (missing, updated, regenerate) and the approval-keeping confirmations already exist. The change is the naming and scope of the artwork actions.

- With a shot selected, the missing-artwork button reads "Generate Missing Keyframes (N)". Otherwise it reads "Generate All Missing Artwork (N)". The `aria-label` "Generate missing artwork" is unchanged.
- The old "Regenerate N existing frames in selection" button is now "Generate All Keyframes (N)" at shot scope and "Generate All Artwork (N)" otherwise. It covers every frame in the selection and creates new candidates. Its confirmation keeps existing drafts and approved artwork.
- New test: `tests/browser-artwork-scope.mjs`. It checks the names and counts at project and shot scope, and the approved-artwork copy in the confirmation. It cancels the dialog, so nothing is generated.
- `tests/browser-sequence-controls.mjs` waited for the old name; it now waits for the new one.

Verification: typecheck and build pass. `npm run test:browser` 15 of 15 pass. The CI browser suites pass. `npm test` 491 tests, 488 pass, 0 fail, 3 skipped (speech-voice variance).

Not verified in this phase: progressive display of completed candidates, the latest candidate shown when nothing is approved, and reference scope at the iPhone width with real projects. These predate this phase; no change was made to them, and they were not re-tested here.

## Scene-first Phase 3: Scene Production navigator (2026-12-10) — branch feature/scene-first-phase-3

Phase 3 started from the existing Scene Production workspace (`sequence-production.tsx`) and reused its state. It is partial against the spec's layout.

- New `app/client/scene-navigator.tsx`: a left navigator with every scene (shot count, total seconds), an "All scenes" choice, and the shots of the selected scene. It is collapsible. Selecting a scene or shot sets the same selection the Scene and Shot fields use. It does not edit the plan.
- The Scene Production render is wrapped in a two-column `.scene-production` grid (`studio.css`). Review-only composition keeps its single column. Under 870px the navigator stacks above the workspace.
- New test: `tests/browser-scene-navigator.mjs` (desktop and mobile widths).

Verification: typecheck and build pass. `npm run test:browser` 15 of 15. CI browser suites pass, including `browser-speech-approval`. The new navigator test passes at both widths. `npm test` 491 tests, 490 pass, 0 fail, 1 skipped (speech-voice variance).

Not built yet (spec Phase 3):
- Shot tabs Direction, Artwork & Keyframes, Motion, Audio and Preview. The existing workspaces (References, Artwork, Animation, Scene Preview) are unchanged.
- The bottom multitrack timeline of shots, dialogue, narration and sound effects.
- A separate right-hand inspector and resizable panels.
- Scene and shot management (reorder, duration, duplicate) remains in Creative Studio. Moving it changes plan invalidation and approval, so it needs a decision first.
- Per-scene completion status. Shot-level approval state is not mapped to the navigator yet.

## Scene-first Phase 2: creative approval no longer waits for every scene's shots (2026-12-10) — branch feature/scene-first-phase-2

Phase 2 only, branched from `feature/scene-first-phase-1` (stacked: PR #2 carries Phases 0–1 until merged).

- Creative approval needs the approved script and scene outlines. It no longer needs every scene's shot plan. `approve` checks `staging.scriptApproved`; scenes whose shots are still open are validated without the sequence requirement (`validateProduction` `openScenes`) and skip the speech match. The Review tab, approve button and forward button follow script approval. Per-scene shot planning stays in Creative Studio until Scene Production takes it over in Phase 3.
- Labels: "Approve & Continue to Scene Production" and "Continue to Scene Production". The "Scene shots planned" count is informational only.
- Approved script immutability was already enforced on the server (narrative edits, refinement and rebalancing are refused until unlock). It is now tested.
- The Scene Production sequence sheet returns 200 with open scenes.
- New test: `creative approval needs the approved script and scene outlines, not every scene shot plan` in `tests/creative-v2.test.mjs`.

Verification: typecheck and build pass. `npm test` 491 tests, 490 pass, 0 fail, 1 skipped (speech-voice variance). `npm run test:browser` 15 of 15 pass. CI browser suites `browser-repair-render`, `browser-text-overlay`, `browser-project-menu`, `browser-speech-approval` pass.

Not verified or pre-existing:
- `tests/browser-production-capability.mjs` fails at its first repair check on the Phase 1 commit too (waiting for "Scene 1 · Shot 1" in a scene row). Not in CI.
- `tests/browser-workflow.mjs` still fails (Phase 1 note).
- The Scene Production UI with open scenes was not exercised in a browser; only the sequence sheet's server response was checked.
- The Scene & Shot Planning tab still edits shots in Creative Studio. The spec moves that to Scene Production (Phase 3).

## Scene-first Phase 1: four-stage workflow and compatible persistence (2026-12-10) — branch feature/scene-first-phase-1

Phase 1 only, branched from `feature/scene-first-phase-0`. Until PR #1 merges, the PR diff against `main` also contains the Phase 0 commits.

- Stage names follow the spec: Creative Studio, Scene Production (was Visuals & Animation), Video Production (was Compose & Refine), Publish & Export (was Export & Publish). Stored project steps 0–3 are unchanged, so there is no schema migration.
- `workflowStages` in `app/shared/model.ts` gives each stage a scope: `project`, `scene` (Scene Production) or `timeline` (Video Production). This is metadata only; the scene workspace itself is Phase 3.
- Gate messages, the stepper, step bar copy and the current docs (`WORKFLOW.md`, `README.md`) use the new names. Test selectors were updated to match.
- Legacy proof: `tests/fixtures/legacy-workspace/wanderer.sqlite` was written by the Phase 0 code (user_version 3). It holds a sequence-format project at step 0 and an approved one at step 1, built from `benchmarks/sequence-v3` `forestPlan()`. `tests/legacy-projects.test.mjs` opens a copy: steps, gate states and the renamed refusal message hold. `tests/browser-legacy-project.mjs` opens the same copy in the browser and checks the four stage names, the Scene Production step bar and the gated Video Production step.

Verification: typecheck passes; build passes; `npm test` 490 tests, 488 pass, 0 fail, 2 skipped (the two speech-voice tests skip when no local voice is available; across runs the skip count moved between 1 and 2 with no change to those tests); `npm run test:browser` 15 of 15 pass, `tests/browser.mjs` passes; `tests/browser-legacy-project.mjs` passes.

Not verified or pre-existing:
- `tests/browser-workflow.mjs` fails on this branch and on the Phase 0 commit: it waits for "Story idea" after Create Video at 1440px and 390px. It is not in `package.json` or CI, and its cause was not investigated.
- Projects not in the sequence format show "Archived production format" (`legacyArchived` in `studio.tsx`). That behavior is unchanged and was not reviewed here.
- The stage scope metadata is not yet read by the UI.

## Scene-first Phase 0: import, baseline and motion feasibility (2026-12-10) — branch feature/scene-first-phase-0

Phase 0 only. Imported the Wanderer application from `jeromeongcz/Wanderer` main at `852f1ab` into `feature/scene-first-phase-0` with unrelated histories preserved. No merge to `main`. Original Wanderer repository not modified.

- Pre-import audit: tracked history has no credentials, runtime databases, media, model files or personal identifiers. Only placeholder hostnames appear. Not imported: `.env`, `workspace/` (SQLite and media), `dist/`, `node_modules/`.
- README: upstream operational docs kept, title set to WanderHub with a provenance note. No other conflicts.
- Baseline on Node 25.2.1 (the project declares `>=24`; Node 22 was used only for the first typecheck): typecheck passes; build passes; unit suite 488 tests, 486 pass, 0 fail, 2 skipped; mocked browser suites 15 of 15 pass with the cached Chrome for Testing (`WANDERER_BROWSER` set, as in CI).
- Motion feasibility (`benchmarks/phase0/MOTION-FEASIBILITY.md`): six procedural prototypes rendered natively with HyperFrames 0.10.4 on the Mac mini M1 16 GB. Walk rig and doors rig pass the measured continuity check. Button press rig is legible on the sheet but fails the existing whole-frame verifier, so the verifier needs region-scoped checks. Keyframe-crossfade variants confirm holds and ghosting, and are not acceptable for required action. Imported-clip path and compatible morphing not tested.
- Reuse inventory (`benchmarks/phase0/REUSE-INVENTORY.md`): every listed reuse path exists. Conflicts for Phase 1: the app already has a four-step workflow with different names, a `scenes` table and shot/sequence types, and shot planning sits in Creative Studio, which the spec moves to Scene Production. Behavior of the reuse modules is not audited.
- No application implementation, no live generation, no provider calls, no model downloads.

Not verified here: human review of the MP4s at full resolution; the imported-clip path; the raster artwork motion of B02–B04 on this import; behavior of the reuse modules.

## Reference scope follow-up: counts match the cards (2026-12-09) — branch feature/reference-scope

Fixes the mismatch where the scope showed "0 missing" while the cards listed references that needed images.

- With nothing selected (project scope) the counts and the batch come from every project reference, the same list the cards show. Shared identities are not batch items. Scene and shot scopes keep the shot-required list and name the references outside it.
- Confirmed batches go through the card path: `ReferenceInspectDialog` with the reference IDs, then `/projects/:id/imagegen/batch` with the inspection ID. The old `referenceKeys` route through `/production-assets` could not reach references outside shot requirements.
- `act` treats `/projects/…` paths as absolute, as it already did for `/imagegen/` and `/jobs/`.
- The browser test regex now matches the current "Generate all N missing references" label (PR #108 changed it; that suite was not run before merge).

Not verified here: a project-scope browser case with an environment reference that no shot requires. Run it on the Mac with Ben and Claire's project, and confirm the batch count equals the number of missing cards.

Verification: typecheck passes; `tests/reference-batch.test.mjs` 7 pass; `tests/browser-sequence-controls.mjs` 15 pass (sandbox Chromium, after `npm run build`).

## Reference generation, review and history (2026-12-09) — branch feature/reference-workspace

Implements the reference plan: scoped batches, thumbnails on the cards, separate draft review and history.

- **Generate all missing (N)** sits above the scope selector. It covers every kind in the current scope, skips drafts and current approved references, and shows "No missing references." with a Review drafts shortcut when a draft is the next step. The button stays rendered and disabled at zero.
- **Scope selector** Required · Environments · Objects · Characters. The single action names the kind and its count. Regenerate all and Update outdated references are under More actions.
- **Confirm before running.** Choosing a batch lists the exact reference names, the image count, the local time estimate and "No LLM tokens". Start sends the same stored keys as the count. The existing prompt-inspection dialog still follows before anything queues.
- **Outside the batch.** Visible references outside the chosen scope are named in a line under the action.
- **Thumbnails on the cards.** The approved image is shown; otherwise the newest eligible draft (Draft · Needs approval); otherwise an outdated or invalid image labelled as such, with no approval action.
- **Review draft (N)** opens the candidates with their thumbnails, Approve this reference, Regenerate with these settings and the optional AI review. Opening it does not call AI.
- **Version history (N)** appears only when approved versions exist. Identity settings is centered without changing its width.
- Selection logic is in `app/shared/reference-batch.ts`; tests in `tests/reference-batch.test.mjs` (7 tests). Browser tests updated in `tests/browser-sequence-controls.mjs` (15 pass).

Not verified here:
- The iPhone-width check with Ben and Claire's real projects. It needs the Mac and their data. The browser suite checks the layout at 390px and 1280px with fixture data only.
- The two steps before generation (this confirmation, then the existing prompt inspection) are kept deliberately; they are not merged into one step.

Verification: full suite 487 tests, 486 pass, 0 fail, 1 skipped; typecheck passes; browser.mjs and browser-sequence-controls.mjs pass with the sandbox Chromium.

## Performance and workload estimates (2026-12-09) — branch feature/performance-ui (Phase 5)

Phase 5 of the visual generation review, started from `main` (7e85aac).

- Workload estimate: the sequence summary used one average across every model and quality, so a Draft timing and a High timing were mixed. `estimateGeneration` (shared) now measures each model and quality group separately. It needs at least three recorded images in a group, and reports whether the estimate is measured and what it is based on. Otherwise it uses the planning fallback and says so. The summary field `measured` replaces the string comparison the client used.
- Reloads: the client reloaded the full `/api/state` on every server change event, and a batch sends many. `coalesce` (shared) is a leading-edge throttle: the first change reloads at once, and changes inside the next 250 ms window collapse into one trailing reload. Two earlier versions were reverted. A debounce never reloaded under a steady progress stream. A trailing-only throttle delayed the first reload, so an approval could be sent with a stale plan version and be rejected ("This plan changed in another action"). Control: untouched main passed 5 of 5 browser runs; the trailing-only version failed 2 of 5; the leading-edge version passed 5 of 5.
- Tests: `tests/performance-ui.test.mjs` (6 tests). They cover per-group measurement, the fallback label, unusable samples, one reload per burst, and reloads during a continuous stream.

Not done:
- The state payload itself is still whole (every project and up to 300 results on each reload). Shrinking it needs a per-section endpoint and was not started.
- The asset-list estimate in `assets.mjs` still uses the fixed fallback, because the production path never passes it a measured time.

Verification: full suite 461 tests, 460 pass, 0 fail, 1 skipped. Typecheck passes. No live generation was run.

## Asset lifecycle: visual status beside technical approval, restorable discards (2026-12-09) — branch feature/asset-lifecycle (Phase 4)

Phase 4 of the visual generation review, started from `main` (7e85aac).

- Visual status is now reported on the lifecycle as its own field (`visual`: `not-required`, `pending`, `accepted`, `needs-correction`, `acknowledged`). The shared pill shows `Approved · visual review pending` for approved full-frame artwork that has no assessment. Before, the pill said `Approved` while the version list said the review was pending. Technical approval (`status`) is unchanged.
- Discarded artwork can be restored with `POST /api/imagegen/results/:id/restore`. It returns to the candidate pool. It never becomes the scene picture or an approved version by itself, and the existing discard protections stay in place.
- Tests: `tests/artwork-lifecycle.test.mjs` (visual status), `tests/imagegen-assets.test.mjs` (discard then restore, and restore refused for a picture that is not discarded).

Not done:
- No UI button for discard or restore. Discard was already API-only; the candidate history does not offer either action yet.

Verification: full suite 459 tests, 458 pass, 0 fail, 1 skipped. Typecheck passes. No live generation was run.

## Reference consistency: inheritance policy and guards (2026-12-09) — branch feature/reference-consistency (Phase 3)

Phase 3 of the visual generation review, started from `main` (7e85aac).

Decision (user-approved): the previous frame's pixels are inherited only when the visual change is explicitly `subtle` or `structural` (with frame continuity on), or when the user explicitly selects a source image.

- Unspecified or unknown changes now generate an independent full-frame composition at denoise 1.0, keeping approved identity and style references (`reference-to-image`, or `text-to-image` when no reference applies). Before, an unknown change inherited the previous frame at denoise 0.68.
- Denoise presets are unchanged: subtle 0.40, structural 0.75, user-selected source with unspecified change 0.68. No preset changes without comparative evidence.
- Existing artwork, approvals and generation history are preserved. The method is not part of the plan fingerprint, and each saved candidate keeps its own recorded `continuityDecision`. The policy applies to future generation and regeneration; an inspection made before the change is invalidated (its receipt includes the method), so it must be inspected again.
- Tests: `tests/reference-consistency.test.mjs` (4 guards). `tests/image-generation-v2.test.mjs`: the unit default is updated to the new policy; the subtle-chain dispatch test uses an explicit subtle classification (denoise 0.40); a new dispatch test shows an unspecified change does not chain and dispatches at denoise 1 with no source. That dispatch test fails on the previous policy.

Live artistic validation (separate, NOT authorized and NOT run): compare the same shot under unknown, subtle and structural changes, with and without the previous frame, on approved references. Check identity and style drift, composition, and whether unknown-change frames now read as independent compositions. Only comparative evidence may change any denoise preset.

Not done:
- The legacy non-full-frame path (`chooseGenerationMethod`) still inherits for unspecified changes at denoise 0.32. Its policy is left unchanged here; it needs its own decision.
- Subject-focused reference crops: not implemented.

Verification: full suite 462 tests, 461 pass, 0 fail, 1 skipped. Typecheck passes. No live generation was run.

## Prompt generation: honest checkpoint ordering (2026-12-09) — branch feature/prompt-generation (Phase 2)

Phase 2 of the visual generation review, started from `main` (7e85aac).

- The checkpoint formatter's subject-first reorder can silently do nothing (it needs every fragment to appear labeled in the prompt). The recorded strategy claimed the same thing either way. It now records `(subject first)` or `(compiler order kept)`. The dispatched prompt is unchanged, so saved artwork and fingerprints stay compatible.
- Regression tests: `tests/prompt-generation.test.mjs` (2 tests; the strategy assertion fails before the change).

Deliberately deferred, not done:
- Role-aware rendering-style guidance: its effect on artwork is unverified, and the project forbids marking that complete without live comparisons (Phase 6).
- Tokenizer-aware diagnostics: no local tokenizer is installed, and the project avoids new dependencies without justification.

Verification: 61 prompt, artwork-direction and image-generation-v2 tests pass. Full suite: 459 tests, 458 pass, 0 fail, 1 skipped.

## Generation reliability: cancellation, reference dispatch, selection and approval (2026-12-09) — branch feature/generation-reliability

Phase 1 of the visual generation review. Each P1 was reproduced by a failing regression test before its fix.

- **Cancellation holds the heavy-job lock until ComfyUI stops.** A cancelled or interrupted job whose ComfyUI prompt has not reached a terminal state hands the lock to a watcher (`imagegen_unresolved` table, `heavy-lock.mjs` `transfer`). The watcher releases it once ComfyUI reports completed, failed, cancelled or unknown. If ComfyUI stays unreachable for `unresolvedMs` (default 2 minutes), the lock is released with a visible notice. A restart re-attaches to any unresolved cancellation. A new generation meanwhile gets `409 busy`. The client's `cancel()` is no longer trusted alone: the engine checks the job's own state.
- **Reference recipes are validated before each dispatch.** A queued reference is refused only when its own prompt, identity revision or picture dependencies differ from what was queued. The failure is per item (`stale_recipe`, not retried). Unrelated edits do not stop the batch. Corrections made during inspection are exempt.
- **Reference selection.** Explicit selection already came first. Within one identity, the current approved version now beats older compatible versions; the ID is only the final tie-break. Between different identities, shot relevance still decides.
- **Approval never overwrites a recorded rejection.** Bulk approval skips a `needs-correction` picture without an acknowledgement and reports the count (`needsAcknowledgement`). A single approval refuses it. An acknowledged rejection keeps its original findings as `acknowledgedIssue` on the accepted record.

Tests: `tests/generation-reliability.test.mjs` (7 tests), plus a regression in `tests/image-generation-v2.test.mjs`. Fixtures: the mock ComfyUI gained `ignoreCancel`, the fake ComfyUI in `image-generation-v2` reports cancelled jobs as cancelled, and `app()` accepts client options.

Verification: targeted suites pass (generation-reliability, imagegen, reference-generation, image-generation-v2, full-frame-production, sequence-production, artwork-lifecycle, approval-acceptance: 99 tests); `npm run typecheck` passes. Full suite (`node --test tests/*.test.mjs`): 464 tests, 463 pass, 0 fail, 1 skipped.

Not verified: live ComfyUI behaviour on the Mac mini, and the Mac mini build from this branch. Phase 0 scene 5 recovery is blocked: no computer folder is attached to this session.

Remaining limitations: an unreachable ComfyUI releases the lock after two minutes even though its state is unknown. The UI copy for the new 409 messages has not been reviewed in the browser.
## Required objects in reference generation (2026-12-09) — branch feature/required-objects-only

Objects a shot uses (`objectIds`) were created as optional references, so "Generate All Required References" and the readiness check skipped them. A full-frame artwork using such an object was generated without an approved picture of it.

- An object a shot uses is now a required reference. It is listed, can be generated, and full-frame artwork that uses it waits for its approved reference, like characters and environments. An object only visible in a shot stays optional (`app/server/sequence/production.mjs`, `requiredReferences`).
- Behaviour change: existing full-frame artwork that uses an object now needs that object's reference approved first. Full-frame artwork for shots that use no objects is unchanged.
- Regression test: `an object a shot uses is a required reference and appears in the generate set` (fails without the fix).
- Reference tools: "Generate all (N) Objects" generates missing, outdated or failed object references; "Regenerate all (N) Objects" regenerates every object reference. "Generate Missing Objects (N)" generates only object references with no picture yet. The existing "Generate Missing" button is now "Generate Missing References (N)". Both are in the References section (`app/client/sequence-production.tsx`).
- Test fixtures: the harness in `tests/image-generation-v2.test.mjs` and `tests/helpers/sequence-control-fixture.mjs` now clear shot object references by default, so unrelated tests stay on object-free drafts. Pass `objects:true` to keep them.

Verification: `npm run typecheck` passes. Full suite (`node --test tests/*.test.mjs`): 457 tests, 456 pass, 0 fail, 1 skipped.

Not verified: a real Lantern-style prop in the Mac mini app. This change is based on main; the Phase 1 generation reliability work (PR #101) is not included.

## Scene & shot planning: staged scene compile repairs the main-reference slip (2026-12-09) — targeted tests pass

The earlier AI-only repair (`repair.mjs`) never ran on the staged scene path: `compileScene` calls `validatePlan` without the AI flag, so the production validator ran in strict mode. A saved Codex scene plan ("Today’s Circle", six shots) was refused for the calendar as main reference missing from the Today shot's visible list. The fix is in `compileScene` (`app/server/creative/staged.mjs`): a state’s main reference that its shot contains is added to the visible subjects, with a note. Saved and hand-written plans keep the blocking rule.

- The saved response now compiles to six shots (checked outside the repo against the same approved script).
- Regression test in `tests/staged-creative.test.mjs`; fails with the reported message without the fix.
- Verification: 106 tests pass across staged-creative, full-frame-production, auto-repair, creative-v2, sequence-production, id-references and artwork-direction; 10-story smoke test passes 10/10.
- Not repaired: a state whose subject overrides name a non-visible identity still refuses; the production validator's silent proportional length rescale and the missing complete-shot rule are unchanged (see the fault-injection report).

## Scene & shot planning: primary identity slip repaired (2026-12-09) — targeted tests pass, committed d750829

Reported: "Primary conditioning identity must be visible in this state." made a complete-shot draft fail with "Draft not saved". An AI state named a registered primary identity that its own visible-subject list did not include.

- Before strict validation, an AI state whose registered primary identity is missing from its visible list now has that identity added to the list (`app/server/creative/repair.mjs`). Saved and hand-written plans keep the blocking rule, and the existing invisible-conditioning conflict in the compiled specification is unchanged.
- The planning schema now tells the provider that the primary identity must also be listed as visible (`app/server/creative/sequences.mjs`).
- Regression test in `tests/full-frame-production.test.mjs`; confirmed failing with the exact reported message before the fix.
- Not repaired: a state whose subject overrides name a non-visible identity fails the separate "distinct visible registered identities" check and would still block a draft.
- Verification: 105 tests pass across full-frame, auto-repair, creative-v2, staged-creative, sequence-production, id-references and artwork-direction. Not run: live provider planning.

## Copy saved AI response JSON (2026-12-09)

AI Response History can copy the selected saved response exactly as displayed. Clipboard denial leaves the selectable response available. The isolated browser check verified exact copying, denial feedback and no extra provider requests; typecheck passed.

## Image generation and regeneration review fixes (2026-12-09) — targeted tests pass

Branch `claude/nice-ptolemy-fmdidd`. Fixes from the code review of image generation and regenerations; no change to generation, queueing or budgets.

- Taking a picture out of use no longer restores a previous picture that was discarded in the meantime (`app/server/imagegen/engine.mjs`, `unuse`). Regression test in `tests/imagegen-assets.test.mjs`; confirmed failing before the fix.
- AI review keeps each reference's picture number matched to the images actually sent. A reference that is missing or over 5 MB is left out of the prompt, and the review summary reports how many pictures were not sent (`app/server/creative/artwork-review.mjs`). Regression test in `tests/artwork-review.test.mjs`; confirmed failing before the fix.
- Renamed "Regenerate Artwork" to "View artwork results" in the review bar; it opens the results list and regenerates nothing (`app/client/artwork-review.tsx`).
- Verification: `tests/artwork-review.test.mjs` and `tests/imagegen-assets.test.mjs` (25 pass), the wider imagegen/artwork/image-queue/reference set (71 pass), `npm run typecheck` (clean). Not run: the full suite and any live ComfyUI or AI provider check; no images or reviews were generated.

## Generated artwork improvements (2026-12-09) — implementation candidate, review gate open

Branch `feature/generated-artwork-improvements`, base main `1f2d85b`. Items 1–4 only; rejected-picture reasons unchanged.

- Staged narrative and continuation schemas request age, hair, clothing and physical appearance. Canonical identity fields are filled without replacing authored nonempty fields or approved/locked identities. Staged production review blocks missing appearance. Existing incomplete drafts remain editable.
- Staged shot compilation and confirmation reject empty/known placeholder visual descriptions; draft saving rejects newly introduced placeholders while allowing existing incomplete states to be repaired individually. The internal still lookup key `Static composition` remains valid. This is a deterministic completeness check, not semantic action recognition.
- Full-frame compiler V10 puts visible subjects, current state and framing first, keeps style last, compacts repeated boilerplate, and retains V9 fingerprint aliases for saved artwork. Explicit corrections remain unchanged. A synthetic still fixture evaluated with the repository's Illustrated style reduced positive text from 668 to 596 characters (10.8%), no required omissions; the subject/action prefix is 69 ASCII bytes. Exact CLIP tokenizer and live image quality are unverified. ComfyUI can encode long prompts in chunks; 77 tokens is not a verified hard truncation point.
- Project conditioning override is optional (weight/start/end); null preserves the existing per-kind and quality-dependent policy. Existing project checkpoint selection and per-frame overrides remain. No change to denoise or model installation.
- Added focused staged planning and image-generation tests. The connector-only environment cannot clone the repository (DNS unavailable) and has Node 22 rather than required Node 24; full targeted suite/typecheck not yet executed here. Existing GitHub CI can run after the branch is pushed. Do not mark the phase complete until tests/typecheck pass. No live project, AI planning, image generation, approvals or saved artwork were changed.

Proposed next gate after technical verification and explicit authorization: three representative shots from a disposable copy of Tomorrow's Photograph, one ComfyUI job at a time, fixed checkpoint/seed/size where possible, compare existing vs new prompt and then separately evaluate reference strength. No automatic model download or simultaneous video render. No live test yet.
## Review grid and card toggle widths (2026-12-09)

Review Artworks cards: pictures fill the card, name and status share a row, buttons sit at the bottom and frames without a picture stay short. Scene asset toggles are all full width. Results open separately for shot pictures (View Review Artwork Result) and references (View Review References Result). Regenerate Redo Artwork and Regenerate Redo References remake every picture marked Redo after the suggested prompts are checked; older versions and approvals are kept. Batch generation is tested with a fake ComfyUI only.

## AI review toggle and regenerate popup (2026-12-09)

The AI review on scene assets is a toggle, closed until opened. Regenerate with suggestion opens the shot prompt check in a popup (Scene Assets and Review Artworks); it closes once generation is confirmed and stays open if the confirmation is cancelled.

## AI review in Scene Assets, and one AI mark (2026-12-09)

Each current scene asset version shows its AI review with View result, Re-review (confirmation first) and Regenerate with suggestion. The manual checklist is now "Your approval check"; approval rules are unchanged. Every button that sends to an AI provider shows a transparent sparkle (see UI-UX.md). Tested with a fake AI.

## Review popup header and regenerate (2026-12-09)

The review results popup keeps its title and close button in place while the results scroll. Each Redo entry has Regenerate with suggestion, which closes the popup and opens the usual prompt check.

## Review results popup (2026-12-09)

Review Artworks has **View results** (scene or all) and **View result** per picture. New reviews say whether the picture followed the prompt and compare each requirement with what is visible; earlier reviews show their reasons only until reviewed again. Regenerate with suggestion sits under the suggested prompt, in blue. The detailed answer has been tested with a fake AI only.

## Selection card redesign (2026-12-09)

The Visuals selection card now has a title row with the estimate, count tiles, separate References and Artwork sections, and highlights whichever artwork action can actually be used. Preflight is a quiet line at the bottom.

## Compact selection card (2026-12-09)

The Visuals selection card has one-line count chips, smaller reference rows (collapsed when more than three need attention) and buttons side by side. It is hidden on Review Artworks, which has its own buttons. Also fixes a browser test left expecting two tabs after Review Artworks.

## Review Artworks (2026-12-09)

Visuals has a third tab, **Review Artworks**: AI looks at the references and shot pictures (one scene or all), answers Usable or Redo with reasons, and suggests a prompt that opens the normal prompt check. It is advice only: nothing is approved, discarded or generated. It uses the Quality review AI route (Codex or Claude Code; OpenRouter Free is refused) and asks before sending anything.

- Verified: fake-AI tests, typecheck, full tests, and the tab at desktop and phone width on a copy of a project with a fake AI.
- **Not verified:** no real picture has been sent to Codex or Claude, so whether the verdicts are any good is unknown.
- Known: loading the list takes about 2 seconds on a 6-scene project.

## Regenerate all references (2026-12-08)

Visuals has **Regenerate All References (n)** below "Generate All Required References". It covers every required reference in the selection, approved ones included, after the usual prompt check. It only adds candidates: approvals stay until the author chooses a new picture.

## Speech & Timing — code review fixes (2026-12-08)

Ten findings fixed before merge:
- Shot-only changes no longer unlock the approved script; messages match what changed.
- Timing changes are checked against the full approval rules and may not add a new problem.
- Shot splits never exceed the scene; a scene keeps a second for each shot; actions and action cycles are retimed.
- Rebalancing scenes and shots together keeps every plan current; unchanged shots keep their authored pauses.
- The unused AI replan code, table, endpoints and tests are removed (Phase 5 is not shipped; entries below describe the earlier state).
- The planner no longer asks for notes its response format does not have.

## Speech & Timing — review before merge (2026-12-08)

- Fixed: the wording guard refused adding a silent shot and blocked plans with no approved script. It now protects only an approved script and compares spoken words in order.
- Found: the author's project had 0 of 6 scene plans current, because the earlier rebalance (merged in #62) did not renew receipts. Added **Check scene plans** in Speech & Timing: restores plans from the last fully planned version when only timing changed. No AI.
- Trial on a copy of the workspace with model calls blocked: restore 6/6, rebalance all (shots over time 17 to 12), plan approval succeeded. The live project was not changed.
- Decision: the AI replan button is not offered. It can only move shot seconds, which the free rebalance already does. Its backend and mock tests remain; the panel is in git history.
- "Rebalance Selected Shot" is now "Rebalance Shots in Scene", which is what it does.

## Speech & Timing workspace — Phases 2–5 status (2026-12-08, updated)

Branch `feature/speech-timing-workspace`, not merged. No live AI requests; no live project changed.

| Phase | Status | What exists |
|---|---|---|
| 0 Baseline | Done | Findings in the Phase 0 entry. |
| 1 Shared analysis and protection | Done | Server-side approved-wording protection; one speech analysis; overlap rules; planner rules; tests. |
| 2 Deterministic tools | Done, with limits | Shared retimer; receipt renewal with records; cue allocation within a shot; scene, shot and all-timing rebalance; manual scene and shot lengths. Previews show renewed receipts and scenes needing replanning. Limit: shot durations are not part of the receipt basis. |
| 3 Workspace | Done, with limits | Speech & Timing tab: overview, status filters, scene and shot tables, Rebalance Scene Timing, Selected Shot and All Timing buttons, manual lengths. Review & Approval shows a timing summary (non-blocking). Limit: no separate cue inspector yet. |
| 4 Manual editing | Partial | Manual scene and shot lengths through the same preview and confirm. Not built: manual cue timing and unsaved timing drafts. |
| 5 AI replanning | Built, not run live | `speech-replan.mjs` (request, validation, apply); `speech-replan-run.mjs` and engine endpoints `speech-replan` (preview, then one confirmed request) and `speech-replan-apply`; attempts stored in `creative_replan_attempts`; Replan panel in the workspace. Uses the repair route for the shot process and the existing provider adapter. The request runs in the background with stages (Preparing request, Waiting for provider, Ready for review), polling, and cancellation; a request running when the server stops is marked interrupted and never retried. Tests use a mock adapter (5 tests) and a browser test with no route. Limits: scope is the selected scene only; progress is stage-level, not percentage; no live request has been made. |

**Fixed during this work:** a silent item could give away all its time and leave a zero-length shot; every item now keeps one second. The preview's list of unresolved items failed on shot results; fixed.

**Tests:** full suite 416 tests, 415 passed, 1 skipped, 0 failed; see the commit message for the result of the last run. Browser tests for the workspace, rebalance and general workflow pass in a scratch build.

**Decisions to confirm:** scene-length changes still need script re-approval; shot-only timing changes do not. Phase 5 needs an explicit decision before any live request.

## Speech & Timing workspace — Phase 2 partial (2026-12-08)

Stopped at the Phase 2 review gate; the Phase 2 scope is not complete.

**Built**
- `retimeDraft` (`speech-rebalance.mjs`): shared deterministic scene and shot retiming, validated before it is returned. Used by the scene rebalance.
- `renewPlanningReceipts` (`staged.mjs`): renews a planning receipt only when it was valid before the change. Each renewal records the previous and new fingerprints, previous and revised lengths, source revision, origin `deterministic-retiming`, and validation. Stale receipts are not renewed; their scenes are listed as needing replanning. Neighbours whose own content is unchanged renew for their changed context.
- The rebalance preview lists renewed receipts and scenes needing replanning, with the number of model requests needed if authorized. Applying is still refused while the script is approved.

**Tests:** `receipt-renewal.test.mjs` (3 tests); full suite 401 tests, 398 passed, 0 failed, 3 skipped (macOS voice tests skip under load); scratch build; rebalance and warning browser tests pass.

**Not built:** speech cue allocation within a shot (3.1); shot timing repair beyond the scene rebalance (3.2); the reviewable proposal comparison and rollback tests (3.6). Receipts are renewed from the scene's text basis only; shot durations are not part of that basis, so retimed shots rely on the validation step.

## Speech & Timing workspace — Phase 0 and Phase 1 (2026-12-08)

Branch `feature/speech-timing-workspace` from `main` at `b3b2568`. Stopped at the Phase 1 review gate. Nothing merged; no live AI requests; no live project changed.

**Phase 0 findings (read-only, from `main`)**
- Script approval is a fingerprint of the scene text, lengths and context (`staged.mjs` `scriptFingerprint`). Scene planning receipts hash the scene's length and text (`sceneBasis`). A length change makes an old receipt stale.
- Scene Timing rebalance (`speech-rebalance.mjs`) moves whole seconds between scenes and retimes shots deterministically. It is the base for Phase 2 retiming.
- Timing repair (`timingRepair`) handles blocker-level findings only. Shot-level speech warnings are not repaired.
- Confirmed defect: `synchronizeSpeech()` rewrote approved script wording from a shot or cue edit. Reproduced: a shot dialogue change "Hello there." to "Hi." changed the scene's script line.
- Missing: a receipt renewal mechanism (required by the approved receipt decision, to be built in Phase 2).

**Phase 1 changes**
- `speech-sync.mjs`: a shot, cue or timing edit can no longer change approved narration or dialogue. Script edits still propagate to cues and shots. The check runs on the server, in the same save path as today.
- `app/shared/speech-timing.ts`: one analysis (145 words per minute, rounded up), surplus and deficit, and the overlap rules. `speech-duration.ts` and the Review speech finding use it.
- Planner instructions: speech-aware timing rules for scene planning. The planning receipt basis does not include instruction text, so this change does not invalidate existing receipts.
- Tests: `speech-wording-protection.test.mjs`, `speech-timing.test.mjs`, updated `script-speech-sync.test.mjs`, and `browser.mjs` (Review & Approval now stays closed until scenes are planned).

**Verification:** typecheck; unit suite 398 tests, 397 passed, 1 skipped, 0 failed; browser tests for sequence controls, speech warnings, speech rebalance, project menu and the general workflow pass in a scratch build.

**Known gaps (not in Phase 1):** overlap rules are reported by the analysis but not enforced on save; receipt renewal is Phase 2; the Speech & Timing workspace is Phase 3.

## Reference Generation V2 — text placement and Gate D (2026-12-08)

The author then said the generated artwork is good overall, and asked for the branch to be pushed and merged to `main`.

- Gate C stays not formally passed: the cartoon look of the character is noted, and the consecutive pair has not been judged by playing it in preview.
- Phase 4: no feature met its trigger, so none was built.
- Built: flat text placement on complete shot artwork, and **Reuse settings** on reference candidates (model, size and sampling, not only seed and prompts).

Gate D checks:

| Check | Result |
|---|---|
| Typecheck and production build | Passed (build in a scratch copy) |
| Unit tests | 371: 370 passed, 1 skipped, 0 failed (Phase 0 baseline: 354 with 2 failures) |
| Browser: app, sequence controls (14), action render, repair render, text overlay | Passed; render tests cover preview seeking and native HyperFrames export with synthetic pictures |
| Browser: production capability (4), workflow (2) | Fail as at the Phase 0 baseline, for the reasons recorded there |
| Copy of the workspace, `main` against this branch | Identical: 76 images, 6 approved library entries, 34 frame requirements. It holds no approved frames, so frame approvals are covered by tests only |
| Required reference counts | No required reference is missing, and the generator offers none |

Not verified: text placement on real generated artwork, and any new live generation after Phase 3. *The Elevator to Nowhere* is not production-ready until both texts are correct in approved artwork.

## Reference Generation V2 — Gate C, author's review (2026-12-08)

| Image | Author's verdict |
|---|---|
| Character | OK, but looks like a cartoon |
| Office, elevator | Good |
| Newspaper, first | Good, text unreadable |
| Newspaper, corrected | Worse: unreadable text, a child, poor faces |
| End of Shift | Good, but cartoony |
| Ground Floor, first | OK, but like a comic |
| Ground Floor, corrected | Elevator good, character cartoony |
| Ground Floor, next state | Better than the corrected one; slightly cartoony |
| A Page on the Desk | Good |

- Environments and the first newspaper are accepted; this replaces the assistant's earlier "fail" for that newspaper. Readable text is not required by this gate and stays a required follow-up.
- The open problem is the cartoon look of the character. Gate C is not declared passed.
- Possible causes, none proven: every shot is conditioned on a character reference that already looks rendered; "semi-realistic", "comic contrast" and "fantasy" in the project's own wording; SDXL base itself. The corrected Ground Floor prompt had none of that wording and still looked cartoony, so wording alone is unlikely to explain it.

## Reference Generation V2 — Phase 3, Gate C awaiting review (2026-12-08)

10 of 10 submissions on SDXL base, in a copy of the workspace without the API key. The live project was not changed. Images and recipes: `phase3-review/` (not committed). The new character reference was approved in the copy only, so shots could use it.

| Image | Assistant's reading (the author decides) |
|---|---|
| Character reference | Pass. Authored clothing and hair appear; a tie was added. |
| Office environment | Pass. |
| Elevator environment | Borderline pass: an odd door within the car. |
| Newspaper | Fail: open album of old portraits. |
| Newspaper, corrected | Flat complete page without hands, but the photograph is a child and there are extra photos. |
| Shot, End of Shift | Weak: own composition, recognizable, but glasses added and no workstations. |
| Shot, Ground Floor | Fail: comic drawing holding money. |
| Ground Floor corrected, and its next state | Consistent face, clothes, room and light, but neither presses a button. Fail on story beat. |
| Shot, A Page on the Desk | Fail on place: a clean daylight room, not the abandoned office. |

- Gate C is not met on this reading. With the budget spent after one attempt per recipe, the plan records it as inconclusive. The pair was compared as stills, not played in preview.
- No shot copied its reference's composition. Environment references were not used as conditioning, because each shot conditions on the character.
- Likely cause of shot failures, not proven: very long shot prompts with instructions, and art direction ("comic contrast") that contradicts Photorealistic. Shot prompts were outside this plan.
- Found and fixed: Wanderer could ask ComfyUI for a finished image before it was recorded and report "finished without an image". The tenth image was recovered from ComfyUI.

## Reference Generation V2 — Phase 2 and Gate B (2026-12-08)

- No automatic or manual cutouts. New references and frames are opaque; saved plans, fingerprints and approvals are unchanged.
- Transparent imports are refused for complete shot artwork (a fully opaque alpha channel is accepted). Cutout API operations return 410, including retries of old cutout jobs. Old queued image jobs run opaque.
- An installed background-removal model is listed only as unused, so it can still be deleted.
- Tests of the retired cutout behaviour were replaced by tests of the retirement. The unused segmentation code is kept for a separate removal.

## Reference Generation V2 — Phase 1 (2026-12-08)

- Separate reference prompt compiler; the three saved cases now carry clothing, hair, desks and the headline, and objects exclude people.
- Manual seed mode is exact again, for references and frames. Frames no longer reuse the previous candidate's seed on a plain regenerate. Retries after a lost job or image keep the seed (new additive column `reseeds`).
- Reference generation requires a server-stored inspection from both References and the Visuals reference actions, with a new "Check reference prompts" dialog and "Reuse seed and prompt". The frame inspector's receipt now also refuses a seed used since inspection.
- Verification: typecheck and build passed; unit tests and sequence-control browser tests pass; dialog checked at 390px. No real image generated yet. One macOS voice test can skip when the suite runs in parallel; it passes alone.

## Reference Generation V2 — Phase 0, Gate A passed (2026-12-08)

Branch `feature/reference-generation-v2`, baseline `main` at `b0d326e` (plan committed as `e26dab1`). Node 25.2.1.

- Baseline: typecheck and build passed; unit 354 with 2 failures; browser failures in `browser.mjs`, `browser-sequence-controls.mjs` (5 of 14), `browser-workflow.mjs` (2 of 2) and `browser-production-capability.mjs` (4 of 4). The action and repair render tests passed.
- Fixed, all test faults: Flite tests skip or use a macOS voice when the Flite library is missing; sequence-control tests wait for the current disclosure, inspection and tab behaviour; `browser.mjs` marks its fixture sequence full-frame and finds "Visual state" boxes by their current labels.
- After fixes: unit 354 = 351 passed, 3 skipped; sequence controls 14 of 14; `browser.mjs` passed.
- Isolated, outside this plan: 4 production-capability tests expect planning-stage blocking findings that `c12d92b` made non-blocking; 2 workflow tests exercise the archived layer format.
- Noted, not changed: a shot with no background coverage is not blocking at planning although assembly refuses it. The default voice is Flite, so timed audio fails on this Mac until a macOS voice is chosen.
- Fixtures: `tests/fixtures/reference-identities.json`.

## Production reliability — Creative Studio to visuals (2026-12-08)

Branch `feature/production-reliability`, from `main` at `51fe14f`. Follows a code review of that path.

- New reference candidates, automatic retries and requests after discarded or failed attempts take an unused seed. A job's own Retry keeps its saved seed.
- Reference candidates are read per project, so other projects can no longer push them out of the newest-300 list.
- Unsaved Creative Studio edits are kept per project in the browser, restored on return or reload, and can be discarded. A plan saved meanwhile is reported, not overwritten.
- Sampling-step updates are coalesced (750 ms) and the app state omits bulky image provenance. Stage changes still publish at once.
- Artwork and audio preparation refresh the heavy-job lock; cancelling model-assisted segmentation also cancels its ComfyUI job.
- IMAGE-GENERATION.md now matches the current reference controls.
- Not changed: densely packed source lines, which need a separate formatting-only change.
- Verification: typecheck passed. Draft restore and discard checked in the running app. Not run against a real ComfyUI.

UI consistency pass (same branch): shared radius, control height, text size, tab, disclosure and switch styles for Creative Studio and Visuals (see UI-UX.md). Fixed browser-default fieldset borders, nested panels narrowing at each level, run-together "Production model" text, a checkbox stacked above its label, and "1 scenes" wording. Screens checked at 1280px and 390px with no horizontal overflow; light theme spot-checked.

## Review & Approval — UX polish

- Individual warnings offer direct AI confirmation, manual editing and intentional still decisions as applicable. Read-only failed-result and saved-proposal review never dispatches AI; a separate explicit Retry with AI action includes previous rejection reasons. Empty responses remain unresolved and display no-proposal status, not success.
- Batch selection is opt-in; scene batch entry is shown only for multiple affected shots. Global results history is read-only, with approvals at affected scenes and existing Approve All control. Zero-count scene finding badges and unavailable local-repair buttons are hidden. Remaining nonblocking concerns are clearly distinct from a clean plan; detailed production estimates and optional local capability checks are collapsed by default.
- Full-frame repair instructions no longer conflict with legacy action-only rules. Missing-movement requests explicitly authorize the proposed intent, provide scene context and clarify timing when no existing movement is present. No automatic retry or relaxed validation.
- Added mocked regression cases for opt-in selection, one-popup generation, empty results, no-token review, explicit retry cancellation and full-frame prompt isolation. Exact-head CI and live Mac acceptance remain pending. No live AI requests, project modifications or main merge.

## Scene-by-scene Review & Approval

- Replaced placeholder scene timeline chips with scene-level shot counts, planned images, full-frame states, movement intentions, still/animated compositions, audio/narration/dialogue cues, asset dependencies and expandable shot compositions. Unplanned staged scenes do not claim completed production counts.
- Scene-owned blockers, warnings, unsupported capabilities, unverified findings and information appear in their scene cards; project-wide findings and totals remain at the project level. Pending/rejected/applied/dismissed repairs are associated with the same scene, with existing individual approval controls and selected scene repair scope. Local fix previews filter the existing receipt's eligible changes to the selected scene and use the same revision-bound apply endpoint. No new automatic AI requests or repair endpoints.
- Added browser regression for scene details and scene-scoped approval. Base PR #47 merged as `a58f83a`; its CI passed typecheck/build and 338 unit tests (2 skipped), but the inherited mobile visual-state locator failed. New branch CI and mobile acceptance remain outstanding. No actual project/media changes.

## Missing motion intention repair — V4.3 follow-up

- Review & Approval now offers a scoped AI proposal for missing movement on eligible full-frame shots, manual editing, and explicit zero-token confirmation of a deliberate still. A confirmed still is bound to its reviewed composition and becomes an informational notice; relevant shot edits invalidate that decision.
- AI proposals include a new validated subject/timing/description/required movement and linked complete visual states. Approval applies both atomically through the existing versioned repair receipt. Original state IDs and descriptions are retained; an unprotected original static result may be moved to a later time only as an explicit reviewed proposal. Existing animated state timestamps, speech and identity membership are preserved. Protected or ambiguous compositions remain manual.
- Added regression fixtures for invalid subject/timing/missing movement, nonmutating proposal validation, intentional still normalization and closed-door progression. Exact-head CI, end-to-end approval/browser and actual Mac project acceptance remain pending. No live AI calls or project modifications; do not merge without authorization.

## Creative Studio V4.3 — motion planning and validation

- Baseline main `8dbdfbf`: CI 47938432183 passed typecheck/build but failed the mocked browser suite because two progress summaries matched the same locator. Updated the locator to scope it to Generate Scenes & Shots.
- Added shared motion diagnostic codes and dual-rate temporal checks, separate informational camera notices, staged prompt guidance (preserving V4.2 scene dependency fingerprints), revision-bound local missing-link repair and additive scoped full-frame AI proposals. Existing authored states, timing, identities and speech are not rewritten by the additive proposal path. No automatic AI retry.
- Added direct authored timestamp editing, visibility summaries, motion warning preview and regression fixtures. Actual seven motion concerns from The Elevator to Nowhere cannot be diagnosed from the screenshot alone; live project data was unavailable. Screenshot baseline: 6 unresolved movements, 4 camera approximation notices, 1 missing movement intention. Synthetic regression cases are not a reconstruction of the saved project.
- Remaining release gates: exact-head CI; end-to-end preview/apply/rollback and mobile acceptance; live Mac/ComfyUI/HyperFrames artwork and playback checks. Manual semantic judgment, ambiguous links, stale references, missing intentions and non-additive creative changes remain review tasks. No merge or local deployment.

## Creative Studio V4.1 — validation and motion hardening

- Prior exact-head combined CI 47930479683 passed at 8139787; CI 47930873182 passed at dbdef72.
- Unified legacy pre-normalization guard calls across fresh generation, cache and recovery, plus strict manual production validation. Preserve editable work-in-progress behavior. Validate targeted action refinement against the entire shot and actual registered identity scope, preserving sibling dependency IDs and rejecting cross-sequence collisions.
- Full-frame temporal motion coverage excludes transitions where the intended subject is explicitly absent on both sides. Added regressions at 24/30 fps, strict hierarchy and targeted refinement. Latest combined CI pending; semantic/artistic acceptance and full structured finding/repair registry remain open. No Mac sync, live inference, media edits or merge.

## Creative Studio V4.1 — collision repair scope isolation

- Verified prior branch head db78064 (combined CI 47926811614 passed). Restrict local action-schedule collision repair to directly conflicting actions and dependents of actually shifted actions; unrelated ordering issues are left untouched. Preserve existing authored motion safeguards and full-shot conflict checks.
- Added regressions for unrelated dependency isolation and propagation to affected ordered dependents (commits 6117379 and 8c984b5). Exact-head CI has not yet been observed; no local build or live provider test performed. The full unified validation/repair registry, semantic motion verification, and Mac acceptance remain open. No merge or deployment.

## Creative Studio V4.1 — continued hardening

- Verified prior exact-head combined CI 47924470559 at 4c29fc4.
- Added project-scoped paginated raw provider response history and explicit completed-record cleanup preview/confirmation. Protect failed, interrupted, cancelled and recovery-candidate receipts. No cleanup of actual user data was performed.
- Centralized legacy pre-normalization narrative completeness and nested full-frame hierarchy guards. Bounded recovery check cache; remove orphan rejected rows during explicit project deletion.
- Added mocked API/browser and unit regression coverage. Latest CI pending; semantic visual motion verification, full unified repair registry and actual Mac/live provider acceptance remain open. No merge or deployment.

## Creative Studio V4.1 — reliability hardening

- Implemented durable response receipts, staged and legacy missing-content guards, effective scene dependency fingerprints, exact recovery previews, canonical narrative salvage, shared playback conflict checks, explicit script unlocking and no-AI scene reconfirmation/cache reuse.
- Verified V4 baseline CI 47921474303 and intermediate V4.1 combined CI 47923356521. Later changes need exact-head verification; intermediate TypeScript callback error fixed.
- See ROADMAP-CREATIVE-STUDIO-V4.1.md for phase status and explicit remaining work. No merge, Mac sync, live provider request or artwork regeneration performed.

## Creative Studio V4 — staged generation

- Split generation into narrative-only script and independently approved, compact per-scene shot planning. Added locally compiled full-frame sequences, stable IDs, speech cues, revision-aware staged status, separate route and bounded missing scene batches.
- Existing recovery and repair remain available; detect nested overlapping full-frame shot groups before legacy timing repair. No automatic invented scenes or inferred structural splitting.
- Compiler tests and mocked browser staged flow added. Earlier combined CI 47918256307 succeeded; final exact-head verification required. General legacy action scheduling, automated structural repair proposals, and live provider calibration remain open.
- See ROADMAP-CREATIVE-STUDIO-V4.md. No merge, deployment or live provider request.

## Visual Production V5.2 — stabilization and artwork quality (December 7, 2026)

- Created feature/visual-production-v5.2 from verified V5.1 commit 45c4d60 (CI 47821367745). Added structured visible-subject state overrides, shared structural conflict findings, compiler V9 conservative final prompt budget evidence and optional bounded per-frame reference conditioning adjustments.
- Added read-only saved version/adjacent state comparisons, observed saved candidates per accepted generated state, and scoped sequence retry leases. Existing projects, assets, four stages and local-first generation remain intact.
- Added focused regressions for subject-state precedence, invalid visibility, blocking conflicts, budget evidence, conditioning limits and unrelated-library retry. Early V5.2 CI 47822716957 and 47823019199 succeeded. Final exact-head combined CI remains to be checked.
- Roadmap and live acceptance procedure: ROADMAP-VISUAL-PRODUCTION-V5.2.md and docs/VISUAL-PRODUCTION-V5.2-ACCEPTANCE.md. No actual Mac/ComfyUI generation, empirically calibrated presets, tokenizer verification, main merge or Mac synchronization. Dedicated semantic repair proposal interface and some quality/compatibility refinements remain open.

## Visual Production V5.1 — source-review hardening (December 7, 2026)

- Implemented authoritative resolved framing/focus, explicit primary conditioning identity, merged-shot validation and protected manual state directions, shared reference suitability, independent/pure-text generation options, and retry-time visual-review leases.
- Narrowed dispatch dependency checks and introduced exact selected-reference dependency tracking with conservative approved-artwork reuse. Compiler V8 preserves semantic fragment requirements. Recovery options remain accessible after failed inspection, and optional full-frame pose guides use existing capability checks.
- Added regressions for rejected opening retry, pure text generation, resolved composition, manual direction retention, and unused alternative-reference revisions. Initial version assertion and unintended reference prerequisite failures were corrected. CI 47820743979 succeeded before the last shared resolver/dependency slice; final combined CI remains outstanding.
- See ROADMAP-VISUAL-PRODUCTION-V5.1.md for implementation boundaries. Live Mac/ComfyUI artwork acceptance unavailable; no main merge, local sync, artwork deletion or regeneration.

## Visual Production V5 — remaining implementation refinement (December 7, 2026)

- Combined previous CI 47814757127 passed. Extended structured state overrides (lighting, atmosphere, camera direction, perspective, continuity), normalized AI-authored occurrence indices and reconciled exact same-scope identities. Added stable occurrence artwork keys and exact historical positional aliases for compatible retained artwork.
- Added Scene Assets review/correction/outdated filters, distinct visual/technical status counts, navigation from preflight to frame requirements, and recorded local-image time and provider token usage by process without estimating missing measurements. Updated architecture, workflow, UI/UX and AI-provider documentation.
- CI 47816253899, 47816754852 and 47817034473 passed. New occurrence reuse and narrow-screen filter regressions and latest combined verification remain pending. No live generation, Mac sync, main merge or artwork deletion. Actual Mac artistic acceptance, comparative provider usage, exact tokenizer support and conditioning calibration remain unverified.

## Visual Production V5 — cross-phase implementation (December 7, 2026)

- Extended full-frame state direction to stable sequence-scoped occurrence IDs, preserving repeated timed states and retaining directions through explicit row edits and trimming. Legacy state IDs are deterministic until saved by the editor; no destructive migration.
- Added an independently inspectable effective visual specification, conservative checkpoint-specific formatting after routing, guided primary-identity reference selection, and explicit reference suitability diagnostics. Existing fast-mode reference policy remains available.
- Added dispatch-time revision protection, guided defaults for new Create Video drafts, required applicable visual assessments, read-only local capability preflight, and project-wide image budget / estimate evidence. Reduced redundant provider planning guidance. No AI inference, live artwork generation or user project writes performed.
- Regression coverage added for repeated state timing, occurrence identity, prompt formatting, guided dependencies, review applicability and changing production inputs during a queued sequence. CI 47813401485 and 47813532720 succeeded; CI 47813755559 typecheck/build passed but one existing cut-out test timed out (290 passed, 2 skipped). Final combined CI is outstanding.
- Phase details and limitations: ROADMAP-VISUAL-PRODUCTION-V5.md. Mac/ComfyUI capability measurements and After Hours artistic acceptance remain blocked by unavailable local workspace. No main merge or Mac synchronization.

## Visual Production V4 — integration hardening H: combined acceptance

- Hardening A–G implementation committed. Completed CI runs through D/E passed unit tests, typecheck and build but browser tests still failed (reference-confirmation wording and decorative SVG locators); Phase F corrected those causes, latest F/G/H combined verification remains pending.
- Extend the existing native HyperFrames repair fixture to preserve structured state-specific visibility/foreground through Creative Studio timing repair, prove visual rejection blocks shot/composition approval but not preview, then resolve review and test actual MP4 frame boundaries. Phone thumbnail tests check exact saved original, decoded image size and modal viewport. No new benchmark project or live generation.
- Update controlled local acceptance instructions. No access to Mac workspace, original After Hours records, installed node capability or actual artistically meaningful door-reveal output. No project edits, provider calls, model downloads, Mac sync or main merge.

## Visual Production V4 — integration hardening G: visual acceptance

- Failed exact-version visual assessment blocks final approval of shots using that image and dependent generation under the optional opening gate. Technical binding and preview remain available; revoke affected shot and composition approval without deleting artwork. Resolve by re-review, new candidate, or explicit exact-review acknowledgement with a recorded reason (not a visual pass). Re-approve the shot manually. Add backend regression and visual-assessment UI acknowledgement.
- CI pending. No local ComfyUI generation or project changes.

## Visual Production V4 — integration hardening F: prompt/reference conflict resolution

- State directions can replace or explicitly omit inherited composition, foreground, midground and background. New state framing supersedes inherited camera framing; explicit physical changes supersede mixed whole-shot artwork prose. Essential identity/lighting/style and state fragments are prioritized under prompt pressure; complete omissions remain explicit. Retain exact previous compiler keys when no newly authored override invalidates them. Add one-frame composition-only option with explicit consistency bypass, never silently disable identity conditioning.
- Correct thumbnail viewer decorative icon accessibility and reference confirmation wording for prior browser failures. Add prompt override regression. CI pending; actual ComfyUI calibration remains unavailable.

## Visual Production V4 — integration hardening D/E: readiness and recipe verification

- Shared generation prerequisite resolver provides opening gate, required references, explicit single-frame bypass and inspection diagnostics for direct/bulk routes. Budget applies to newly required slots rather than existing versions. Installed model/node capability and single-heavy-job safeguards remain in the common image engine.
- Inspected single-frame recipes include server-computed receipt over current plan/settings/references/bindings and exact resolved generation inputs. Reject changed receipts before dispatch; preserve inspected seed. Normal batch generation retains saved job recipes, provisional dependency resolution and actual dispatched graphs. Retry signatures now include bindings and library state conservatively. Added receipt regression; CI pending. No live provider requests or image generation.

## Visual Production V4 — integration hardening C: visual-state specification

- Add optional exact-state visible identity IDs, focus, framing, placement, expression, physical changes and visible text. Strict provider schema and AI direction prompt request these; old plans with absent directions remain valid. Preserve state directions through AI shot normalization. Validate against shot membership; explicit empty visible list differs from inherited membership. State compiler and reference readiness consume the selected visible identities. Manual editor supports choosing actual visible identities and exact text.
- Add regression for off-screen character exclusion, changed indicator text, and selective identity dependencies. CI pending; no live provider requests or artwork edits.

## Visual Production V4 — artwork thumbnail popup

- Extend shared full-size artwork viewer across reference review, saved reference versions, action states, comparison and contact sheet. Existing gallery/Frame Details now pass exact original and prepared assets and honor selected display. Click/tap opens saved image; Escape/Close, original/prepared and next/previous where appropriate. Compact responsive thumbnails are CSS-sized saved images, not new generated media.
- Correct two browser-test issues identified in Phase A: duplicate reference instructions require status-scoped locator; visual assessment select now has explicit accessible label. Add phone popup regression coverage, including exact source URL and close. CI pending.

## Visual Production V4 — integration hardening B: reference dependencies

- Full-frame keys include all enabled identity revisions and explicit reference/style asset versions, not only the primary sequence subject. Preserve legacy single-primary keys, keep unproven older multi-reference artwork in history instead of asserting its dependency currency. Record the dependency vector in new image metadata. Check actual selected library assets and prior-state source keys against current approvals; include library state in shot approval cache invalidation.
- Added multi-identity selective invalidation and style-revision test. Historical multi-reference evidence may be incomplete; no automatic regeneration or destructive migration. Phase A typecheck/build/unit suite passed, two browser locator regressions remained. CI pending.

## Visual Production V4 — integration hardening A: artwork lifecycle

- Baseline 6cae6d8 failed CI run 47786321512 (281 passed, one uniform-image test failure, two skips); corrected the fixture to separately exercise a genuinely uniform opaque image.
- Shared lifecycle distinguishes historical binding, technical approval, current candidates, known stale source lineage, visual review and per-image job state. Missing generation can replace stale-only candidates without deleting versions. Bulk approval cannot silently revive a revoked binding; explicitly reviewed current candidates can be approved. Known obsolete source candidates must be regenerated or have their source restored. Regression exercises replacement, regeneration, preparation and reapproval. Same-state source edits remain current when approved; cross-state obsolete source lineage remains invalidated.
- Client consumes server lifecycle, labels and counts. Visual review remains advisory until Phase G. Complete multi-identity/style revision lineage, unified readiness and actual Mac acceptance remain later phases. CI pending. No live generation, project edits or main merge.

## Visual Production V4 — acceptance coverage (phase 9)

- Phases 3–6 passed unit tests/typecheck/build; existing merged-main browser failures persisted until the Phase 8 UI integration. Phase 7 added semantic uncertainty categories; one exact count assertion failed, corrected to verify all seven categories and the uniform-image warning. Phase 8 verification pending.
- Added cross-style state-isolation regressions, phone visual assessment persistence/no-generation test, and native playback fixture coverage for preservation instructions surviving a timing repair. See docs/VISUAL-PRODUCTION-V4-ACCEPTANCE.md for the controlled Mac acceptance sequence. CI pending.
- All nine phases have implementation work on the feature branch. Actual installed ComfyUI capabilities, original After Hours metadata, artistic calibration and real shot acceptance remain unverified. No live image generation, provider inference, project edits, Mac sync or main merge.

## Visual Production V4 — production workspace integration (phase 8)

- Present exact saved candidate visual assessment and recorded generation evidence in Frame Details and Scene Assets, including current state, conditioning, source, effective prompt and confirmed workflow JSON. Unknown historical workflow remains unknown. No automatic approval or regeneration.
- Restore reference-review navigation and scoped heading/accessibility, clarify missing-reference and artwork counts, and keep no-missing reference feedback. Phase 4/5 CI passed unit tests/typecheck/build and resolved the missing-reference-after-approval regression; four preexisting browser regressions were stale/missing control names/navigation. UI integration targets these while preserving reference readiness logic. CI pending.

## Visual Production V4 — separate visual acceptance records (phase 7)

- Add conservative sampled uniform/blank artwork warnings; keep exact/near duplicate signals and distinguish pixel checks from subjective image quality. No inference or AI requests.
- Add explicit human assessment with composition, state, identity, environment, framing, progression, reference leakage, cropping and visible-text checks. Store per candidate and current visual recipe, reject stale or incomplete review, do not alter technical binding or other versions. Imported/older artwork is unreviewed until explicitly assessed. API tests added; UI next. CI pending.

## Visual Production V4 — authored visual state progression (phase 6)

- Add optional manual per-state change magnitude and preservation directions, keyed to exact authored descriptions rather than timing or position. The existing full-frame pose schedule remains authoritative. Use the directions for the current frame only; keep historical media and do not reuse old keys when new preservation text changes the recipe. Add Creative Studio controls and targeted tests. No automatic interpolator or new AI calls. CI pending.

## Visual Production V4 — adaptive continuity and dispatch evidence (phase 5)

- Complete shots use a state-change policy rather than action regexes. Unknown magnitude permits more meaningful change; explicit subtle/structural/new composition and denoise remain available. Defaults are not calibrated on the actual Mac. No automatic interpolation or live generation.
- Persist exact finalized graph by prompt ID before dispatch, distinguish accepted evidence from unknown history, preserve resolved provisional source and graph on completed results. Inspector exposes change magnitude and rationale; tests added. CI pending.

## Visual Production V4 — optional opening-frame approval (phase 4)

- Add validated opt-in opening-frame gate; legacy projects retain batch mode by default. Gate all missing/deferred full-frame states server-side, including direct targeted generation, while preview inspection remains read-only. Opening candidates must be prepared and explicitly approved. A bulk replacement queues only the opening while deferring dependents; no existing approval/media is automatically removed. Surface eligible/deferred image counts and use only approved sources in guided continuation.
- Correct missing-only readiness for requirements not synchronized yet, and accept stable scoped reference keys to generate such rows after sync. Add synthetic gate regression. CI pending; no live provider/image calls or main merge.

## Visual Production V4 — composition-first prompt compilation (phase 3)

- Phase 1 unit tests/typecheck/build passed, with five merged-main browser regressions involving V3 reference readiness/UI (run 47782535406). Phase 2 typecheck/build passed but the mock environment style capability was missing; explicitly declare it in the positive test while retaining rejection coverage (run 47783041900).
- Add a full-frame compiler that prioritizes authored current visual state, composition, framing and placement, then visual identities, environment, continuity and style. Preserve complete fragments, record omissions, reject missing essential fragments unless a user explicitly corrects the prompt. Do not feed the entire animated action into every image. Exact visible text retains punctuation and avoids the default unwanted-text negative; legibility remains unverified, and authored conflicts are reported. Explicit visual focus can override heuristic reference ranking.
- Preserve old compiler fingerprints as aliases and do not regenerate saved media. Add targeted synthetic tests. CI pending; real project metadata and ComfyUI artistic results remain unavailable.

## Visual Production V4 — purpose-aware reference conditioning (phase 2)

- Automatic full-frame character/object conditioning uses conservative weights and a delayed bounded sampling window; environment references retain style guidance. Explicit overrides and legacy isolated asset recipes remain available. The second style reference is not silently discarded when an environment identity is selected.
- Actual graph consumes the weight/window; inspect capability for style transfer before dispatch. Expose purpose, parameters and limitations in the existing inspector. Add graph and policy regression tests. These are uncalibrated defaults, not proof of improved output or isolated identity. Live ComfyUI/After Hours evidence remains unavailable; no generation or model downloads. CI pending.

## Visual Production V4 — baseline investigation (phase 1)

- Main baseline cb30a34c. Recorded the supplied 28-second preview observations and current source-level failure mechanisms, without inventing actual generation parameters.
- Added read-only project-scoped local evidence collector and synthetic SQLite test separating recorded job recipes from result metadata; unknown finalized graphs remain unknown.
- Phase 1 CI pending. Actual After Hours workspace, generation metadata and installed ComfyUI capabilities unavailable; live acceptance remains blocked. No generation, project edits or main merge.

## Creative Studio V3 — mobile repair acceptance (phase 8)

- Phase 7 CI run 47760402725 passed: 268 unit tests, 2 platform-dependent skips, 13 mocked browser tests, browser smoke test and native HyperFrames repair test. The synthetic 3-second, 90-frame MP4 matched the sampled browser states including the repaired final-state boundary. Historical fingerprint regression passed.
- Improve repair results with original/resolved/remaining counts, modified scene/shot counts, zero AI usage and honest downstream review guidance. Add an indeterminate bulk checkbox and mobile wrapping for long repair details.
- Extend the existing browser suite to exercise preview, cancel, partial selection, repeated repair, saved draft versions, no automatic approval and no additional provider requests on a phone viewport. Phase 8 CI pending.
- Actual Mac/After Hours data unavailable. No actual project visual quality claim or automatic historical ID renaming. No main merge.

## Creative Studio V3 — historical artwork and native acceptance (phase 7)

- Phase 6 CI run 47759647551 passed typecheck, build, unit and mocked browser suites, including injected database rollback, stale receipt protection and downstream selective reapproval/export gate tests.
- Added conservative read-only adoption of historical full-frame pose timestamp keys using up to 30 retained approved snapshots. Recompute the entire current legacy recipe with the old pose text; require the exact ordered visual descriptions, scope and current reference revision. Existing bindings, history and metadata are not rewritten. Missing historical evidence remains a limitation.
- Added a historical fingerprint regression and a real HyperFrames render/browser scrub acceptance test using three synthetic color plates and repaired timestamps. CI runs it in the existing isolated loopback namespace. No AI generation or new benchmark project.
- Phase 7 CI passed (run 47760402725); actual Mac project and artistic quality remain unverified. No merge to main.

## Creative Studio V3 — integration hardening (phase 6)

- Phase 5 run 47759145011 passed typecheck/build but failed two unit regressions: the motion fixture lacked playback speed/transition, and the new downstream test omitted the required preview scope. Supplied the missing fields without weakening the assertions.
- Bind local repair receipts to the project context, reviewed blockers and exact offered edits. Verify the selected proposal again and confirm the draft/context inside the write transaction. Added synthetic persistence-failure rollback and stale-context tests.
- Phase 6 CI pending. Actual After Hours project, historical compiler fingerprint reuse across timestamp changes and native visual export acceptance remain unverified. No automatic AI calls, artwork regeneration or main merge.

## Creative Studio V3 — authoritative motion coverage (phase 5)

- Phase 4 CI run 47758120949 passed typecheck, build, unit and mocked browser suites.
- Extracted the existing occurrence evaluator into shared playback code; server callers keep the existing exported interface. Corrected interior repeating-event offsets without shifting interval boundaries.
- Creative review, motion requirements and animation compilation recompute temporal coverage from the current schedule rather than trusting persisted coverage flags. Complete frames must have real presentation intervals; native frame actions use the existing action scheduling evaluator. Preserve the creative/production boundary: unresolved movement is a readiness issue, not an automatic creative blocker.
- Explicit plan validation refreshes derived coverage; ordinary review remains non-mutating. A linked sequence's timing does not prove semantic motion or artwork quality. No new AI dispatch or regeneration.
- Added synthetic coverage, cycle-event and downstream approval regression tests. Phase 5 CI pending; real After Hours data, visual export acceptance and historical compiler fingerprint adoption remain unverified.

## Creative Studio V3 — identity reference reconciliation (phase 4)

- Phase 3 CI run 47757201203 passed type checking, production build, unit tests and mocked browser suites.
- Added one grouped, revision-bound repair for explicit, exact registered identity aliases in existing scene/shot membership, dialogue, sequence, action and motion-intent references. Case/whitespace normalization is allowed, but fuzzy matches, out-of-scope identities, role changes and ambiguous names remain manual. Existing identity IDs and approved reference media are not rewritten.
- Reused the alias resolver in AI-generated shot membership and dialogue normalization. Duplicate persistent scene/shot/sequence/action IDs and duplicate motion-intent IDs now have explicit review blockers. New generated sequences sharing an ID can be remapped only where shot-local links are unambiguous; ambiguous same-shot links are rejected. Automatic renaming of historical IDs remains deliberately disabled because external media/approval lineage cannot be inferred safely.
- Added synthetic API and unit regression tests for grouped alias repair, duplicate detection, ambiguous/wrong-role references, and generation-time scoped remapping. Updated the 12-pose fixture to use globally unique shot IDs.
- Phase 4 CI pending. The actual After Hours draft, historical asset lineage and downstream playback/export acceptance remain unverified. Further structured-action recovery and derived coverage refresh remain open.

## Creative Studio V3 — action clock and derived-field repair (phase 3)

- Phase 2 CI run 47756286915 passed typecheck, production build, unit tests and mocked browser suites.
- Use shared wall-clock millisecond conversion for non-looping action validation and playback, so fractional-speed rounding is accepted only when the evaluated endpoint fits. Real overruns remain errors.
- Extend Fix All Blockers to invalid complete-shot image-count hints and zero speed on explicitly static held intervals, with shared normalization helpers and field-level preview. No moving action or authored identity is guessed.
- Historical partial structural corrections compare pre/post validation issues and reject newly revealed errors or unverifiable selected technical fixes. Strict ordinary draft save and approval remain in place.
- Added synthetic action clock and historical draft repair regression tests. Phase 3 CI pending; actual After Hours data, identity alias repairs, broader action repairs, export/approval integration and historical artwork fingerprint acceptance remain open.

## Creative Studio V3 — grouped repair and classification (phase 2)

- Phase 1 CI run 47755554460 passed typecheck, production build, unit tests and mocked browser suites.
- Extended the existing pure timing repair to normalize negligible floating-point boundary drift; grouped first/final corrections within the same pose sequence. Non-negligible overruns, duplicate states and ambiguous clocks are not guessed.
- Added stable issue identifiers, explicit repairability categories and shared counts in Review & Approval. The confirmation lists unresolved blockers and every changed field. No additional provider path.
- Added API regression for partial selection, confirmation, invalid/stale proposals, previous version preservation, zero provider requests, idempotent rescanning and matching current compiled artwork fingerprints across timing-only changes. These are synthetic fixtures, not the saved After Hours draft.
- Phase 2 CI is pending. Further repair rules for structured action timing, uniquely resolvable identity/ID errors, and derived fields remain to be designed against existing validators. Actual Mac project, visual acceptance, and legacy fingerprint reuse remain unverified.

## Creative Studio V3 — local final-pose repair (phase 1)

- Added a shared, non-mutating final-pose boundary repair for unambiguous full-frame sequences, checking visibility at 24 and 30 fps using the shared frame evaluator. AI shot normalization reuses it. Ambiguous overruns, loops and other blockers are deliberately left for review.
- Review & Approval now reports invalid full-frame pose timing as blocking and offers a revision-bound Fix All Blockers timing preview with selectable changes. Apply validates the exact proposed draft and rejects new blockers; versioned persistence keeps history. No image or provider dispatch is performed by the repair endpoint.
- Added synthetic twelve-shot, short-hold and ambiguous-timing tests. CI/typecheck/build and real Mac draft verification remain pending. The original After Hours draft is not available through GitHub. Broader blocker repair categories and full downstream acceptance remain open; see ROADMAP-CREATIVE-STUDIO-V3.md. No changes to main or existing projects.

## Endpoint pose timing and approval parity — 2026-12-07

- Shared sequence readiness now marks concrete pose scheduling failures as Blocking in Creative Review, matching the artwork planner invoked by approval. Missing artwork and speculative artistic capability still do not block creative approval. Endpoint poses explain their zero screen time and identify the affected scene/shot/sequence.
- AI normalization corrects only otherwise ordered, explicitly timed pose lists whose final timestamp equals the sequence end. The final pose receives up to a half-second hold (bounded by half the previous-state gap); authored shot/sequence durations stay unchanged. Ambiguous or too-tight timelines remain blocked. Saved response preview lists pose corrections before import; no provider request is needed.
- Verified the 7-second/8-second endpoint cases against review and planning, preserved the input and confirmed the repaired draft clears both. Targeted suites: 62 passed, one macOS-only test skipped; typecheck/build/diff check passed. Existing chunk advisory remains. The actual 12-shot Mac draft was not accessed or modified.

## Rendering thumbnail accuracy — 2026-12-07

- Replaced all 18 schematic previews with licensed photographic/artistic examples matching the existing technique guidance: photography, digital painting, CGI, ink work, anime/cartoon illustration, watercolor, vector, clay, pixel and paper artwork. Sources include Wikimedia Commons and Pexels; author/license/source/crop/checksum records are bundled in public/rendering-styles/sources.json and human-readable credits.html. Each adapted thumbnail retains its source license.
- Standardized 640×360 crops and local optimized WebP payloads within existing SVG asset paths. Reviewed a contact sheet and adjusted portrait crops for face readability. The selector links to local credits and explains that examples do not guarantee checkpoint results. Stored style values, generation guidance, checkpoint recommendations and selection behavior are unchanged.
- Verified all 18 mappings, licenses and checksums; typecheck, production build and the focused 18-style mapping/compilation test passed. Desktop (1440px) and mobile (390px) browser checks passed for all image decodes, selection, expansion and overflow. Build retains its existing chunk advisory. No ComfyUI, AI generation, models or paid services were used.

## Rendering style library and selector — 2026-12-07

- Centralized 18 rendering techniques in a versioned registry, preserving the original six stored names. Creative Studio uses the existing SampleGrid with six featured styles and three expandable categories. Bundled original schematic thumbnails are technique previews, not verified model-output samples.
- Connected registry guidance to creative requests, reference and full-frame image prompts, negative conditioning, model recommendations, style compatibility checks and new result metadata. Recorded style changes mark reference compatibility stale while preserving media and versions. Explicit checkpoint overrides remain validated.
- Verified 48 focused tests, typecheck, production build, and desktop/mobile selection checks at 1440 and 390 pixels including all thumbnail decodes. Build retains the existing bundle advisory. No live model generation, provider request or project changes. Artistic output across the 18 styles is unverified.

## Shot-aware reference selection — 2026-12-07

- Added derived framing/current-state/visible-identity context to full-frame planner rows. Reference selection now resolves approved references for visible subjects instead of defaulting to the first reference or primary environment. Character/environment consistency settings are independently applied; explicit user choices remain explicit.
- Selection and omission reasons are shown in the generation inspector and saved with new image results, alongside the current one-identity-image limitation. Existing reference/media versions remain intact.
- Verified 33 image-generation tests, typecheck and production build. Historical After Hours metadata is unavailable here; no live generation or project changes. Structured compiler/state isolation, opening-frame gate, exact text and finalized workflow metadata remain open in the V2 roadmap. This is a bounded baseline/reference-selection slice, not completion of V2.

## Reference selection layout — 2026-12-07

- Applied the supplied Project Selection layout: scoped identity attention rows, six artwork/reference status counts, counted generate-all/missing/updated buttons and a disabled artwork action with its reference explanation.
- Identity rows open the existing reference workspace focused on the selected identity. Generation continues through the existing scoped, confirmed job operations. Counts use backend readiness rows; no illustrative values are hardcoded.
- Typecheck, production build and diff check passed. The existing bundle-size advisory remains. CSS adapts to mobile widths; mobile browser visual acceptance remains unverified. No provider requests, image generation or project data changes.

## Reference readiness synchronization — 2026-12-07

- Synced feature/visual-production-v3 with main 7f86a0e. Removed historical-image existence as the missing-reference test; backend status now follows identity revision, approved availability, candidate inspection and failure state.
- Full-frame blockers include shot character, environment and required object dependencies. Scoped summaries and identity cards use backend status; missing, updated and all-required generation controls skip compatible pending candidates. Existing reference history is preserved.
- Verified 31 image-generation tests, typecheck and build. Added Night Office Tower/Mateo regression: one outdated plus one missing reference yields two blockers. No live ComfyUI/provider requests or project changes. Remaining controls and verification gaps are tracked in ROADMAP-VISUAL-PRODUCTION-V3.md; this is not full feature completion.

## Shot duration normalization handoff — 2026-12-07

- Fixed validateShot dropping sourceSeconds supplied by scene duration normalization. The existing repairShot conversion now receives the original shot duration and scales dependent action intervals, progression, visual states, transitions, cycles, motion and sequence pose times together.
- Added full-plan regression cases for 7→5 and 8→6 second shots, covering action/state/pose conversion, source preservation and strict reopening of the saved draft. These use synthetic fixture data matching the reported duration changes; the original failed Mac response was not accessed here.
- Verification: 27 action tests and 14 Creative V2 API tests passed; TypeScript typecheck passed. No provider request or saved project changes. This corrects a missing handoff rather than expanding the bounded overrun heuristic.

## Full-frame shot composition and continuity — 2026-12-07

- Shot composition, description and camera direction now lead full-frame artwork prompts before shared location identity text. Automatic Background references used for complete shots guide style at reduced strength; an explicitly selected reference retains its requested structural conditioning.
- Opening doors, revealing a new view and unfolding a document use stronger image-to-image conditioning when a prior frame exists. Replacing an approved source frame marks approved image descendants that were conditioned on the old source as needing review, while preserving their artwork versions.
- Verification: 30 image-generation tests passed, including prompt priority, automatic/explicit reference handling, structural frame change and dependent approval invalidation. Typecheck and production build passed. The build retains its existing large-chunk advisory. No live ComfyUI request or project data changes were made. The Elevator to Nowhere images are on the Mac, so visual acceptance of the corrected shot remains open.

## Registered subject/category reconciliation — 2026-12-06

- AI object/environment actions reconcile their category against a uniquely registered object/environment subject. Generic object/environment channels follow the resolved category; unknown or ambiguous channels still fail. Known misplaced details remain in the description, and reconciliation is recorded as a review note.
- Manual edits remain strict. Character subjects are not reinterpreted as environments, missing identities are not invented, and multiple matching registries do not cause automatic category changes.
- Verification: 40 focused action and Creative V2 API tests passed; TypeScript typecheck and diff check passed. No provider calls or saved project changes. The reported Mac response and the exact channel of “Button lights alone” were unavailable, so complete recovery remains unverified.

## Bounded AI schedule normalization — 2026-12-06

- Corrected cycle fitting to scale visual-state timestamps and transition durations together with action intervals and progression.
- AI full-frame schedules starting at zero can reconcile a maximum 20% duration overrun by fitting all interval actions together. Action order and relative overlaps are retained, dependent times scale together, and each action records a pacing review note. Partial-shot schedules, event collections, larger overruns, manual edits and legacy layered sequences remain strict.
- Verification: 25 action tests and 14 Creative V2 API tests passed; TypeScript typecheck passed. Includes source preservation, downstream manual round-trip and rejection of larger/legacy overruns. No provider calls or project data changes. The reported saved Mac response was unavailable and its recovery is unverified.

## AI action detail and final-pose recovery — 2026-12-06

- AI actions with known detail fields from another category retain those fields in the action description while valid category details remain structured. Manual action edits still reject misplaced fields.
- An AI frame action whose final visual state lands exactly at its action end moves that state 0.1 seconds earlier, or by one quarter of a shorter action, only when it remains after the preceding state. This lets the final pose appear in output frames without changing the action duration. Ambiguous timing remains subject to validation.
- Focused action tests: 24 passed. TypeScript typecheck and diff check passed. No provider request, artwork generation, or project data change was made; the reported saved response has not been imported here.

## AI frame-state recovery — 2026-12-06

- For AI-generated frame actions with an explicit empty visual-state list, derive ordered, visible states from distinct initial, progression and final descriptions when the action interval can show them. Keep manually edited actions strict and leave ambiguous or too-short actions blocked.
- Existing actions without an explicit visual-state list retain their established artwork requirement behavior. Focused action tests: 23 passed; TypeScript typecheck and diff check passed. No provider request or saved project data was changed. The reported 200-second response remains on the user's Mac and has not been recovered here.

## Creative plan timing and local recovery — 2026-12-06

- Rebase unambiguously shot-relative action intervals onto the sequence clock before timing validation. Preserve elapsed visual-state times and reject ambiguous non-cycle timing rather than compressing the action. A static hold can normalize an AI-generated zero speed; moving and manually authored actions remain strict.
- Report independent action/sequence/shot issues together. Jobs can preview a saved response, show timing corrections, and validate advanced local edits before importing as a draft. Applying a reviewed edit checks the candidate and draft revision again; no provider request is sent.
- Existing targeted repair and approval workflows remain separate. This does not make every malformed provider response repairable, and draft validation is not artistic or production approval.

# Development progress
## Saved-result recovery eligibility — 2026-12-06

- Inspected the newer rejected Elevator to Nowhere response. It contains two elevator-door actions marked as objects while referencing the environment, a frame action with only one visual state, five scenes totaling 126 seconds for a 90-second brief, and one shot in each of the first four scenes despite a four-shot setting. This response cannot be recovered through the narrow local repair without changing the plan substantially; no project data or AI provider was touched.
- Job history now offers "Use saved AI result" only when the complete stored response passes current validation and can be saved. For an invalid stored response it shows the recovery error in job details. A focused API test covers both recoverable and unrecoverable responses; all 14 creative API tests, TypeScript validation, production build, and the live eligibility check passed.

## Rejected creative plan recovery — 2026-12-06

- Diagnosed the saved 90-second Elevator to Nowhere response: an action from 2–5 seconds used shot-relative visual-state times 2 and 5 instead of action-relative 0 and 3. AI validation now rebases only this unambiguous interval pattern. Manually authored timing remains strict.
- Added a local "Use saved AI result" action to failed creative plan jobs. It revalidates the stored response against the unchanged draft and project, saves a new draft version without a provider request, and preserves the existing retry action. A stale project or response still fails without changing the draft.
- The rejected response validated in memory as 3 scenes and 12 shots after the timing fix, then was recovered locally as draft version 4 for The Elevator to Nowhere. Nine shots have fewer than the selected three actions, so Review will block approval until those actions are planned. No live AI request or artwork generation was made.
- Verification: action tests (20), creative API tests (14), TypeScript typecheck, production build, and local app response passed. The production build retains its existing large-chunk advisory.

## Creative action count control and identity repair — 2026-12-06

- Added Format choices for AI-decided, at least two, or at least three distinct structured actions per shot in sequence plans. The creative prompt requests the selected minimum, and review flags each short shot before approval while keeping the generated draft available for manual editing. Visual states remain separate from action count.
- AI response normalization removes an unused character-roster copy of the same named prop or environment only when the identity ID also matches. Referenced or ambiguous duplicates still fail validation; manual draft saves remain strict.
- Verification: focused planning/action tests and local creative API tests passed, TypeScript typecheck and production build passed. No AI request, artwork generation, or saved project data change was made.

## Creative plan state-count validation fix — 2026-12-05

- Aligned the AI-facing sequence output schema with the existing server contract: `frames` sequences require at least two distinct pose strings, while static sequences may keep an empty pose list. The schema now also communicates the existing 24-pose maximum. Strengthened the sequence prompt to explain when to choose `frames` versus `static`; server validation remains authoritative.
- Corrected the job detail wording: failed validation after a provider result no longer appears as though the provider never finished. Codex's model name remains unavailable when Codex does not report it.
- Verification: full `npm test` passed (229 passed, 2 platform-dependent skips), `npm run typecheck`, production build, and Ajv schema behavior checks passed. No provider request or plan generation was run. The build reports the existing large-chunk advisory.

## V6 Phase 2 — full-frame workspace retirement slice — 2026-12-05

- On `feature/super-simple` (source archive `backup/legacy-production` at `d048187a0e250eef043b508d10ffd917fe8a7c01`), removed cutout editing/refinement, layer attachment, and landmark/face-overlay controls from the active full-frame production and reference workspaces. Removed the now-unreferenced cutout eraser component and its styles. Artwork/version history, preparation, approval, generation, timing, rendering, and stored candidate metadata remain intact.
- Updated the sequence browser regression to confirm earlier artwork versions remain accessible while cutout and face/hand overlay tools are absent. `npm run typecheck`, `npm run build`, `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser`, and `git diff --check` passed (workflow checks plus 13 browser tests). Unit tests were not rerun for this client-only slice. Build retains the existing large-chunk advisory.
- Phase 2 remains in progress: server-side legacy routes/data structures still need dependency review. The Cloud workspace has no configured `WANDERER_DATA_DIR` or project database, so the authorized data cleanup cannot be performed here. No project database or media was modified.

## V6 Phase 0 source archive and Phase 1 review — 2026-12-05

- Created and pushed `backup/legacy-production` at the exact pre-simplification baseline `d048187a0e250eef043b508d10ffd917fe8a7c01`. This branch preserves source and lockfiles, not project data. The remote `main` still points to the pinned baseline; `develop` is `fab32af01a453158d5075b7a0e4e36d5f7fd3a98`. The implementation branch is `feature/super-simple` at `89f15b736d8868e8fda45772e5894b034b3ef4af` before this documentation update. Its worktree was clean before V6 edits.
- Source inspection: full-frame coverage is an existing `fullFrame` path in the sequence planner/readiness/assembly pipeline. The active code also still has a legacy scene-picture workflow, a production-format selector, layered/rig sequence methods and a separate Motion Editor. These are the Phase 2 retirement candidates; shared asset/version, timing, preview, audio/effects, jobs, and HyperFrames paths must be dependency-checked before removal. No second renderer was identified.
- Database inventory: `WANDERER_DATA_DIR` is unset, `/workspace/Wanderer/workspace` is absent, and no SQLite database file was found in the checkout. Following the user's authorization, legacy project records/media may be removed while preserving global settings, but there was no database target to clean. No project data was modified.
- Schema/dependency evidence: SQLite migrations currently reach `PRAGMA user_version=3`; creative plans use schema v2 and structured actions schema v1. Current runtime dependencies include React, Vite, Node/SQLite, HyperFrames, GSAP, and existing image/AI adapters; no dependency was removed in this source-only phase.
- Updated the V6 roadmap and cross-references while preserving the V5.1 roadmap as `ROADMAP-PRODUCTION-SIMPLIFICATION-V5.1.md`. Targeted Phase 1 regressions passed: `node --test tests/full-frame-production.test.mjs tests/sequences-v3.test.mjs tests/creative-approval-boundary.test.mjs tests/sequence-cuts.test.mjs` — 24 passed, 0 failed. Earlier full-suite result on this branch: 228 passed, 2 platform-dependent skips; typecheck, build and browser suite also passed before these documentation-only edits.
- Phase 0 source archive is complete; project DB cleanup is pending an available data root (none is mounted here). Phase 1 coverage and open-ended creative validation are implemented and fixture-verified. Phase 2 legacy retirement has not started. No merge or PR was created; reconcile `main` and `develop` before PR.

## Open-ended movement plan validation — 2026-12-05

- Removed the AI-plan validation error that required structured action phases for every meaningful movement sequence. Natural movement direction can now survive plan validation without an action record; actual artwork, timing, and renderer readiness remain handled by the existing production checks.
- Added an AI-path regression test for a movement description with no structured action phases. Verification: `node --test tests/sequences-v3.test.mjs` passed (12/12); `npm test` passed (228 passed, 2 platform-dependent skips, 0 failed).

## Creative Studio quality labels — 2026-12-05

- Clarified Research & Ideas quality controls: **Production quality target** guides the creative plan; **Image generation quality** selects the ComfyUI preset and animated-shot image-count cap. The inherited option is now labeled **Match production quality**, with helper copy explaining the relationship. Saved setting values and generation behavior are unchanged.
- Added browser assertions for the labels and inherited default. Verification: `npm run typecheck`, `npm run build` (existing large-chunk advisory), and `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed; 13 sequence-control browser tests passed.

## Production Simplification V5.1 — continued implementation — 2026-12-05

- Continued after the Phase 1 review checkpoint under the user's explicit instruction to proceed through all phases without pausing. The actual implementation completed the bounded Phase 1 slices, partial Phase 2 shot-first Creative Studio presentation, Phase 3 continuity prompt inheritance, Phase 4 full-frame requirements through the existing ComfyUI planner, and Phase 5 coverage/timing through the existing evaluator and HyperFrames assembly. Existing compose/export, jobs and providers were retained; no competing architecture was added.
- Phase 6: shot summaries, visible movement instructions and collapsed Advanced Production Details are implemented. References / Artwork / Animation / Scene Preview are the four primary workspaces; secondary artwork preparation, history and approval tools are collapsed by default. Desktop/mobile browser coverage passes. Later-stage composition/export reuse existing functionality; no new sample production or artwork was made, per V5.1 exclusions.
- New projects now default to full-frame sequence planning; users may still select the legacy scene plan. Existing stored project formats are preserved without migration. New sequence-mode scenes and shots begin with one complete still-image requirement, so manual additions follow the new production path.
- Verification on this branch: `npm test` — 227 passed, 0 failed, 2 platform-dependent skips; `npm run typecheck` passed; `npm run build` passed (Vite reports the >500 kB JS chunk advisory); `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed, including 13 sequence-control tests at desktop/mobile sizes; `git diff --check` passed. The full test suite required local network access for its in-process server fixtures. A follow-up browser run fixed a race in the test helper by waiting for the collapsed tools disclosure to render before opening it.
- Updated old assertions to reflect open-ended creative approval and the distinction between plan approval and production preview readiness. The Mac workspace is still unavailable: no real project backup/restore, live ComfyUI run, live AI call, actual production render, or human artistic review occurred. Technical fixtures do not establish artistic consistency or natural movement.
- Phase status: Phase 1A–1E complete; Phase 2 is substantially implemented but not a wholesale Creative Studio redesign; Phases 3–5 use the existing prompt, artwork planner, timing evaluator and renderer paths with fixture verification; Phase 6 has the four primary workspaces and collapsed secondary controls. Phases 7–8 retain the existing composition/export implementation without a new live render. Phase 9 technical verification passes. Real-project recovery, live ComfyUI/provider execution, full project compatibility on the Mac, and human artistic review remain unverified or deferred.
- No commit or PR was created; no merge was performed. The implementation remains on `feature/super-simple` for diff review and PR preparation against `develop` after `main`/`develop` divergence is reconciled.

## Production Simplification V5.1 — Phase 1B — 2026-12-04

- Implemented full-frame still and animated-state coverage through the existing sequence planner, readiness validation, shared timing evaluator and HyperFrames assembly path. A Still Shot holds its complete image; Animated Shot state times are validated, and the final image holds through the shot end. Legacy layered backgrounds retain their prior coverage behavior.
- Full-frame artwork planning now carries shot composition and applicable character/object/environment/style references into prompts, fingerprints the full-frame production specification, and avoids duplicate action-isolated image requirements for complete-frame shots. Existing ComfyUI and asset-approval paths remain in use.
- Added targeted fixture coverage for full-frame stills, invalid/missing coverage, timed animated states, too-short states at output FPS, final-state hold, missing approved artwork, prompt identity/reference inheritance, no duplicate action artwork, and legacy layered coverage. Existing event timestamp rebasing and cross-sequence dependency remapping fixes remain included on this branch.
- Verification: `node --test tests/full-frame-production.test.mjs tests/sequence-cuts.test.mjs tests/action-playback.test.mjs` — 3 files passed, 0 failed. `node --check` passed for changed server modules. `git diff --check` passed. Typecheck/full suite could not be run because dependencies (`node_modules`, including TypeScript/esbuild) are unavailable; dependencies were not installed.
- No live ComfyUI, AI, production database, approved artwork, or renderer operation was performed. Real Mac backup/restore and real-project compatibility remain deferred because the workspace is not mounted.
- Modified for this phase: `app/shared/sequences.ts`, `app/shared/production-capabilities.ts`, `app/shared/sequence-readiness.ts`, `app/server/creative/sequences.mjs`, `app/server/creative/schema.mjs`, `app/server/sequence/assets.mjs`, `app/server/sequence/assemble.mjs`, `tests/full-frame-production.test.mjs`, `tests/sequence-cuts.test.mjs`, `ROADMAP-PRODUCTION-SIMPLIFICATION.md`, `ROADMAP.md`, and this log. No existing project data was modified.
- At this checkpoint, Phase 1B was complete; the user subsequently authorized continuing through the remaining Phase 1 slices, recorded below.

## Production Simplification V5.1 — Phase 1C–1E — 2026-12-05

- Creative movement direction is now open text in the legacy motion fields and motion-intent type. AI planning prompts preserve requested movement, allow full-frame states without mandatory structured-action records, and use `unsupported` only to describe execution needs without changing story intent. Unsupported or unresolved motion, camera, references, asset requirements and sequence readiness are labeled **Unverified** during creative review; malformed identities, factual source requirements, scene/shot timing, and actual execution validation remain enforced.
- Creative approval no longer demands a predefined movement taxonomy, a matching executable action for each required intent, or artwork/animation readiness. The existing asset planner still compiles the plan, and the selected renderer now fails explicitly for an unsupported camera preset instead of silently rendering it as static.
- Phase 1D source review found no confirmed duplicate planner, asset manager, animation engine or renderer to consolidate. Existing authorities were retained; no architectural duplication was added. Phase 1E removed the obsolete unsupported-requirement branch from creative review while retaining truthful unverified reporting.
- Added a focused approval-boundary regression test for arbitrary movement direction, unresolved animation coverage, and structural timing remaining blocking. Updated existing assertions for the new review classification and revised planning prompt.
- Verification: `npm run typecheck` passed. `node tests/creative-v2.test.mjs` passed (11/11); `node tests/production-capability.test.mjs` passed (6/6); targeted creative approval, full-frame production, sequence-cut and action-playback tests passed (4 files, 0 failures). Server syntax checks and `git diff --check` passed. Integration tests needed local-network permission and passed on the permitted rerun.
- A lockfile-based `npm ci --omit=optional` installed test/build dependencies into ignored `node_modules`; no tracked dependency manifest changed. No AI/provider, ComfyUI, real project database, approved artwork or production rendering was used. Mac backup/restore remains deferred.
- Phase 1 implementation files include the Phase 1B list above plus `app/client/creative-story-v2.tsx`, `app/shared/creative-v2.ts`, `app/shared/motion-intent.ts`, `app/shared/creative-review.ts`, `app/server/creative/production.mjs`, `app/server/creative/motion-intent.mjs`, `app/server/creative/repair.mjs`, `app/server/creative/engine.mjs`, `tests/creative-approval-boundary.test.mjs`, and updates to `tests/creative-v2.test.mjs` and `tests/production-capability.test.mjs`.
- **Checkpoint:** Phase 1A–1E implementation is complete on `feature/super-simple`. Work continued after this checkpoint at the user's explicit direction. Real-project compatibility remains unverified because the Mac workspace is unavailable.

## Production Simplification V2 planning — 2026-12-04

- Added `ROADMAP-PRODUCTION-SIMPLIFICATION.md` as a documentation-only extension of the prompt-driven production roadmap. Updated `ROADMAP.md` to identify its historical scope and link the proposal; current implementation evidence remains tracked in this file and specialized roadmaps.
- Read-only source review confirmed the existing capability checks in `app/shared/production-capabilities.ts` and `app/shared/sequence-readiness.ts`, plus `PRODUCTION-CAPABILITY-AWARENESS.md`, automated tests and a sanitized fixture. The proposal reuses this mechanism and distinguishes technical checks, fixture renders, live production and artistic acceptance.
- Refreshed checkout observed on branch `work` at `d048187a0e250eef043b508d10ffd917fe8a7c01`, clean before this documentation change. Local `main`/`develop` refs are absent. Remote refs could not be read because the configured proxy was unreachable; branch divergence remains unverified.
- No application code, production database, project data, approved artwork, provider or renderer was changed or invoked during this documentation review.
- After separate Phase 0B authorization, checked the configured data location: `WANDERER_DATA_DIR` is unset, the default `/workspace/Wanderer/workspace` directory is absent, and no SQLite project database or Mac `/Users` volume is mounted in this cloud environment. No representative project was available to back up or restore; production data was not copied or touched. The configured proxy also blocks `git ls-remote`, so remote `main` and `develop` remain unknown.
- Baseline test attempt on Node v24.22.3: `tests/action-playback.test.mjs` passed; `tests/production-capability.test.mjs` and `tests/sequence-production.test.mjs` could not load because `esbuild` is missing from the uninstalled `node_modules`. Dependencies were not installed because network access is unavailable. No production rendering, live AI or ComfyUI operation was attempted.
- The user authorized all phases and explicitly deferred real-project checks while Mac access is unavailable. Phase 0 is revised to permit fixture-based isolated implementation; real-project backup/restore is still required before any operation on real project data, and Mac measurements remain unverified. This does not establish real-project safety or Mac performance.

Structured action work (branch `feature/structured-action-states`): explicit visual states, per-state artwork inputs, movement coverage checks, and initial production controls are implemented. The saved 9:16 Last Light draft was backed up and repaired to 3 scenes and 9 shots. The exposed path has one Walking action with three planned states and no generated artwork. Targeted action and planning tests, type checking, and a production build pass. Broader movement coverage, automated shot repair, full state version controls, real image generation, and playback/export acceptance remain open.
Visual production follow-up: action and individual-state filters are available during generation, the batch confirmation shows new image work, reused assets and satisfied states, and action counts use state occurrences so shared artwork is counted correctly. Version selection and approval continue through the existing artwork controls. Live image and export acceptance remain open.
Playback follow-up: authored visual states now drive the shared action scheduler and action-only frame sequences compile through the existing preview and export assembly path. Legacy frame sequences keep their existing artwork path. Unit and sequence compilation tests pass; a rendered video and live image generation remain unverified.
Manual planning and review follow-up: sequences and actions can be reordered in Creative Studio, and the selected production action shows each state's saved description, prompt, and current artwork status. Manual duplication, full state version controls, and responsive visual review remain open.
Scene planning follow-up: script scenes and shot tabs now surface their shot, action and planned-state counts. Sequence planning opens the hierarchy with separate planned image counts and a visible warning for unsupported rigged or layered methods. Type checking and build pass. The browser suite could not start because its pinned Playwright Chromium executable is absent from the local cache.
Local image generation (branch `feature/local-image-generation`): Milestone 1 is implemented and verified live against the installed ComfyUI. See “Local image generation evidence” at the end of this file and [IMAGE-GENERATION.md](IMAGE-GENERATION.md).
Workflow integration: Creative Studio and Visuals & Animation now share one user-facing workspace with separate Plan and Visuals & Animation panes, followed by Compose and Refine → Export & Publish. The underlying four-step project values remain for compatibility. See “Four-step workflow evidence” below for the original workflow verification record.
Status: local Phase 0–10 implementation and verification evidence is on feature branches. Individual phase reports record the remaining scope.
- [ ] Phase 0 — Video engine and quality validation: four playable 1080p/30 native HyperFrames samples technically verified. Human approval of cinematic quality is pending.
- [x] Phase 1 — Application foundation and UI (verified on feature branch; integration pending)
- [ ] Phase 2 — Creative Studio (implemented and tested offline on feature branch; live providers not verified)
- [ ] Phase 3 — Artwork and asset library (local/manual path verified; optional image provider and automatic extraction not implemented)
- [ ] Phase 4 — Character animation (editor and koi rig verified; general skeletal/anatomical motion pending)
- [ ] Phase 5 — Cinematic effects and audio (local presets, mixing, and English lip sync verified; advanced and multilingual quality gates open)
- [ ] Phase 6 — Complete video production (in-app native assembly/export verified; unattended workflow and long-form gates open)
- [x] Phase 7 — Compose & Refine (local timeline, native trim and history verified on feature branch)
- [ ] Phase 8 — Production management (native queue, retry and restart recovery verified; broader ETA and checkpoint features open)
- [ ] Phase 9 — Original Series Studio
- [ ] Phase 10 — Quality and production optimization (technical benchmarks and reuse verified; equal-quality comparison and acceptance open)
## Phase 1 evidence
- Branch: `feature/app-foundation`; integration target: `develop`; do not merge to `main` without approval.
- Five-step workspace, universal themes, SQLite project saving, persistent local import history and notifications, and AI header/settings shell available. [Scope and checks](docs/PHASE-1.md).
- Five targeted API tests, typecheck, one final production bundle and desktop/mobile Chromium smoke test passed. A Phase 0 MP4 was imported, played and seeked without an AI request.
- Phase 0 native renderer benchmark evidence is kept in its separate [PR #1](https://github.com/jeromeongcz/Wanderer/pull/1); not pulled into this branch. Phase 1 neither reran nor merged it.
- Phase 2 and later phases were not started.

## Phase 0 evidence
- Source and tests: [benchmarks/phase0](benchmarks/phase0). [Verified results and limitations](benchmarks/phase0/RESULTS.md).
- B01–B04 native renders and technical gates passed. Voice is local, English-only proof of concept: −5.4 dBFS; no measurable alignment offset at 16 kHz against the prepared waveform. Motion is stylized, not production full-body acting.
- One image generation reused in three samples. Renders required no text or image requests. No provider token counts were exposed for artwork preparation. Provider integrations, target-machine export performance and further language checks are pending.
- Integration target: `develop`. No merge to `main`. Stop here until Jerome approves proceeding to Phase 1.

Planning update: AI-PROVIDERS.md specifies three providers, free-only OpenRouter, per-process model/reasoning and persistent active-provider header. Implementation and live capability verification remain pending.

## Phase 2 evidence
- Branch: `feature/creative-studio`, based on verified Phase 1 source. [Scope and verification](docs/PHASE-2.md).
- Unified drafting, source review, storyboard approval, validated per-process routes, persistent progress/history, and safe rate-limit behavior.
- 12 API tests and Chromium workflow checks passed. No live inference calls; OpenRouter verification deliberately rejected incomplete pricing metadata.

## Phase 3 evidence
- Branch: `feature/artwork-engine`. Local raster artwork and shared approval-gated asset library verified. [Scope and checks](docs/PHASE-3.md).
- 15 API tests, typecheck, build and Chromium verification passed. Zero provider requests.

## Phase 4 evidence
- Branch: `feature/animation-engine`. [Motion editor and native playable benchmark](docs/PHASE-4.md).
- 18 API tests, typecheck, production build, Chromium and native 1080p/30 validation passed. No provider calls.

## Phase 5 evidence
- Branch: `feature/effects-audio`. [Effects, sound and native Forest Voices benchmark](docs/PHASE-5.md).
- 21 tests, typecheck, production build, Chromium and a decoded 1080p/30 native spoken clip. No creative provider calls.

## Phase 6 evidence
- Branch: `feature/video-production`. [Native project export and real three-scene app benchmark](docs/PHASE-6.md).
- 23 targeted tests, typecheck, production build and Chromium checks; verified and reused a 13-second 1080p/30 H.264/AAC project export.

## Phase 7 evidence
- Branch: `feature/scene-editor`. [Preview, editing and native trim verification](docs/PHASE-7.md).
- 24 tests, Chromium, typecheck and build. A 42-frame native trim passed full decode.

## Phase 8 evidence
- Branch: `feature/production-management`. [Production queue and recovery](docs/PHASE-8.md).
- 26 API/logic tests and Chromium queue controls passed. No live provider requests.

## Phase 9 evidence
- Branch: `feature/series-studio`. [Series Bible, episode canon and continuity](docs/PHASE-9.md).
- 28 targeted tests and browser validation passed. No live provider requests.

## Phase 10 evidence
- Branch: `feature/production-optimization`; includes all app phases and the exact Phase 0 fixtures. [Integrated benchmark and implementation report](docs/PHASE-10.md).
- 30 application and 4 Phase 0 tests, TypeScript, build, Chromium; verified B05–B08 native playable outputs and local output diagnostics.
- `main` and `develop` remain unchanged. Some feature and human-quality gates remain open; see linked results.

## Create Video UI follow-up
- Eight offline illustrated content-type cards replace the dropdown. Native radio controls preserve keyboard navigation, the default, and saved content type.
- The Local workspace indicator and Jobs button now sit together in the header. Verified at desktop and at 320–390px, including touch selection, keyboard selection, project persistence and opening the queue. No live provider or image generation calls.

## Four-step workflow evidence
- Branch: `feature/four-step-workflow`, based on `main` (all earlier phase PRs are merged there). Not merged; PR opened for review.
- Implemented and verified: four-step stepper with real completion marks; Create Video outside the stepper; versioned idempotent migration (`PRAGMA user_version` 2; tested on a synthetic five-step database and on the real workspace); Creative Studio tabs; Visuals & Animation workspaces; motion undo/redo/duplicate; composition strip and local quality review; publishing kit with validation and conflict detection; project title that follows the plan until customised; “Publishing metadata” AI process route; Jobs beside Local with dropdown panels.
- Checks run: typecheck; `npm test` 34/34 (includes new `tests/workflow.test.mjs`: migration, step validation, publishing kit, title behavior); `tests/browser.mjs` end-to-end (four steps, notes, simulated provider route and job, plan approval, artwork, motion playback, effects/audio, timeline history, export queue, Series, mobile layout); manual desktop and 375px checks of all four workspaces; one production build. No live AI provider was called.
- Not implemented (see [WORKFLOW.md](WORKFLOW.md) status table): motion keyframes/drag-and-drop clips/rotation/opacity/easing/per-animation visibility, facial and body character animation, multitrack composition, clip split, per-cut transitions, timeline zoom, composition-level audio mixing, natural-language edits, AI metadata generation, rendered thumbnails, platform publishing, server-enforced Guided-mode approval gates.
- Known limitations: the Scene Planning, Script and Research tabs edit the same plan, so Save draft appears in two tabs; Character Animation is an honest capability list, not an editor; the quality review is deterministic and technical only; a project’s stored step is shared across browsers.

## Local image generation evidence
- Branch: `feature/local-image-generation`, based on `feature/four-step-workflow` (PR #13, not merged). Not merged to `main`.
- Implemented (Milestone 1): ComfyUI adapter (loopback only, client-chosen job IDs, WebSocket opened before submit with polling fallback, targeted cancel, duplicate-job check before resubmitting, immediate fetch of temp images), standard seven-node workflow built in code with `PreviewImage`, SDXL and Animagine presets and prompt builders, Settings → Image Generation, Generate Visuals → Local AI image (draft results, use in scene, save to library, approve, regenerate, discard), real progress in Jobs, shared database heavy-job lock with the export queue, restart reattach, full PNG validation. Backgrounds follow the project shape; characters are portrait and objects square.
- Automated checks: `tests/imagegen.test.mjs` (16 tests against a mock ComfyUI with HTTP and WebSocket); typecheck; one production build; full test suite.
- **Live results on this Mac mini (Apple M1, 16 GB), ComfyUI 0.43.0, Draft size, one image at a time:**
  - Stable Diffusion XL, 1024×576, 25 steps (`dpmpp_2m`, `karras`): **148 s** including the first model load; valid 1024×576 PNG (about 1.2 MB). Output: a moonlit ruined temple, good quality.
  - Animagine XL 3.1, 1024×576, 28 steps: **248 s** including a roughly 70 s checkpoint swap. The wide canvas produced a five-view character sheet, which led to the fixes below.
  - Animagine XL 3.1, 576×1024 portrait, 28 steps, model already loaded: **155 s**; valid PNG, a single character on a plain background after the prompt fix. An earlier run with scene tags in the prompt placed the character inside a scene; one run under memory pressure (about 3 GB RAM free) took 353 s.
  - Targeted cancel on the real server: a job cancelled at step 3 stopped in about 3 s and ComfyUI's queue was empty afterwards; no other job was touched and the global interrupt was never called.
  - The scene's own picture was never changed by generation.
- Fixes found only by live generation: characters are generated portrait and as one figure (landscape gave a sheet of views), and character prompts leave out the scene's environment and camera so the plain background is respected.
- Not verified: other Mac models or GPUs, ComfyUI versions other than 0.43.0, transparent output (none is produced), long batches, and behaviour with other apps competing for memory.
- Not implemented (Milestone 2 and later): per-scene asset lists, asset groups and “generate missing assets”, multi-image candidate comparison, background removal, character consistency (reference images or LoRA), image sequences and layered composition.

## Local image generation: Milestone 2 evidence
- Branch: `feature/image-asset-requirements`, stacked on `feature/local-image-generation`. Not merged.
- Implemented: Assets needed tab (Visuals → Generate), asset list synced from the creative plan with manual edits preserved, batch planning with image count and measured time estimate, confirmation required above 3 images, images grouped by model, failed images recorded and retried without stopping the batch, candidate strip with enlarge, approve (library plus character layer links) and discard.
- Checks: 25 image tests against the mock ComfyUI (9 new), full `npm test` 62/62, typecheck, build, browser end-to-end.
- Live batch on this Mac mini (M1, 16 GB), draft size: two images grouped by model, no errors. SDXL temple background 1024×576 took 169 s; Animagine character 576×1024 took 247 s including the model swap; 416 s total. Both saved to the right assets.
- Not verified: batches larger than two images and the over-3 confirmation against the real ComfyUI.

## Creative Studio V2
The five Creative Studio workspaces now share a single versioned production plan. Development was limited to Creative Studio and compatibility adapters. See [CS-01 through CS-12 and verification](ROADMAP-CREATIVE-STUDIO-V2.md). The release branch is `feature/creative-studio-v2`; main was not changed by this work. Live provider acceptance and shot-level production execution remain outside this verified integration.

## Automated sequence production V3

See [the V3 roadmap](ROADMAP-PROMPT-DRIVEN-PRODUCTION.md) for the retained baseline, branch sequence and Forest Journey review gate.

### Automated sequence production V3 preview

The integration branch adds an opt-in timed-sequence workspace, not a replacement for existing V2 projects. The 60-second app-path acceptance video finished 1,440 native HyperFrames frames at 720p/24 fps from 12 shots across six scenes. It reused 11 prepared art assets, rendered local English speech and ambience, and kept captions in time. The local ComfyUI protocol fixture exercised the real queue and asset persistence without claiming live image inference. The latest verified render took about 95 seconds on Linux. Local Apple Silicon measurements, real generation and artistic sign-off remain open; see the V3 roadmap for capability-level limits.

### V3 feature follow-through
Implemented the bounded continuation, local pose/matte paths, frame comparison, optional character-relative layer anchors, split character voice settings and recorded phonetic timing described in the V3 roadmap. Live acceptance and Mac testing are deferred; this is not a release sign-off.

### V3 local character and speech follow-through
Versioned local landmark tracking, aligned procedural mouth artwork, landmark-based continuity diagnostics and optional multilingual local speech are implemented on the V3 branch. Device, model and artistic acceptance remains deferred.

## Image Generation V2 — 2026-12-03

Branch `feature/image-generation-v2`, base `add2992`, user-authorized PR target **main**. All 12 phases were implemented/tracked without intermediate implementation review. See [the phase-by-phase record and remaining acceptance gates](ROADMAP-IMAGE-GENERATION-V2.md). Existing medium-run changes were inspected and preserved through integration. Single agent; no dependency additions; Wander Studio untouched; four production stages and native HyperFrames retained.

Delivered: separate atmosphere/rendering preferences; validated SDXL-family registry and explicit style routing; deterministic compact prompt compilation/inspection; persistent approved reference versions and shared identities; accepted-frame continuity, seed policies and exact pose timing; capability-gated identity/style/pose/img2img/inpainting graphs; project quality presets/estimator; deterministic pixel inspection and correction/version controls; reference-first production action and scoped generation; persisted image attempts, targeted retries, cancel/duplicate prevention and complete restart continuation. Existing approved artwork is preserved. Custom/new checkpoint installs remain manual; the existing checksum-verified installer remains explicitly opt-in. No automatic model downloads or paid requests were made; the parent later ran the single live local inference documented below.

Verification and parent follow-up (2026-12-03):

- Original implementation checks on Node v25.2.1: 31 targeted tests passed (15 new V2 tests plus 16 existing cases); typecheck and build passed. The initial nested-sandbox full/browser/native attempts were blocked by loopback `listen EPERM`; those failures did not establish product failures or successful acceptance. The implementation is recorded in existing commit `2dc4e46`.
- The final loopback-enabled full suite passed all **131 tests**, including legacy status compatibility for disconnected and absent built-in checkpoints. Typecheck and production build passed.
- The mocked Chrome suite passed with MP4 playback and seek, desktop/mobile layout, and saved V2 atmosphere, rendering style, manual seed and retry preferences. Saving the V2 preferences made zero provider requests.
- GitHub CI added at `.github/workflows/ci.yml`: Ubuntu 24.04, Node 24, `npm ci`, typecheck/build, matching Playwright Chromium and Linux browser dependencies, FFmpeg/FFprobe, Python/Flite/eSpeak. Unit and mocked browser suites run inside a loopback-only network namespace, preventing provider calls/model downloads while allowing local HTTP/WebSocket fixtures. No dependency changes or credentials required. **CI has not run yet.**
- Live B01 Mara (`../mara-live.log`): **ComfyUI 0.43.0, Apple M1 16 GiB, MPS, SDXL Base** (`sd_xl_base_1.0.safetensors`), **576×1024**, **20 DPM++ 2M/Karras steps**, **CFG 5**, **seed 170031**; **1 PNG**, 1,239,021 bytes, **240 s**. Minimum sampled **system free RAM** was **1,543,716,864 bytes**; this is not process peak memory or MPS allocation. Parent inspected a single realistic portrait: requested clothing approximate, requested full-body framing cropped. This is partial B01 evidence, not reference approval or a quality pass.
- Native parent benchmark (`../native-benchmark-final.log`): actual **3-second, 720×1280, 24 fps, 72-frame** native HyperFrames diagnostic MP4, **9.21 s** render wall time; 12 frame samples, no near-black samples or reported technical concerns. Output: `../native-benchmark-final/native-1796261111089/result.mp4`. **Fixture artwork, no audio/captions, no full film.** No FFmpeg substitution for native rendering. Separate deterministic 30-second contract: 34 image requirements / 38 uses, 10.53% reuse, compilation 4.295 ms, benchmark-process peak RSS 130,269,184 bytes (fixture preparation included; ComfyUI/MPS excluded). Earlier sandbox measurements remain in `benchmarks/image-generation-v2/RESULTS.json` as historical evidence.
- **B02–B10 remain live unverified.** Remaining gates: approved references, corrected B01 framing/clothing, identity/style/pose/continuity quality, representative reaction/walking frames, two-speaker dialogue and complete 30-second film. OpenPose checkpoint is absent; no download. Separate style-reference conditioning still requires the installed IPAdapterAdvanced `style transfer` capability; interpolation remains unavailable pending an evaluated backend. Pixel inspection is technical, not semantic approval. Broader M1 preset calibration and process/MPS memory measurements remain open.
- Actual follow-up parent usage: **1 local image inference**, **0 text-provider requests**, **0 paid requests**, **0 model downloads**. Native diagnostic and deterministic compilation made no provider/image-inference requests. No overlapping image generation and video rendering is authorized. [Benchmark evidence and limits](benchmarks/image-generation-v2/README.md).
- Finalization checks in this restricted sandbox: existing 15 V2 tests passed (3.702 s), then the newly added status regression passed separately (1/1, 0.149 s). Node 25 TypeScript check, JavaScript syntax checks and `git diff --check` passed. The installed Playwright CLI confirms `install --with-deps chromium` support. Full suite/browser/native jobs and a new build were not rerun here, as requested; CI Linux execution remains unverified.

Follow-up modified files: `app/server/imagegen/engine.mjs`, `tests/imagegen.test.mjs`, `tests/image-generation-v2.test.mjs`, `tests/browser.mjs`, `.github/workflows/ci.yml`, `ROADMAP.md`, `ROADMAP-IMAGE-GENERATION-V2.md`, `benchmarks/image-generation-v2/README.md`, `PROGRESS.md`. Existing implementation preserved; Wander Studio and project/media files untouched. No agents spawned, commits, pushes or merges performed in this follow-up. Parent handles final loopback-enabled verification, commit/push and PR. Stop at this review boundary.

### Narrow-header CI correction — 2026-12-03

Linux CI passed 131/131 tests, build and typecheck, then reported document width 323px at a 320px viewport (`tests/browser.mjs:77`). The gallery already uses shrinkable columns; the mobile header brand retained an intrinsic text minimum beside its controls. Applied a scoped structural correction in `app/client/studio.css`: let the brand and its text wrapper shrink, ellipsize the brand only when space runs out, and keep header actions at their natural width. Existing no-overflow and Local/Jobs alignment assertions are unchanged; no global overflow clipping. Exact Linux origin and acceptance remain pending parent CI. `git diff --check` passed. Local Chrome validation was blocked at browser launch (SIGABRT / sandbox EPERM); no suite/build rerun, provider calls, agents or commits.

### Narrow Motion Editor CI correction — 2026-12-03

`../ci-failed-second.log` confirms the header checks and all 131 unit tests passed; Linux then failed the 390px no-overflow assertion with Motion Editor open (previously `tests/browser.mjs:265`). Inspected the React structure and scoped the CSS correction to Visuals tabs and Motion Editor: shrinkable single-column grid tracks, a shrinkable canvas wrapper and timeline input, bounded form controls, and wrapping subject chips. No global overflow clipping. Existing width assertions retain their conditions and now report viewport/document widths plus overflowing element classes, actual bounds, client/scroll widths and parent classes for immediate CI triage.

The updated Chrome suite passed on macOS, including the 320px header and 390px Motion Editor checks. JavaScript syntax and diff validation passed. Linux CI reran the suite on the updated branch.

## Image Generation V2 stabilization

See [the stabilization roadmap](ROADMAP-STABILITY-V2.md) for scope and verification evidence. Work starts from the merged PR #23 tree at `faab2ca`, on `fix/image-generation-v2-stability`. Live M1/ComfyUI benchmarks are not yet verified.

The first two passes stabilize model installs, pre-approval timing, sequential frame conditioning, required reference dispatch, artwork candidate history, voice selection, preview buffering, navigation gates, and retry routing for saved sequence preparation/audio/landmark operations. Additive tables store typed job requests and scene import job markers. The main branch is unchanged. The full control audit, sequence timeline editing, identity revision, comprehensive script/audio synchronization and live Mara/Lola acceptance remain open.

- Stabilization: identity reference revisions flag changed appearances and selectively invalidate affected frame requirements. Prior reference versions and unrelated artwork remain intact.

- Stabilization: added script-linked audio invalidation and recording history, plus editable sequence composition. Verified the edited 59-second fixture through the actual HyperFrames export path. Live ComfyUI acceptance remains outstanding.

- Stabilization: added sequence readiness checks, effective quality and prompt settings, pose undo/redo and safe cuts, linked shot speech, and optional transcripts for imported captions. PR #24 incorporates the current Tailscale and OpenRouter fixes from main; live cinematic acceptance remains open.

- Stabilization UI audit: scoped identity preparation and version-bound shot review passed the new focused API and desktop/mobile browser exercises. The broad button audit and live Mara/Lola video are not signed off.

- Stabilization Phases 1–4: surfaced independently authored speech mismatches without changing old cues, required fresh prompt inspection for targeted correction, respected compatible saved checkpoint defaults with clear automatic fallback diagnostics, and rejected stale historical or wrong-role identity references while preserving their artwork. Shared identities display their owner's reference. See the stabilization roadmap for the separate implementation and live acceptance gates.

- Sequence Production now owns its scene/shot/sequence selection instead of showing the unrelated legacy scene strip. Use the scoped Generate button, approve any required references in the automatically opened review panel, then run Generate again without losing selection. The image budget is checked before starting reference work; existing artwork stays intact. Browser regressions exercise scoped jobs, reference review, and budget guidance without live ComfyUI inference.

### Sequence Production and local stabilization

- Added a shared Scene Assets gallery to Visuals and Animation. Scene, shot, sequence, source model and approval filters apply to saved artwork. Existing approvals are preserved until a different prepared version is approved.
- Added scoped missing-reference generation and separate artwork/reference counts. Local generation requires confirmation with estimated time and zero LLM-token cost. Generated frames and saved versions now have a touch-friendly gallery, full-size previews and optional advanced controls.
- Recovered artwork requirements from older sequence plans without modifying the saved creative plan. Added optional macOS Vision cutout refinement, explicitly selected macOS voices, and isolated unreadable export jobs from healthy queue entries.
- Improved local image model selection and phone layouts. Live artistic consistency and the full cinematic acceptance run remain open; see the stabilization roadmap.
- Made the Jobs and Notifications dropdowns more compact, with diagnostics available on demand and job actions still visible.

- Aligned Sequence Production with the project header on desktop, tablet and mobile. Artwork approval, preparation and cutout work now use the existing bottom workflow bar.
- Added non-destructive subject-aware cutout drafts (including a tighter pass on macOS) and a local manual eraser with Undo for remaining patches. Saving never changes approval. Artwork history loads previously unseen versions on the first request.


## Creative Studio V3 structured-action audit — 2026-12-03

- Audited `main` at `7d91074ff1e20f3aeca33b13454de26f19bb0d5d`; findings and architecture decisions are recorded in [ROADMAP-PROMPT-DRIVEN-PRODUCTION.md](ROADMAP-PROMPT-DRIVEN-PRODUCTION.md).
- Confirmed baseline: plan schema v2; Sequence v1 with shot-relative seconds, speed, loop/hold, general action text and ordered poses; optional V3 sequence planning; deterministic fingerprint-based asset estimates/reuse; versioned plan and downstream shot/composition approvals; existing jobs/progress; 8-second native proof and 60-second app-path fixture proof.
- Blocking compatibility gap: strict sequence schemas reject unknown properties, and sequence validation rebuilds a fixed field list. A supported/opaque action-extension preservation adapter must precede action persistence; unknown versions must round-trip without interpretation or loss.
- Action-level timing, IDs, asset requirements, prompt compilation, dependencies and approval invalidation are not implemented. Existing capability/readiness checks do not constitute a general environment-specific verification registry.
- The baseline branch `feature/production-v3-foundation` was fast-forwarded from its direct-ancestor commit to audited `main` before these doc changes. Integration branch `feature/prompt-driven-production` was 42 commits behind main at audit time and must be refreshed before later integration.
- No tests, provider calls, image generation, or production rendering were run in this documentation-only milestone. Existing benchmark claims above are repository-recorded evidence, not rerun in this audit.
- Milestone A audit documentation is complete. Structured-action implementation remains gated on review of the documented architecture and begins with extension preservation/round-trip compatibility.

## Creative Studio V3 structured-action implementation — 2026-12-03

- User authorized implementation through all Creative Studio milestones on `feature/comprehensive-creative-planning`; no main merge or downstream animation overhaul.
- Retained plan schema v2 and Sequence v1. Added optional version 1 structured actions, opaque preservation for unsupported extension versions, locally assigned action identities, validated interval/event/cycle timing and cycle boundary event evaluation.
- Connected structured actions to the V3 generation schema and movement decomposition prompt; added action-only refinement through the existing provider jobs and progress flow.
- Added optional action inspector/editor within Scene & Shot Planning and action-aware local asset requirements, solid isolated backgrounds, transparency/preparation metadata and deterministic reuse fingerprints.
- Added track-independent movement conflict analysis and action ID/cycle maintenance during sequence copy/cut.
- Verification: focused action tests 6/6 passed; final full suite passed 181 tests with 2 environment-dependent skips and no failures; TypeScript check, production build and diff validation passed. Browser suite could not start because Playwright Chromium is not installed in the environment. Full tests required localhost network permission for existing integration tests. npm dependencies installed from the checked-in lockfile into ignored `node_modules`; no tracked lockfile change intended.
- No live-provider or renderer call was made. Existing fixture/native benchmark evidence was not rerun; actual action artwork, transparency extraction and animation remain excluded and unverified.
- Review boundary: commit `7fd924b` pushed to `feature/comprehensive-creative-planning`; PR [#31](https://github.com/jeromeongcz/Wanderer/pull/31) is open against `main`. It has not been merged. Browser interaction remains unverified because Chromium is absent. Fine-grained downstream approval invalidation and actual animation capability verification remain governed by existing version/fingerprint paths and downstream production gates; no parallel approval or capability registry was added.

## Action-Driven Visual Production Enhancement — 2026-12-03

- Continued from requested base `feature/comprehensive-creative-planning` at `f8d91f5e56f5699c3043a5d957fad400f276fd49`. Implemented all five visual-production phases on the existing V3 pipeline, stopping at the Visual Production review gate.
- Phase 1: generation can scope project/scene/shot/subject/sequence/action/requirement/action-frame needs. Compatible effective production specifications deduplicate regardless of action names or frame indexes; lineage remains stable for version history. Unsupported articulated movement marked static is surfaced as unsupported.
- Phase 2: deterministic prompts include project, identity, style, scene, shot, sequence, action and asset state. Existing identity/style conditioning is reused; compatible accepted action frames are recorded as continuity/composition sources separately from identity references. No flattened shot-composition image artifact was added; shot composition is inspected in the existing preview.
- Phase 3: bounded multi-item preparation persists item results, supports targeted retries and restart recovery, preserves originals/approved versions, flags stale candidates and never auto-approves. Cutout editor now supports restore, redo, restore-all and original/edit comparison. Local fixture evidence does not establish live segmentation availability.
- Phase 4: extended Scene Assets / Artwork & Assets for action navigation/filtering, multi-select, batch correction/preparation, contact sheets, movement preview, original/prepared comparison and shot composition inspection. Per-item work uses the existing job system and bottom floating progress bar.
- Phase 5 evidence: `npm test` — 185 passed, 2 skipped, 0 failed. `npm run typecheck` passed. `npm run build` passed; Vite reports the existing large JavaScript chunk advisory (645.46 kB minified, 191.20 kB gzip).
- Forest Journey (8-second) native HyperFrames fixture rendered and fully decoded: 1280×720, 24 fps, 192 frames, 8.0 seconds; 14 planned image requirements, including 3 action-state requirements; action-state frames composed: 0; action-frame inference: 0; provider calls: 0. This verifies render plumbing with prepared fixture artwork, not action animation or new artwork quality.
- 60-second fixture app path passed with local test-only image protocol fixture: 6 scenes, 12 shots, 14 prepared image assets (11 legacy plus 3 action states), 1,440 frames, 17 captions, 180 references, no black samples/technical concerns, 0 provider requests. The action requirements were generated/prepared and explicitly approved in fixture flow; no animation composition occurred. Final rerun render took 120.3 seconds; this is not an M1 benchmark.
- Evidence classes: unit/integration automation and fixture/mocked pipeline results above; no live provider inference, no actual artwork generation, no M1 performance test, and no human artistic acceptance. Full suite required localhost network permission for existing integration tests.
- Browser evidence: `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed, including 13 sequence UI tests at desktop/mobile widths and Scene Assets/cutout controls. These are automated workflow checks, not human artistic review.
- Remaining gates: human Visual Production review; live local image service and model conditioning; actual artwork/transparency quality and movement preservation; M1 timing/memory. Do not proceed to Animation & Effects until review. No downstream action animation/composition claim is made.

## Animate Structured Actions in V3 — implementation — 2026-12-03

- Implemented the approved action-animation plan on the existing sequence and HyperFrames path. The review boundary is now the action-animation review gate; no main merge or unrelated animation-engine work was done.
- Reused `actionOccurrences` for authored timing, millisecond rounding, sequence speed, cycle phase and event boundaries. Action speed changes state cadence only inside an evaluated occurrence. Output-frame mapping never extends authored bounds; final-state display time is reserved inside each interval. Unpresentable states at 24/30 fps warn and block readiness.
- Added a persisted 24/30 fps project output rate. Rate changes recompile action timing, invalidate matching shot/composition approvals, and revalidate readiness. Shot and composition approval defaults now follow the stored output rate.
- Combined-pose requirements are built only for state combinations found in actual overlapping output frames and deduplicate by effective production specification. Their prompts carry active base movement and applicable attached-object direction. Composite states override only their spans and preserve attachment anchors; uncertain visual transitions cut. Crossfades require equal crop bounds/alpha and explicit alignment guidance.
- Preview playback, seeking and native HyperFrames export use the same `sequenceFramesAt`/`drawSequence` evaluator. Existing timeline, Jobs and progress flows remain in use. Forest Journey and 60-second fixtures now cover action scheduling and rate switching.
- Automated tests: `npm test` — 190 passed, 2 skipped, 0 failed. Typecheck and production build pass; current Vite bundle advisory reports 648.19 kB minified / 192.30 kB gzip.
- 8-second Forest Journey HyperFrames fixture passed: 1280×720, 24 fps, 192 decoded frames, 8.0s; 14 planned asset requirements, 3 action-state requirements, 3 scheduled action states, 0 inference/provider requests. Render: 27.3s. Offline prepared fixture art only.
- 60-second app fixture passed: 6 scenes, 12 shots, 14 prepared assets, 3 approved action-state requirements, 1,440 exported frames, 17 captions, 0 near-black samples, no technical quality concerns, 0 provider requests. It verified 24/30 fps revalidation and uses the local protocol fixture, not a live ComfyUI model. Render: 129.0s, not an M1 benchmark.
- Browser suite: `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed. The browser workflow checks and all 13 sequence control tests passed, including 1280px and 390px reviews and the 320px sequence header.
- Evidence classes remain separate: automated tests, browser automation and fixture/mocked inference passed; live inference, real generated artwork, human visual/artistic review and M1 performance were not performed. Stop at the action-animation review gate. Do not proceed to Animation & Effects.

## Product workspace integration — 2026-12-03

- Combined Creative Studio and Visuals & Animation into a single user-facing Creative Studio stage with internal Creative Plan and Visuals & Animation panes. The visual pane remains gated on creative plan approval.
- Kept persisted four-step project values and server gate contracts intact for compatibility; Compose and Refine and Export & Publish remain separate stages. Existing projects retain their current pane when opened.
- This workspace change does not waive or pass the Visual Production or action-animation review gates. No downstream production scope was added.
- Verification for workspace integration: `npm test` passed (190 passed, 2 skipped); `npm run typecheck`, `npm run build`, and `git diff --check` passed. `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed the full browser workflow and all 13 sequence control checks, including mobile layouts. The first sandboxed attempts could not bind localhost; reruns with the test's required localhost access passed. The build still reports the existing large JavaScript chunk advisory.

## Main integration — 2026-12-04

- At the user's explicit request, merged PR [#31](https://github.com/jeromeongcz/Wanderer/pull/31) into `main` as merge commit `199db77ab5dad4fdc11895a514cfd72c9586f17d`.
- This records code integration only. Visual Production and action-animation human review, live inference/artwork quality, artistic acceptance and M1 performance measurement remain open. The implementation stops at the action-animation review gate; Animation & Effects remains out of scope.

## Creative Studio workflow settings — 2026-12-04

- Moved Generation quality and the character, environment and frame consistency controls into the Workflow section. Moved the Image generation preferences disclosure to the bottom of Workflow; advanced generation settings and Quality inspection remain inside it.
- `npm run typecheck`, `npm run build`, browser workflow and 13 sequence-control checks passed. The build retains the existing large JavaScript chunk advisory.

## Direct entry to Creative Studio

- Create Video opens an unsaved draft in the Creative Plan workspace. Confirming generation creates the project with its brief and notes. Project title and story notes are editable in the two-column brief, which stacks on narrow screens. The Series shortcut presets the draft to Original series.
## Four independent workflow stages restored — December 4, 2026

## Action dependency scope repair — December 4, 2026

Subject resolution follow-up: production validation builds category-specific aliases from registered identity IDs, names and conventional ID prefixes. AI sequence/action subjects are resolved only for unique aliases; actions referring to registered characters or props also populate shot membership. Wrong-category and ambiguous subjects remain invalid. The latest `Core pulse` response (`lantern` versus `prop_lantern`, omitted shot prop membership) passes full AI validation and strict saved-plan revalidation in a read-only replay. Thirty-seven targeted tests and typecheck pass. No provider request or project write was made; changes remain local on `fix/creative-action-dependencies`.

Progression follow-up: AI interval progression timestamps recognizably expressed in shot time are converted to elapsed action time; other overflowing positive progression ranges are fitted proportionally into the valid timeline. Source responses and manual validation remain unchanged. The provider schema documents the time basis. Thirty-two targeted action, sequence and creative V2 tests pass. Replaying the latest saved response now gets past progression timing but fails on a separate object action referencing a character (`Lantern sway`); it has not been recovered or saved.

On `fix/creative-action-dependencies`, sequence actions now resolve references across sibling sequences within a shot using persistent IDs. Duplicate shot-wide keys are rejected. AI references to missing previous/next/concurrent actions become explicit review notes; missing requires/conflicts remain blocking errors and manual validation stays strict. The latest rejected three-scene response passes full AI validation and subsequent saved-plan validation without modifying the database or calling a provider. Thirty action, sequence and creative V2 regression tests passed; typecheck passed. The rejected response has not been saved into the project.

On `feature/ui-ux-enhancement`, removed the three-stage presentation mapping and Creative Studio workspace tabs. The main stepper now uses the shared four-stage definition directly, with saved stage indices and server gates unchanged. Visual production remains mounted exclusively at stage 1 (Step 2), with composition review at Step 3. Restored four columns on desktop and mobile and corrected Step 2 numbering. Focused browser navigation at 1440px and 390px plus workflow API tests passed (7 tests), covering unsaved Create Video, reload, stage gates, forward/back navigation and overflow. Typecheck and build passed. The broader legacy browser script stops at an unrelated project title/notes alignment assertion before workflow checks.

## Creative Plan validation repair — December 4, 2026

AI action timing now scales an entire action collection to its authored cycle or playback window when the model supplies shot-relative times. Relative phase timing is preserved; manual edits remain strict. Seventeen focused action, dialogue and timing tests pass. Replaying the latest rejected response passes cycle validation but still fails because object actions reference a character or environment. Those subject/category errors now identify the action and subject; the saved response has not been recovered.

On `fix/codex-plan-error-details`, AI plan validation now reconciles speaker names and character identity IDs, registers explicitly named dialogue speakers missing from the roster, and preserves their lines. Manual edits remain strict. Full-plan provider schemas now constrain explicit scene counts. Earlier changes constrain action channels, transparency and category details and improve Codex failure reporting. Targeted dialogue, timing, action and creative V2 tests: 24 passed. The latest rejected local response was inspected without changing its stored data; it also contains one scene against the current three-scene request. Live provider generation and recovery of that incomplete response remain unverified. Changes are local and uncommitted.

## Production Simplification V6 — Phase 2 initial slice — 2026-12-05

- Removed the production-format choice from the Creative Studio UI and advanced brief. Create Video forces the full-frame sequence format even when stale browser-local preferences contain a legacy value. The server continues to parse the historical marker for compatibility while the remaining retirement is in progress.
- Projects whose saved settings select the retired scene/layer mode now show an archive notice instead of entering its editor. Source is recoverable from the previously pushed `backup/legacy-production` branch. Shared rendering and sequence production paths are unchanged.
- Replaced the browser walkthrough that exercised the retired legacy editor with a full-frame-only workflow using synthetic V2 data: Create Video, AI planning fixture, shot review, approval, Visuals entry, and mobile layout. No live provider request or ComfyUI job was run.
- Verification: `npm run typecheck` passed; targeted creative/sequence/capability tests passed (30/30); `npm run build` passed; `npm test` passed (228 passed, 2 platform-dependent skips); `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed (full-frame browser flow plus 13 sequence controls). Playwright's default cached browser is absent, so the installed system Chromium is used.
- A local project database remains unavailable in this Cloud checkout (`WANDERER_DATA_DIR` unset and no `/workspace/Wanderer/workspace` directory). The authorized project-record cleanup has not run; global settings and credentials were not touched.
- **Phase 2 is incomplete.** Legacy-only server routes, asset-layer code, state, dependencies and database records have not been retired. No files or project data were deleted. Continue with dependency tracing and bounded removal; preserve shared artwork history, ComfyUI, timing, effects, audio, jobs, security and HyperFrames.

- Phase 2 follow-up: removed the legacy scene-picture preview/import, scene strip, legacy Visuals tabs, layer Motion Editor, scene-level approval, old scene timeline/composition, and orphaned legacy client components (scene Artwork editor, local scene-image generator, cutout gallery, and old timeline/motion/audio editors). The global Assets page retains the shared artwork library. Removed the obsolete scene preview/strip toggle from Sequence Production. New-project requests that include a brief now force the full-frame sequence plan server-side, even if the submitted config carries an old format marker. Unconfigured project records remain available to historical fixture paths; the normal Create Video flow submits a brief. Legacy server handlers, schemas, stored state, and project records remain under dependency review; archived projects still show the notice. Verification: targeted `creative-v2` tests passed (13/13); `npm test` passed (229 passed, 2 platform-dependent skips) before the final client-only deletions; `npm run typecheck`, `npm run build`, and `WANDERER_BROWSER=/usr/bin/chromium npm run test:browser` passed after the deletions (workflow plus 13/13 sequence controls). Build still reports the existing large JavaScript chunk advisory. No live provider, ComfyUI or render job was run.

## Codex structured-output schema compatibility — December 5, 2026

- A user-reported plan regeneration failed because the strict structured-output schema rejected the frame-sequence `poses` constraint. Removed the provider-side `uniqueItems` keyword, which is not accepted by all strict schema implementations. The prompt still requests distinct ordered poses, and `validateSequences` still rejects duplicate frame descriptions, so the production invariant remains enforced server-side.
- No plan regeneration, provider request, project write or artwork operation was run to verify this fix. Targeted tests verify the schema no longer emits `uniqueItems` and the server still enforces distinct frame states; see verification results in the commit report.

## AI motion-intent validation recovery — December 5, 2026

- A subsequent Codex plan was rejected as `Invalid motion intent fields`. The reported message did not identify which field failed, so the exact submitted value cannot be recovered from the user-visible error. Source inspection found that AI repair normalized sequence/action subjects and ordinary motion timing, but did not normalize motion-intent IDs, registered subject aliases, field lengths or timing after shot-duration repair.
- AI-only shot repair now resolves registered motion-intent subject aliases, includes known characters/props in shot membership, fits timestamps to the final shot duration, deduplicates or replaces invalid intent keys, bounds text and action references, and preserves the creative movement description. Manual edits remain strict; unknown subjects still fail. Validation errors now name the specific invalid field. The prompt explicitly requests registered identity IDs and in-shot subject membership.
- Targeted tests passed (13/13 across AI timing, production capability and creative approval); typecheck and `git diff --check` passed. No provider request, plan regeneration, project write or artwork operation was run; live provider behavior remains unverified.

## Repeating structured-action cycle recovery — December 5, 2026

- A later AI plan was rejected because a repeating sequence with structured actions omitted its required `actionCycle`. The AI-only repair now supplies the existing UI default cycle (one second, capped by sequence duration), zero phase and the validator's default `truncate` behavior when cycle metadata is missing or `null`. Valid authored cycle values are preserved and malformed fields are normalized within the supported bounds. Manual saves still require explicit cycle metadata.
- The planning prompt now calls out this contract. Regression coverage exercises missing and `null` cycle metadata, successful AI validation and unchanged strict manual validation. Targeted action, timing and sequence tests passed (35/35); typecheck passed. No provider request or project write was made, so live regeneration remains unverified.

## Full-frame designation and prompt routing repair — December 5, 2026

- Preserved the `fullFrame` flag when `repairShot()` reconstructs AI-generated sequences. Full-frame asset planning now passes an explicit full-frame prompt mode to `compileImagePrompt`; this avoids the background-layer template's automatic `environment only` / `no people` wording while retaining those constraints for actual background layers.
- Ordered character, object and environment identity details and shot continuity earlier in full-frame prompt context so they survive prompt compaction. Added regression tests for AI repair preservation, full-frame prompt contents, and unchanged legacy background-layer wording.
- Targeted AI timing, full-frame production and image asset tests passed (32/32); typecheck and diff checks passed. No ComfyUI generation or plan regeneration was run; no new live image request was made.

## feature/super-simple main integration checks — December 6, 2026

- The user explicitly requested a direct merge to `main`. The feature branch is based on `main` at `d048187`; the remote feature tip before integration is `155abb1`.
- AI repair now adds a complete still only when a generated shot has no visual sequences. Authored visual sequences are retained without an invented full-frame background. Updated the invalid-provider fixture to exercise an unknown environment, which remains a blocking error even though timing drift can be repaired. Prompt checks cover the current static and frame-sequence instructions.
- Focused tests passed (18/18). Full `npm test` passed (233 passed, 2 platform-dependent skips); `npm run typecheck` and `npm run build` passed. The build retains the existing large JavaScript chunk advisory. The Chromium browser workflow and all 13 sequence-control checks passed. No live provider, ComfyUI or render job was run.
- Phase 2 retirement remains incomplete as recorded above. Live visual consistency and artistic quality remain unverified; this integration does not mark the V6 roadmap complete.

## Object reference prompts keep the object's name — December 9, 2026

- Object reference prompts now start with the object's name. Before, a description replaced it, so "Blue Bicycle Bell" was prompted as "Nico's bell" and drew a large church-style bell. A name that says portrait or photograph also stops "face" being excluded. Character and location prompts are unchanged; saved identities, approvals and artwork are unaffected.
- Tests: 414 passed, 1 platform skip; the macOS narrator test failed in the full run and passed alone. Typecheck passed. No ComfyUI generation was run, so whether the new prompts draw better pictures is unverified.

## Artwork direction: appearance, state wording, prompt order, reference influence — December 9, 2026

- New scripts ask for each character's physical appearance, hair and clothing and save them as identity details. Written, approved or locked details are kept. Review shows a note for characters with none; it does not block approval.
- A scene plan that returns only a still-shot label ("Static composition", "No change") as a state description is refused. Existing plans are unaffected: their stills already carry a full description.
- The dispatched shot prompt now starts with what the picture shows; the wording is the same. Saved artwork is still matched on the compiled order, so nothing becomes outdated. A failed image job saved before this change must be started again rather than retried.
- New project setting "Reference influence on shots": Standard (unchanged) or Stronger.
- Tests: 419 passed, 1 platform skip; typecheck passed. No AI planning or ComfyUI generation was run, so whether any of this improves pictures is unverified. The new setting was not checked in a browser.

Scene Assets, References and Frame details cards share the review grid's layout: the picture fills the card and the actions line up along the bottom (CSS only; checked at desktop and phone width on a copy of a project).

Image queue: while an image job runs, further requests (single frame and reference Generate/Regenerate, and Regenerate Redo) wait their turn, up to 20, first in first out. A waiting job can be cancelled, is not generated if its direction, references or image settings changed, and does not start by itself after a restart. Bulk generate buttons stay locked while images run. Tested with a fake ComfyUI only; not yet run on the real one.

A picture already generating or waiting cannot be queued again: its buttons show Generating… or Waiting in queue, and the server refuses a repeat from any tab or device.

AI review and image generation are separate lanes: a running image job no longer disables Review, and a running review no longer disables Generate or Regenerate. Review Artworks header is split into Review, Results and Redo rows. Checked in a browser with a fake ComfyUI holding one image.

Artwork is one page with no sub-tabs: Scene Assets carries the artwork review toolbar and the shot readiness notes; the separate Review Artworks grid is gone. References stays its own tab and has its own review toolbar. The State text on scene asset cards is a toggle. The nine-item approval checklist is replaced by Accept picture / Reject picture inside the AI review; it saves the same record, so approval rules are unchanged. Prepare for approval is unchanged.

Accept picture / Reject picture is removed. Approve now also records that the picture's visual checks passed, so guided production keeps its acceptance gate; the record lives in the same table as before. Recorded generation evidence is renamed Generation Evidence.

Prepare for approval runs alongside image generation: it is local resizing, so it no longer takes the image lock. It still waits for a video render, another preparation, and other jobs in the same scene. Tested with a fake ComfyUI holding one image.

Shot planning no longer throws away a whole AI answer for a fixable slip. A repair step (`app/server/creative/auto-repair.mjs`) runs before the strict checks and fixes only lossless things: a registered character or prop that a state shows joins that shot's cast; a shot-length total that is off by a modest amount (up to 20% of the scene, at least 2 s) is rebalanced in proportion; out-of-order or screen-less state times are spread evenly. Descriptions, narration and dialogue are never touched, unknown identities and large misses stay errors, and every change is listed in the job's detail and notice ("Adjusted automatically: ..."). When real problems remain, all of them are reported together instead of one per run. The same compile step is used by "Review saved AI result · no new request", so saved answers benefit too. Tested with new unit tests and on a read-only copy of the saved failing answers from Half-Remembered: the "Her Smile" answer now compiles with one note; the older answer is still rejected for five unregistered IDs, reported together. Not yet run against the real app with Codex.

## Character Age required in narrative planning — December 9, 2026

- Staged narrative character fields now include `Age` as an explicit key (`appearanceFields` in `app/server/creative/staged.mjs`), and the narrative prompt asks for a concrete age range such as "early 30s" instead of folding age into Physical appearance.
- Existing drafts are not changed: characters whose Age is blank still block Review & Approval until Age is entered in Visual Identity and saved. No AI request or regeneration is needed for that.
- Regression: `tests/staged-creative.test.mjs` "narrative asks every character for an explicit Age…" (fails before the change, passes after; 29/29 in that file).

## Visual Identity shows missing character appearance on the card — December 9, 2026

- Character cards in Visual Identity now show a red "Needs Age, …" pill in the collapsed summary when Review & Approval would block on that character. Previously the only signal was the review blocker, and Age sat inside a collapsed card.
- Fields and saving are unchanged. Typecheck passes; no browser run on the Mac mini was done from this container.

## Blocking issues shown in their own tab — December 9, 2026

- Script Writing and Visual Identity now show their blocking issues at the top of the tab, each with a "How to resolve" line. Scene & Shot Planning's blocker panel moved above the scene outline, so it also appears when an unplanned scene is selected. Review & Approval still lists everything.
- New `app/client/creative-blockers.tsx` (`TabBlockers`). Resolution text is keyed by blocking code.
- Typecheck passes. Not yet checked in the running app.

## Age filled automatically during planning — December 9, 2026

- Narrative planning now copies the plan's appearance fields (Age, Hair, Clothing, Physical appearance) into an unapproved character identity. Before, the plan's values were discarded when the character already had an identity, so a blank Age stayed blank on replanning.
- If Age is still blank, an age phrase in Physical appearance ("late 30s", "in his 40s", "28 years old") fills it. Approved or locked identities are not changed.
- Existing drafts are updated only when the narrative is planned again, which sends an AI request. Use the planning action in Script Writing, or enter Age by hand.
- Regression tests in `tests/staged-creative.test.mjs` (30/30 in that file). The new test fails without the change.

## Batch confirmation of saved scene plans — December 9, 2026

- New action `confirm-scene-plans` (`POST /api/projects/:id/creative/confirm-scene-plans`, body `{version, confirm:true}`). It re-checks each saved scene plan that is no longer confirmed, locally and without AI. Passing scenes are confirmed in one save. Failing scenes are returned with their reason and left unchanged. Nothing is regenerated, and the plan is not approved.
- Shown on the Scene & Shot Planning tab, beside the generate actions, and in the Review & Approval plan bar, whenever a saved scene is pending.
- Approval still refuses until every scene is confirmed (`approve` requires a complete staging state).
- Logic in `confirmSavedScenePlans` (`app/server/creative/staged.mjs`). Tests in `tests/staged-creative.test.mjs` (31/31): one scene confirmed, one reported with its reason, plan not complete. Typecheck passes. The HTTP action is not covered by a test.

## Pending scene confirmation is highlighted — December 9, 2026

- When the selected scene's saved plan needs confirmation, its "Keep existing scene artwork requirements" block opens with a warning border and a "Needs attention" badge. Presentation only; no change to validation or confirmation.

## Scenes & Shots panel redesign and save-before-action — December 9, 2026

- Scene planning actions no longer wait for a manual Save Scene Draft. Each action saves pending brief and draft edits first (no AI), then runs on the saved version. Invalid draft JSON stops the action with a message.
- Panel regrouped: a status row (planned count, pending confirmation), "Check saved plans · no AI" actions, and "Generate with AI" actions. The primary button changes with state: confirm when scenes are pending, otherwise generate missing scenes.
- Typecheck passes; staged planning tests 31/31. Not yet checked in the running app.

## Stray punctuation in approved narration is repaired locally — December 9, 2026

- A shot-narration mismatch that differs only by punctuation the model inserted (for example "pills." before "and keeps…") is corrected during compile, without an AI request. The approved words must still match in order; any missing or changed word still rejects the scene with "must preserve the approved scene script verbatim". A note records the correction.
- Applies to saved responses through Reuse compatible saved response, so a rejected response of this kind can be reused after restart without another request.
- Regression test in `tests/staged-creative.test.mjs` (32/32 in that file). The live project on the Mac mini was not changed.

## Approved wording restored across shots, and stricter scene prompt — December 9, 2026

- Narration and dialogue that differ from the approved script only in capitalization, quote or dash style, spacing or punctuation are rebuilt from the approved text during compile, without AI. Any missing, added or changed word still refuses the scene with the existing verbatim message. Notes record each correction.
- The scene planning prompt now asks Codex to copy approved wording character for character and to split only at shot boundaries. The frozen legacy prompt that recognises saved receipts is unchanged, so existing saved responses stay reusable.
- Tests in `tests/staged-creative.test.mjs` (33/33 in that file): case, spacing, quotes, stray and missing punctuation, dialogue, and the unchanged rejection for changed wording. The live project on the Mac mini was not changed.

## Mistyped internal IDs corrected and approved speakers restored — December 9, 2026

- A shot's character, object, visible-subject, main-reference or subject-state ID that is one to three characters away from exactly one registered ID is corrected during compile. Ambiguous or unrelated IDs are unchanged and still refused.
- Dialogue speakers follow the approved script. When a line matches the approved wording, its speaker is set to the approved speaker, so a mistyped speaker ID no longer causes a "dialogue mismatch".
- Recovering a saved response with these errors uses Reuse compatible saved response. No AI request is needed.
- Test: "a mistyped internal ID is corrected…" in `tests/staged-creative.test.mjs` (34/34 in that file). It fails without the change. The live project was not changed.

## Shot warnings shown in Scene & Shot Planning with resolve options — December 9, 2026

- Warnings for scenes and shots (for example, animation readiness and missing motion) now appear in Scene & Shot Planning, above the scene outline, separate from blockers. They say they do not block approval.
- Resolve options: "Preview safe local fixes · No AI" for warnings that have a local fix, and "Review all shot repairs · AI" for the rest, which uses the existing bulk review and approval. Each warning also has its own repair button and a "Show shot" link.
- Typecheck passes. Not yet checked in the running app.

## Approve all for shot warnings — December 9, 2026

- The shot warnings panel in Scene & Shot Planning now has an **Approve all** button, next to the bulk review. The review popup refers to it, but it was missing when there were no blockers. It opens the same bulk approval flow as blockers and approves only usable proposals. Nothing is regenerated.
- Typecheck passes. Not yet checked in the running app.

## Shot warnings: approve button beside review, with count — December 9, 2026

- The shot warnings panel shows **Approve N usable repairs** next to **Review all shot repairs · AI**. N is the number of saved usable motion proposals plus reviewed background changes. It uses the same approval as the bulk review and approves nothing else. The button is hidden when nothing is usable.
- Replaces the earlier unlabelled Approve all. Typecheck passes. Not yet checked in the running app.

## Explicit retry for rejected shot repairs — December 9, 2026

- The shot warnings panel offers **Retry N rejected shots · AI** (up to 9, as one confirmed batch). It asks for confirmation with the shot list, sends one bounded AI request per shot, and never retries automatically. Disabled while usable proposals are waiting or the route is limited.
- Typecheck passes. Not yet checked in the running app.

## Approval appears when the AI motion repair finishes — December 9, 2026

- Saved motion proposals were loaded only on Review & Approval or when a repair view was open, so **Approve N usable repairs** appeared on Scene & Shot Planning only after opening the bulk review. The read-only saved-results load now also runs on Scene & Shot Planning, and re-runs when the repair job finishes. No AI request is sent.
- Typecheck passes. Not yet checked in the running app.

## Show completed artwork during generation — December 9, 2026

- Scene Assets refreshes when Wanderer saves a new image, even if the batch is still running. Results show as drafts under the existing filters; sampling steps do not refetch the gallery.
- Typecheck, production build, and a 390px Chrome test with simulated ComfyUI passed. The test loaded the first thumbnail while the second image was held, then verified both drafts without a refresh. No live generation or deployment was performed.

## Scene Production Redesign V2 — documentation/design phase (2026-12-10)

- User approved the V2 workflow, illustrative layouts and implementation direction. Updated draft PR #49 with the [specification](docs/SCENE-PRODUCTION-REDESIGN.md), [interactive layout reference](docs/design/scene-production-v2/index.html) and authoritative target amendments.
- Initial source inspection identified existing scene navigator, creative editor, SequenceProduction, artwork/reference components, composition, confirmation and progress helpers for reuse. Complete route/handler inventory, persistence audit and runtime acceptance remain pending.
- No application code, database, local Mac, live generation, rendering, deployment or main merge performed. No browser/build tests run; the HTML is an illustrative design reference only. Review stop before implementation per AGENTS.md.

## Shot Selection and opening approval — December 11, 2026

- Shot Selection shows the saved opening image, a full-resolution viewer, the shot’s planned states and approval progress. The gallery interleaves saved versions and missing placeholders in timestamp order. Sequence stats show the approved and required keyframe counts for the selection. Sequence and image controls are available under Advanced frame tools in the artwork workspace.
- The shot card owns the artwork action from opening generation through preparation, review, approval and remaining keyframes. The gallery batch action for generating all artwork was removed. Animated full-frame keyframes require opening approval in Fast and Guided modes. Guided also requires visual acceptance. Legacy layered generation keeps its existing behavior. Requests, dispatch and retries check the opening gate.
- The targeted browser and server suite passed with 122 passes and two speech tests skipped because local voices were unavailable. The 1280px and 390px fixtures covered a 7-second shot at 0s, 2.4s and 5s, including the 1-of-3 approval count, the two eligible missing images, progressive updates and version preservation. Typecheck, production build and diff checks passed. Image generation used a simulated service. Live image generation and video rendering were outside this verification.

## Scene review count and workspace filters — December 11, 2026

- The scene artwork review action labels its count as unreviewed artwork. The count covers generated scene images awaiting AI review across the scene's shots.
- Removed Sequence and Image Model filters from Motion & Animation, Audio & Effects, and Scene Preview & Approval. Artwork workspace filters remain available.
- Typecheck and production build passed. Five targeted browser checks passed, including each workspace's filter visibility. No AI review or image generation was run.

## Hybrid Media Production V1, Phase 1A feasibility — December 12, 2026

- Branch `feature/hybrid-media-production-v1` from `origin/main`. Phase 1A only: no application code changed, no live AI generation, no live project data touched, no merge into main.
- Native HyperFrames export of the existing whole-scene video branch was verified with four fixture exports (24 and 30 fps, constant and variable frame rate, non-aligned trim starts, video-to-image, image-to-video and video-to-video boundaries, a separate voice track). Every output frame was decoded and matched against its expected source frame: 0 mismatches. Source audio is muted; the voice track starts at 0.5000 s. Details are in `docs/HYBRID-MEDIA-V1-PHASE1A.md`.
- Not supported by the branch and recorded as gaps: playback speed, keeping source audio, per-interval coverage, coexistence with native motion and layers, and clip-level trim end.
- Timing: the displayed source frame is the last source frame with timestamp at or before the output time. A state at 1.10 s at 24 fps is labelled 1.0833 s (frame 26) but starts at frame 27. No rounding change made.
- Approach A (direct playback of the original file) chosen. Intra-frame derivatives matched frame for frame at twice the file size, so they are not used by default.
- Existing tests `sequence-production`, `export`, `export-12s`: 19 tests, 18 passed, 1 skipped, 0 failed.
- Not verified: WebM, HEVC, rotation, HDR, 60 fps, Dip to black, captions, browser preview equivalence, overlapping video elements, heavy-job concurrency, and the Mac mini M1 performance.
- Stop at the Phase 1A review gate. Phase 1B not started.

## Hybrid Media Production V1, Phase 1B shared media infrastructure — December 12, 2026

- Added `app/shared/media-validation.ts` (shared limits, codec allow-lists, refusal messages, warnings, target keys) and `app/server/media-candidates.mjs` (streamed ingest, content sniffing, ffprobe validation, SHA-256, provenance, candidate lifecycle, on-demand video thumbnails).
- Added the additive `media_candidates` table and the `/api/projects/:id/media-candidates` routes (list, upload, record, file, thumbnail, approve, discard). Approval is explicit, one approved version per target, and history is kept. Nothing is activated in production yet.
- Startup sweep keeps candidate files while their rows exist; project deletion removes them. The existing frame import route is unchanged and still PNG only.
- Verified: `tests/media-candidates.test.mjs` 10 of 10 pass, covering formats, refusals with reasons, no leftover files, approval and history, cross-project isolation, thumbnails, and restart persistence with byte-exact originals. Full unit suite: 891 pass, 2 skipped, 1 timeout under load in `choosing a macOS narrator…` that passes alone. Typecheck clean. `npm run build` passes.
- Not done: stale-target prevention (Phases 2–4), universal job progress (the job table requires a scene), heavy-job lock for probe and thumbnail frame grabs, cancel of an in-flight upload, restoring discarded versions, review UI, Mac mini testing. Details in `docs/HYBRID-MEDIA-V1-PHASE1B.md`.
- Stop at the Phase 1B review gate. Phase 2 not started.

## Hybrid Media Production V1, Phase 2 reference artwork — December 12, 2026

- Upload Image on every reference card (not on cards that share another card's identity). Uploads become candidates of the asset in the existing reference workflow: review, approval, version history, restoration and conditioning are unchanged. Nothing is approved automatically. PNG, JPEG and WebP up to 16 MB; the limit matches what reference conditioning can read.
- Copy Prompt on every reference card: `GET /api/asset-list/:id/external-prompt`, deterministic, no AI, no ComfyUI, no word budget. The clipboard fallback shows a selectable text box; success is shown only after a real copy.
- Native prompts unchanged: one shared plan function for native and external prompts; a 324-case snapshot taken before the refactor shows 0 differences. The native compiler record keeps its exact shape.
- Verified: `tests/reference-upload.test.mjs` 7/7, `tests/reference-prompt-profiles.test.mjs` 5/5, `tests/browser-reference-upload.mjs` 2/2 (1280 px and 390 px, built client, no ComfyUI). Full unit suite 906 tests, 904 pass, 0 fail, 2 skipped. Typecheck clean. `npm run build` passes.
- Not done: the new-candidate indicator, upload progress in the job queue, a separate "uploaded from file" source line, heavy-job lock for the probe and inspection decode, upload cancel, restoring discarded versions, Mac mini testing. Details in `docs/HYBRID-MEDIA-V1-PHASE2.md`.
- Stop at the Phase 2 review gate. Phase 3 not started.

## Hybrid Media Production V1, Phase 3A opening frame — December 12, 2026

- Opening frame accepts PNG, JPEG and WebP through the existing frame import route. JPEG and WebP become a PNG of the same size (no crop, scale or rotation); the original is kept as its own asset and recorded with the conversion. Nothing is approved automatically.
- Copy Prompt on the opening frame copies the authored prompt and negative prompt unchanged (`GET /api/projects/:id/sequences/prompt/:key`), with no word budget and no AI request. It is not the Phase 5 compiled external prompt.
- Verified: `tests/opening-upload-copy.test.mjs` 3/3, `tests/browser-opening-frame.mjs` 1/1. Full unit suite 909 tests, 907 pass, 0 fail, 2 skipped. Typecheck clean. `npm run build` passes.
- Not verified: approval of an uploaded opening picture end to end, visual fidelity of the conversion, Mac mini timing.
- Not started: Phase 3B (full-shot and opening-interval video candidates), Phase 3C (full-shot video activation in export), video prompts, Phase 5 compiled opening prompt, heavy-job lock for the conversion, upload progress in the job queue. Details in `docs/HYBRID-MEDIA-V1-PHASE3.md`.
- Stop at the Phase 3A review gate.

## Hybrid Media Production V1, Phase 3B opening video candidates — December 12, 2026

- Opening video upload (MP4, WebM) with a coverage choice resolved from the approved plan: Entire shot (shot length) or Opening interval (up to the schedule's next state boundary; refused when the schedule cannot define it). Candidates are kept in the media candidate table with coverage and fit.
- A clip fits when its length is within one frame at 24 fps. Short and long clips are recorded; long clips cannot be approved until trimming exists (Phase 6).
- Approval writes a receipt with `activated: false`, one approved video per opening frame. A clip is marked outdated when the plan's coverage changes, and then it cannot be approved. Nothing is activated in production.
- Verified: `tests/opening-video-coverage.test.mjs` 6/6; `tests/browser-opening-frame.mjs` 1/1 with the video control. Full unit suite 915 tests, 914 pass, 0 fail, 1 skipped. Typecheck clean. `npm run build` passes.
- Not verified: export or playback of an approved clip, Mac mini timing. Not started: Phase 3C (activation in export, after Phase 8), trimming (Phase 6), video prompts (Phase 5). Details in `docs/HYBRID-MEDIA-V1-PHASE3B.md`.
- Stop at the Phase 3B review gate.

## Hybrid Media Production V1, Phase 3C activation (server side) — December 12, 2026

- An approved entire-shot opening video can be activated for its shot through the API (`/api/projects/:id/shots/:shotId/source-video`). Activation refuses unapproved, short, long, other-shot and outdated clips. Removal returns the shot to its native picture.
- Export shows an activated shot as its clip; its dialogue, sound effects and captions are kept. Shot and composition approvals change when a clip is activated or removed, so they must be approved again.
- Native export fix: a clip is drawn by its file type, so a sequence shot with a clip renders instead of failing.
- Verified: `tests/shot-video-export.test.mjs` 1/1 (native render, 72 of 72 frames match, dialogue at 0.5 s); `tests/shot-video-activation.test.mjs` 3/3. Full unit suite 919 tests, 917 pass, 0 fail, 2 skipped. Typecheck clean. `npm run build` passes.
- Not done: activation control in the UI (waits for Phase 8 preview), preview of the clip, readiness counts for covered keyframes, captions drawn over the clip, end-to-end approval staleness, full-project export with a clip, Phase 6 trimming. Details in `docs/HYBRID-MEDIA-V1-PHASE3C.md`.
- Stop at the 3C review gate.

## Hybrid Media Production V1, Phase 4 individual keyframes — December 12, 2026

- Keyframe rows offer Upload image (PNG, JPEG, WebP; original kept for JPEG and WebP), Copy prompt (authored prompt, unchanged) and Upload video. A keyframe clip covers that keyframe's own interval, resolved from the schedule (its time to the next keyframe, or the sequence end). Fit, approval, receipt and outdated rules follow Phase 3B. Keyframe clips cannot be activated.
- Verified: `tests/keyframe-media.test.mjs` 3/3; earlier opening and activation tests still pass (12/12); `tests/browser-opening-frame.mjs` 1/1 with keyframe controls. Full unit suite 922 tests, 920 pass, 0 fail, 2 skipped. Typecheck clean. `npm run build` passes.
- Not done: combining keyframe clips with native animation in the same shot, switching a keyframe between image and video, keyframe readiness counts, overlapping-movement checks, preview. These need Phase 8. Details in `docs/HYBRID-MEDIA-V1-PHASE4.md`.
- Stop at the Phase 4 review gate.

## Phase 3C follow-up: captions over clip shots and covered keyframe counts — December 12, 2026

- Captions are drawn over an activated shot's clip while the cue is on; verified by native render pixel check (2/2 in `tests/shot-video-export.test.mjs`).
- Keyframes of a shot with an active clip no longer count as missing pictures; verified in `tests/shot-video-activation.test.mjs`.
- Full unit suite 923 tests, 921 pass, 0 fail, 2 skipped. Typecheck and build pass. Browser export parity suite not rerun for the caption refactor (sequence captions share the same routine).
- Phase 8 not started; awaiting approval. Details in `docs/HYBRID-MEDIA-V1-PHASE3C.md`.

## Hybrid Media Production V1, Phase 8 preview parity and activation control (partly) — December 12, 2026

- One rule for a shot's picture (`app/shared/shot-source.ts`): an active approved clip at the shot's own time, otherwise the native picture. Preview and export both use it.
- The preview draws an activated shot's clip and carries its file address. A clip shot does not need native artwork to preview; removing the clip requires native artwork again.
- The opening panel has Use for this shot and Stop using this clip for approved entire-shot clips.
- Verified: `tests/shot-preview-clip.test.mjs` 2/2; `tests/browser-shot-source.mjs` 1/1 (use and stop from the panel, no page errors); earlier export and activation tests still pass. Full unit suite 925 tests, 923 pass, 0 fail, 2 skipped. Typecheck clean. `npm run build` passes.
- Not verified: browser playback of the preview's clip, mixed-shot boundaries, scrubbing accuracy, preview-to-export pixel comparison. Not done: keyframe clips in the shot, continuity guidance, overlap checks, Phase 6 trimming. Details in `docs/HYBRID-MEDIA-V1-PHASE8.md`.
- Stop at the Phase 8 review gate.

## Phase 8 gap closed: browser playback of an activated clip — December 12, 2026

- `tests/browser-preview-clip.mjs` 1/1: the scene preview of an activated shot plays in the browser; eight canvas reads match the clip frame for their displayed time within one frame. No page errors.
- Full unit suite 925 tests, 923 pass, 0 fail, 2 skipped. Typecheck clean.
- Not verified: clip-to-native and clip-to-clip boundaries in one preview, scrubbing accuracy, a preview-to-export pixel comparison in one run. Details in `docs/HYBRID-MEDIA-V1-PHASE8.md`.

## Hybrid Media Production V1 — Phase 5 (external prompts)

- Full-frame pictures (opening frames and keyframes) copy their complete external prompt: same identity, style and composition as generation, no word budget, no omissions (`profile: 'external'`). Native generation is unchanged.
- Copy video prompt for an opening interval, the entire shot, or a keyframe interval: starts from the external picture prompt, states the motion to the next picture, keeps what the plan says to keep, and states the length from the same interval rules as the upload check (`GET /api/projects/:id/sequences/video-prompt/:key?coverage=`).
- Verified: typecheck, build, `tests/external-prompts.test.mjs` (6), updated `keyframe-media` and `opening-upload-copy`, browser `opening-frame` and `shot-source`; full unit suite had no other failures.
- Not verified: the video prompt button in the browser; the copied text in an external tool. The video prompt wording is my design (no spec in the repo) and needs review. Details in `docs/HYBRID-MEDIA-V1-PHASE5.md`.

## Hybrid Media Production V1 — Phase 6 (clip trimming, part)

- A clip longer than its interval is approved from a chosen start that leaves the required length (`POST .../media-candidates/:id/approve` with `startSeconds`). The start is recorded in the receipt, stored with the activated shot clip, and used by export (`mediaStart`) and preview.
- Verified: `tests/clip-trim.test.mjs` (3, including a native trimmed export at 72/72 frames), media-candidate, coverage and activation tests, browser shot-source, preview-clip and opening-frame tests. The full unit suite had one failure (approve without a body), fixed and rerun for the affected files only.
- Not done: playback speed and keeping source audio (Phase 6). Details in `docs/HYBRID-MEDIA-V1-PHASE6.md`.

## Hybrid Media Production V1 — Phase 7 (UI/UX, part)

- Picture rows show their source next to the lifecycle status; the opening panel shows the shot's active source. Full-shot video state, covered keyframes and the switch action are shown. Opening and keyframe rows have Upload Image, Upload Video and a Copy menu (image and video prompts, scope choice, View Prompt & Attachments dialog).
- Verified: `tests/media-source.test.mjs` (3), browser opening-frame, shot-source, preview-clip and reference-upload tests, typecheck, build.
- Not done: shot-level Hybrid and Uploaded Video labels, keyframe video thumbnails, dialog reference thumbnails, covered keyframes in summary counts (Phase 9), tablet and mobile checks. Details in `docs/HYBRID-MEDIA-V1-PHASE7.md`.

## Hybrid Media Production V1 — Phases 8 and 9 (status)

- Phase 9 partly: Generate Missing skips keyframes covered by an active approved video; the gallery shows covered keyframes separately. Verified: `tests/generation-covered.test.mjs` (1), full unit suite (941 pass, 0 fail, 2 skipped), browser shot-source, opening-frame and preview tests.
- Phase 8 gate not met: interval (keyframe) video activation, hybrid playback, timeline validation, continuity guidance and simultaneous-movement handling are not built. Details in `docs/HYBRID-MEDIA-V1-PHASE8-9.md`.

## Hybrid Media Production V1 — Phase 8, step 1 (animation window)

- A native scene can play a window of its shot's animation (`animationOffset`, `animationSeconds`). Verified by `tests/window-animation.test.mjs` (window frames match the full shot's frames) and the full unit suite (942 pass, 0 fail, 2 skipped). Audio, captions and preview follow in later steps. Details in `docs/HYBRID-MEDIA-V1-PHASE8.md`.

## Hybrid Media Production V1 — Phase 8, step 2 (window audio and captions)

- A windowed scene keeps the sequence audio inside its window, at window time, and shows its subtitles inside the window. Verified by `tests/window-audio.test.mjs` (3) and the full unit suite (944 pass, 0 fail, 2 skipped). Scene sound of raster shots, SRT checks and preview follow later.

## Hybrid Media Production V1 — Phase 8, step 3 (scene sound and captions of a window)

- A raster window plays its voice, bed and effects inside the window at window time, and its voice captions (SRT included) inside the window. Non-window output unchanged (864 combinations checked). Verified: `tests/window-scene-sound.test.mjs` (2) and the full unit suite (946 pass, 0 fail, 2 skipped). Preview follows in step 4.

## Hybrid Media Production V1 — Phase 8, interval clips

- An approved keyframe or opening-interval clip owns its interval of a shot (activation, removal, export windows, preview). Verified by `tests/shot-intervals.test.mjs` (3, including a mixed-shot native render frame by frame), `tests/browser-interval-preview.mjs` (1) and the full unit suite. Continuity guidance (8.5) and simultaneous-movement handling (8.4) are not built. Details in `docs/HYBRID-MEDIA-V1-PHASE8.md`.

## Hybrid Media Production V1 — Phase 8, continuity and simultaneous movement

- Media boundaries of a shot are named by what sits on each side, with plan-based change notes and the first and last frame of each interval clip. The panel states that the native camera is off during a clip. Verified: `tests/continuity.test.mjs` (2), `tests/continuity-notes.test.mjs` (1), full unit suite (956 pass, 0 fail, 2 skipped). Native-side boundary previews are not built. Details in `docs/HYBRID-MEDIA-V1-PHASE8.md`.

## Hybrid Media Production V1 — Phase 9 (covered keyframes with interval clips)

- A keyframe is covered when the approved clips on both sides of it play. The server marks covered pictures and Generate Missing, the counts, and the gallery use that one rule. Verified: `tests/interval-coverage.test.mjs` (1), `tests/keyframe-coverage-counts.test.mjs` (1), full unit suite (960 pass, 0 fail, 2 skipped), browser gallery, shot-source, opening-frame and preview tests. Inactive historical artwork and contextual dependency invalidation are not built. Details in `docs/HYBRID-MEDIA-V1-PHASE8-9.md`.

## Hybrid Media Production V1 — Phase 9 (completion)

- Artwork counts are separate categories that add up to every picture; a clip is checked against the plan when the shot compiles, and a stale clip is not used in preview or export. Fixed a real bug: the approval cache key ignored the interval table. Verified: `tests/artwork-counts.test.mjs` (1), full unit suite (959 pass, 0 fail, 2 skipped), browser preview, shot-source and opening-frame tests. The stale-clip path is implemented but not tested. Details in `docs/HYBRID-MEDIA-V1-PHASE8-9.md`.

## Hybrid Media Production V1 — Phase 6 and 7 (remaining work)

- Phase 6: timed copies at 0.5×, 1× or 2× with a trimmed range, muted audio, recorded provenance; they fit an interval like any upload. Verified: `tests/media-retime.test.mjs` (1). Phase 7: shot source label, keyframe clip thumbnail, phone layout (browser checked). Verified: `tests/browser-phase6-7.mjs` (1). Not built: source audio routing, dialog reference thumbnails, tablet check. Details in `docs/HYBRID-MEDIA-V1-PHASE6-7.md`.

## Hybrid Media Production V1 — Phase 6 and 7 completion

- Phase 6.4: a clip's own audio can be kept (not muted) on upload and on a timed copy, mixed into export at a conservative gain with a duplicate-dialogue warning; preview keeps it muted (documented architectural limit of seek-based scrubbing). Phase 7: Hybrid shot label, keyframe clip thumbnail, reference thumbnails in the prompt dialog, tablet check — all verified in the browser or by test. Not built: the modal upload-dialog redesign (6.1/6.2), recommended as a separate follow-up given its design-review scope. Details in `docs/HYBRID-MEDIA-V1-PHASE6-7-COMPLETE.md`.

## Hybrid Media Production V1 — Phase 6 and 7 (dialogs built)

- The shared image and video upload dialogs (6.1/6.2) replace the old inline immediate-upload inputs everywhere: opening/keyframe pictures, keyframe/opening videos, and reference cards. Trim and speed are set before upload (6.3), with Upload disabled until the clip fits. Source audio can be kept (6.4), export-only (preview keeps it muted; seek-based scrubbing can't play continuous audio). Fixed the CSP to allow local blob: previews. Verified: full browser battery (9), full unit suite (964 pass, 0 fail, 2 skipped). Details in `docs/HYBRID-MEDIA-V1-PHASE6-7-COMPLETE.md`.
- Mobile follow-up: image and video dialogs now render in a body portal, so reference-card button styles cannot stretch the close control and collapse the title on a phone. Typecheck and production build pass; browser coverage was not rerun for this follow-up.

## Hybrid Media Production V1 — Phase 8/9 verification follow-up

- Added regression coverage for refusing a second approved clip that overlaps an active interval, and for preserving shot-relative SRT timing through interval windowing.
- Focused Phase 8/9 suite: 14 passed, 0 failed, 2 skipped (native HyperFrames checks require Chrome, unavailable in this environment). The stale-clip refusal after plan timing changes remains implemented but untested; native-side boundary thumbnails are not implemented. See `docs/HYBRID-MEDIA-V1-PHASE8-9.md`.

## Hybrid Media Production V1 — Phase 10 verification

- Motion & Animation previews approved interval video through the shared player; the player waits for the decoded frame at the requested media time before drawing full-shot and interval clips. Browser checks cover three interval seek positions and full-shot playback time matching. A local two-shot fixture goes through shot/composition approval and full native HyperFrames export with an approved interval clip plus native artwork; output duration/frame count, sampled clip frames and return to native art at the boundary are verified.
- Verified: actual 10-second fixture export (1), Motion & Animation interval seeking (1), full-shot browser playback (1), typecheck and production build. Not verified: project-level kept-audio/dialogue mixing, all source combinations together, and M1 performance. PR #143's initial CI run had the six documented baseline failures plus the interval-preview check timing out after two seconds; its wait was increased to ten seconds and passed locally. CI for the current head is queued. Details in `docs/HYBRID-MEDIA-V1-PHASE10.md`.

## External Prompt Compiler V2 — Phases 7–10

- Phase 7 adds a deterministic video prompt compiler over the existing approved opening/keyframe/full-shot coverage resolvers. It includes authored movement, start/end states, camera/environment directions, continuity and available approved frame/reference attachments. An intentional still is emitted only when the approved shot has an explicit still decision; missing movement is a review warning. Dialogue does not promise lip sync.
- Phase 8 adds Universal, ChatGPT Images, Gemini, Midjourney, FLUX, Stable Diffusion, Universal Video, Sora, Veo, Kling and Runway formatting profiles. Formatting is local and deterministic; no provider parameters or API calls were added.
- Phase 9 adds editable prompt previews, generator selection remembered in local storage, restore-to-compiled, quick copy, reference thumbnails/downloads, warnings, and existing appearance-state selection for reference prompts. Clipboard failure leaves selectable prompt text. Mobile/browser interaction was not verified.
- Phase 10 adds deterministic conflict/completeness checks. Findings do not rewrite prompts; only invalid resolved duration is blocking.
- Verified: `npm run typecheck`; focused external prompt/video/profile/validation/reference suites (18 passed, 0 failed); `npm run build`. The initial local full run exposed three full-frame cases sending incomplete optional prompt sections; normalization was fixed and all three pass in focused reruns. Both CI runs after that fix passed typecheck/build and unit tests (996 passed, 0 failed, 1 skipped), then reported the same seven documented base-branch browser failures (two preview/export parity checks, interval preview, and four Script Writing/Speech & Timing checks). No other failures appeared. The first local run's other six failures were local HyperFrames/media and free-disk limitations. Details: `docs/EXTERNAL-PROMPT-V2-PHASE7-10.md` and `docs/EXTERNAL-PROMPT-V2-VERIFICATION.md`.
- Not verified: browser/mobile interactions and populated attachment downloads in the new workspace; generator-specific provider syntax/capabilities; external visual quality. No external generation, paid API, ComfyUI call or model download was used.

## External Prompt V2.1 — Phase 0 baseline audit (December 13, 2026)

- Read-only audit based on approved `main` at `e5aaf31121496c2da708eb012121c142d70e6962` (`feature/external-prompt-v2-1-p0`). No application code changed.
- Verified: focused native/reference/external tests passed 19/19, including the full captured SDXL/Animagine native snapshot comparison. Browser computed-style baseline found the external dialog, header, content and footer backgrounds transparent because they reference undefined `--panel`/`--text` variables; editor background is opaque. Screenshot: `docs/EXTERNAL-PROMPT-V2.1-baseline-popup.png`.
- Findings: reference and sequence quick-copy bypass the shared workspace; duplicate inspect actions remain; sequence success closes the workspace; inline generator formatting can append a second Avoid section; sequence fallback profile reload drops attachments; profile state may change before reload succeeds; edited prompt validation, batch-download reliability and exact reference-asset version metadata need verification. Native generation inspection/correction is separate and must remain.
- Not found: the 12 supplied reference samples and “Guest House Interior” external prompt/plan fixture. The audit documents this as an unresolved mandatory fixture requirement; no substitute or creative detail was invented.
- Not verified in Phase 0: light/custom theme and tablet/mobile computed surfaces, successful/failing clipboard in-browser paths, populated reference downloads, supplied-sample output, Guest House Interior output and external-render quality. At the audit review gate, Phase 1 was pending user review; the user's subsequent explicit instruction to merge and continue through all phases authorized proceeding while retaining the missing-fixture limitation. See `ROADMAP-EXTERNAL-PROMPT-V2.1.md` and `docs/EXTERNAL-PROMPT-V2.1-AUDIT.md`.

## External Prompt V2.1 — Phases 1–11 implementation (December 13, 2026)

- Consolidated reference, opening-frame and keyframe external prompt entry points into the existing editable workspace; removed duplicate external inspect/quick-copy controls while retaining native generation inspection/correction. The workspace now uses opaque theme-token surfaces, an internally scrolling responsive layout, persistent copy action, profile/state reload recovery, edit-discard confirmation, exact displayed-text clipboard handling and stays open after copy.
- External formatting now uses one normalized exclusion collection, generator-appropriate Avoid/negative formatting, direct artistic wording, authored environment occupancy/visibility and object lighting/components, resolved frame states, and structured video prompts that rely on authoritative coverage duration rather than embedding full image prompts. Attachment responses include current approved versions and roles; individual and ZIP downloads are available.
- Verified: focused compiler/reference/upload suite 50/50; browser workspace flow 1/1; reference-card entry flow 1/1; `npm run typecheck`; `npm run build`; `git diff --check`. Browser coverage includes desktop/tablet/mobile, light/custom accent, computed opaque surfaces, clipboard success/failure, profile reload recovery, attachment download and sequence scopes. Native prompt snapshots pass within the focused suite. Screenshots and details are in `docs/EXTERNAL-PROMPT-V2.1-VERIFICATION.md`.
- Limitations: the 12 required reference samples and Guest House Interior fixture remain unavailable, so those sample-specific cases are not verified. Full repository suite and live external visual-quality comparisons were not run. Build passes with Vite's large-chunk warning. No live generation, paid API, model download or ComfyUI job was used.
- Merged in PR #151 as `ddd65b0`. See `ROADMAP-EXTERNAL-PROMPT-V2.1.md`, `docs/EXTERNAL-PROMPT-V2.1-ARCHITECTURE.md`, `docs/EXTERNAL-PROMPT-V2.1-TEMPLATES.md` and `docs/EXTERNAL-PROMPT-V2.1-VERIFICATION.md`.

## External Prompt V2.1.1 — Mobile UI and appearance state fix (December 13, 2026)

- Based on latest approved main `ddd65b0` in dedicated branch `fix/external-prompt-v2-1-1-mobile`. Dialog content is now a constrained single-column scroll area between a fixed header and footer; prompt controls, warning/details sections and attachment cards stay within the viewport. Mobile CSS uses dynamic viewport height and safe-area insets with opaque theme surfaces.
- Appearance options require explicit appearance or clothing changes. Pose, expression, placement, action and shot descriptions are excluded; equivalent states are deduplicated, labels are limited to 60 characters, and selected state IDs remain stable. Sole canonical appearance overrides are hidden. Additional approved appearance/clothing details are displayed separately.
- Age and hair conflicts are checked per character reference, with compatible age groups and gray/grey variants normalized. Compiler/client/server findings are deduplicated. Review is collapsed by default, displays a unique review count, expands for blocking issues, and refreshes against temporary edits; informational notes are in Details.
- Verified: focused external/reference suite (57/57); new long-description browser fixture (1/1); existing external-workspace browser check (1/1); reference Copy Prompt browser check (1/1); typecheck/build/diff checks passed. Chromium internal content measurements: 375px 365/365, 390px 380/380, 430px 420/420. Also checked 1024px tablet, 1440px desktop, and opaque dark/light surfaces. Before baseline at 390px: the outer 382px popup fit, but the appearance select was 1731px and its content `scrollWidth` was 1741px.
- Screenshots and limits: `docs/EXTERNAL-PROMPT-V2.1.1-VERIFICATION.md`. WebKit/Safari was unavailable in this Linux environment; browser checks used Chromium. No project data, artwork or approvals changed; no AI, ComfyUI or live generation was used.

## External Prompt V2.2 — Actual ComfyUI Prompt (December 13, 2026)

- Added “Actual ComfyUI Prompt” to the existing image Target Generator dropdown. It displays read-only positive and negative text from the native dispatched recipe, with Copy Positive, Copy Negative and Copy Both. The shared opaque popup, Details, Review, profile preferences and reference downloads remain in use.
- Reference items use a read-only native resolver that returns the resolved checkpoint/settings and `recipe.dispatched` without saving an inspection. Opening/keyframe items use the existing sequence inspection endpoint for the selected state and frame model. Native workflow construction and generation dispatch are unchanged.
- Verified: native reference/opening/keyframe payload parity fixtures (2 tests, including saved manual positive/negative overrides and Animagine XL 3.1); focused native/external compiler, appearance and warning suite (21 passed, 0 failed); workspace browser test (1 passed); V2.1.1 mobile/Review browser regression (1 passed, 375px/390px/430px); typecheck, production build and `git diff --check` passed. Mock ComfyUI generation submission count remained zero during prompt inspections. Screenshot: `docs/EXTERNAL-PROMPT-V2.2-actual-comfyui-popup.png`.
- Limitation: a native reference prompt is based on its saved reference requirement and does not accept a per-shot appearance state; opening-frame/keyframe requests do use the selected visual state. Full repository tests, live ComfyUI, AI requests and image generation were not run. Vite reports the existing large-chunk warning. See `ROADMAP-EXTERNAL-PROMPT-V2.2.md` and `docs/EXTERNAL-PROMPT-V2.2-VERIFICATION.md`.

## External Prompt V2.2 — Labeled combined prompt copy (December 13, 2026)

- Combined prompt copying now labels `Positive prompt:` and `Negative prompt:` with a blank line between them. The same exact output is shown in “Exact text copied” for external profiles and Actual ComfyUI Prompt; individual native copy actions remain raw.
- Verified by the Chromium workspace regression for Actual ComfyUI and Stable Diffusion profiles, including exact clipboard/preview string equality and raw individual copy actions; `npm run typecheck`, `npm run build`, and `git diff --check` passed. No compiler or generation payload changed.

## Unified Prompt Engineering V3 — Phase 0 audit (December 13, 2026)

- Read-only audit on approved `main` at `87739ff` in dedicated branch `feature/unified-prompt-engineering-v3`. No application code, test fixture, project data, prompt default, approval, or historical generation record changed. No live ComfyUI job, AI request, model download, or image/video generation was run.
- Confirmed separate native reference (`referencePromptPlan`) and full-frame (`resolveFullFrameVisual` → checkpoint formatting) paths; traced inspection, generation, workflow dispatch, Actual ComfyUI Prompt, retries and historical recipe evidence. The V2.2 Actual ComfyUI Prompt uses the native dispatched recipe and existing workflow builder; parity test covers the exact `CLIPTextEncode` positive/negative fields.
- Confirmed category-hardcoded reference framing, unconditional empty/no-people environment guidance, object exclusions that can reject compound components, generic lighting defaults, 120-word reference budget with field-order clause omission, keyword-only temporal filtering, and no native reference selection of per-shot appearance state. Full-frame planning contains richer state/visibility fields but still flattens prose and uses largely static negative lists. Details, line references, exact fixture outputs, test evidence, compatibility assessment, semantic context contract and candidate file inventory: `docs/PROMPT-ENGINEERING-V3-AUDIT.md`.
- Verified targeted offline suite on Node 24: 52 passed, 0 failed, 0 skipped. Includes all 324 saved native reference output comparisons and reference/opening/keyframe native workflow parity. A temporary synthetic forest/traveler frame inspection captured exact native output and recorded zero mock ComfyUI submissions. Full suite, typecheck/build, browser suite and live ComfyUI were not run for this audit.
- Mandatory V3 story assets/plans are still missing from this checkout: supplied 12 images and full Guest House Interior plan, plus Shrine Clearing, Underground Cellar, Grandfather Taro, Ancient Trapdoor, Shimenawa Ropes and Shrine Lantern. Village Lane, Grandmother Shige, Sato Ren and Paper Lantern exist only as partial generic test data; the walking staff is only mentioned in Sato Ren's fixture. These cases are not claimed verified.
- Review gate: Phase 0 findings prepared for review. Phase 1 is not started. No schema migration is indicated yet; compatibility adapters and unresolved findings should preserve legacy plans, prompt history and approvals. Live generation comparison requires separate authorization.

## Unified Prompt Engineering V3 — Phase 1 Creative Studio source guidance (December 13, 2026)

- Added a deterministic source-data directive to the existing Creative Studio planning prompt. It assigns stable character identity to existing identity fields, explicit changes to existing occurrence-level `subjectStates`, reusable environment architecture to environment identities, current occupancy/visibility/light/atmosphere to shot/state direction, and object construction/components/condition/emission/text to object identity fields. Narrative placement remains shot/state context. It forbids inferred missing visual facts, duplicate/empty data, and overfilling irrelevant fields.
- Reused the current schema-v2 identities, shot fields, visual-state occurrence IDs and `stateDirections`; no persisted schema, migration, UI fields, approval state, project record or manual override changed. Existing legacy and incomplete plans remain readable; the validator does not invent missing occupancy or state facts. No creative plan or provider output was regenerated.
- Changed `app/server/creative/schema.mjs`, added the focused source-contract/legacy-preservation test in `tests/creative-v2.test.mjs`, and updated this roadmap/progress record.
- Verified: `node --test tests/creative-v2.test.mjs` — 24 passed, 0 failed; `npm run typecheck` — passed; `git diff --check` — passed. No live provider request, ComfyUI request or image generation.
- Limitations: the schema/fixture roundtrip and prompt instructions were verified locally, but a newly generated provider plan and the missing named project fixtures were not available for acceptance. No claim of actual artwork improvement.
- Review gate: Phase 1 implementation is on dedicated branch `feature/prompt-engineering-v3-phase1`; PR review pending. Phase 2 has not started.


## Unified Prompt Engineering V3 — Phase 4 environment occupancy (December 13, 2026)

- Native environment-reference compilation now resolves empty, populated or unresolved occupancy from explicit authored fields and conservative authored descriptions. Empty/no-people guidance is emitted only for an explicit empty state; populated locations preserve authored occupants and do not get people exclusions; unspecified or contradictory occupancy does not force either state.
- Added `app/shared/environment-occupancy.ts`, integrated it into `app/shared/reference-prompt.ts`, refreshed the native snapshot for changed environment outputs, and added synthetic regression coverage. No schema, plan data, approval or artwork changed.
- Verified: 25 focused reference/occupancy/actual-payload/generation-safety tests passed; all native reference snapshots passed after the expected output change; `npm run typecheck`, `npm run build`, and `git diff --check` passed. Build reports the existing >500 kB JS chunk advisory. Mocked parity/generation-safety tests submitted zero generation jobs. No live generation or ComfyUI request.
- Limitation: specific project plans for Guest House Interior, Shrine Clearing and Underground Cellar are unavailable; the synthetic examples cannot verify their authored state. This phase currently covers environment references; full-frame visibility integration remains later work.
- Review gate: Phase 4 is being prepared for PR. Phase 5 has not started.


## Unified Prompt Engineering V3 — Phase 5 adaptive reference composition (December 13, 2026)

- Added composable deterministic reference policies for environment and object references. Object templates now honor authored construction/components, installation versus standalone composition, visible/hidden and lit/unlit states, materials and required text; blanket “multiple objects” exclusions were replaced with “unrelated objects.” Phase 4 occupancy behavior is reused.
- Added `app/shared/reference-composition.ts` and tests, integrated expanded authored object fields into native reference prompt composition, and refreshed native regression snapshots. Existing saved plans and artwork were not modified.
- Verified: 23 focused tests passed, including all 324 SDXL/Animagine snapshot outputs, native workflow parity and generation-safety tests; typecheck, production build and diff check passed. Build retains the Vite >500 kB chunk advisory.
- Limitations: named object plans are missing; synthetic fixtures verify installation, compound components, emissions, required text and standalone framing only. No live ComfyUI/image generation or visual quality comparison was run.
- Review gate: Phase 5 PR pending. Phase 6 has not started.


## Unified Prompt Engineering V3 — Phase 6 lighting and atmosphere (December 13, 2026)

- Added `app/shared/lighting-resolution.ts`. Native reference and full-frame prompt assemblers now carry authored lighting and emission forward without unconditional even/consistent lighting. Environments and frames stay without inferred lighting if none is authored; an isolated character/object reference may use a neutral-light fallback only when fields and project theme contain no lighting cue.
- Added synthetic tests for late-autumn dusk, pale morning/frost, cellar darkness/faint lantern glow and warm candle emission. Updated the 324-output native SDXL/Animagine reference snapshot for the intentional changes; no schema, project data, artwork or approvals changed.
- Verified: 26 focused lighting/composition/occupancy/reference/payload-parity/generation-safety tests passed; typecheck, production build and diff check passed. Build reports the Vite >500 kB chunk advisory. Mock generation submissions remained zero.
- Limitations: the specific named environment/object plans are absent; examples assert authored synthetic source values. Broader shot-specific full-frame semantics remain in later phases. No live generation or ComfyUI request.
- Review gate: Phase 6 PR pending. Phase 7 has not started.


## Unified Prompt Engineering V3 — Phase 7 style resolution (December 13, 2026)

- Extended the existing rendering style resolver for all 18 registered styles with asset-specific refinements for characters, faces, environments, objects and full-frame art. Shared registry signatures and constraints remain authoritative; unrelated subject guidance is omitted. Manual overrides are unchanged.
- Updated `app/shared/rendering-styles.ts`, wired reference and image assemblers to the relevant asset kind, added cross-style regression coverage and refreshed reference snapshots for the intended prompt additions. No schema or project data changed.
- Verified: 33 focused style, recipe, profile and native snapshot tests passed (all 18 styles); typecheck, build and diff check passed. Build reports the existing >500 kB chunk advisory. No image generation was run.
- Limitations: no controlled visual comparisons were run, so style compatibility/quality claims remain unverified. Named project samples remain unavailable.
- Review gate: Phase 7 PR pending. Phase 8 has not started.


## Unified Prompt Engineering V3 — Phase 8 compatible negative prompts (December 13, 2026)

- Kept automatic exclusions compatible with resolved occupancy/composition and required text. Manual negative overrides remain exact and are checked for contradictions against explicit occupant, component, text, emission and selected photographic-style requirements. The resulting advisory is carried into native prompt inspection/generation warnings; it does not rewrite the manual prompt or block generation.
- Added `app/shared/reference-negative.ts`, integrated warnings into native reference request resolution, and added regression tests for each conflict and compatible manual negatives.
- Verified: 33 focused tests passed across negatives, reference composition/occupancy, all 18 styles, native snapshots, exact Actual ComfyUI prompt parity and generation-safety behavior; typecheck/build/diff check passed. Build retains the Vite large-chunk advisory. No live ComfyUI or image generation was run.
- Limitations: deterministic diagnostics cover explicit fields/common exclusion terms and are not general semantic understanding; named project plans are unavailable.
- Review gate: Phase 8 PR pending. Phase 9 has not started.


## Unified Prompt Engineering V3 — Phase 9 scoped semantic validation (December 13, 2026)

- Added `app/shared/visual-validation.ts` to validate reference requests per subject and field. It detects incompatible age/hair, occupancy, visibility, framing and style, and delegates manual-negative contradiction checks without rewriting source text. Findings carry codes, subject IDs, severity, field, explanation and an action. Native prompt inspection/generation surfaces them; conflicts remain review advisories.
- Reused normalized appearance conflict checks so elderly plus late 70s and gray/grey are compatible. Separate characters are validated independently.
- Verified: 24 focused validation/negative/snapshot/native parity/reference-generation tests passed; typecheck, production build and diff check passed. No live generation or ComfyUI request.
- Limitations: validation covers explicit reference fields and common prompt wording; it is not a general semantic model. Full-frame and multi-character validation remain for later phases. Build retains the Vite >500 kB chunk advisory.
- Review gate: Phase 9 PR pending. Phase 10 has not started.


## Unified Prompt Engineering V3 — Phase 10 native SDXL assembler (December 13, 2026)

- Added `app/shared/sdxl-prompt-assembler.ts` and integrated the sectioned assembler into native SDXL reference prompts. It orders identity/appearance, style, authored detail, composition, lighting/atmosphere and constraints without headings or invented image settings. Object construction/material details stay together; environment identity precedes framing and light. Manual overrides bypass assembly.
- Preserved the Animagine XL path: compared every one of its 324 snapshot outputs against phase-start `main`, with zero changes. SDXL snapshots reflect the intended new order.
- Verified: 22 focused assembler/reference/parity/generation-safety tests passed; all 324 native snapshots passed; typecheck, production build and diff check passed. Mocked generation count remained zero. Build retains its Vite large-chunk advisory.
- Limitations: this phase covers identity references. Opening/keyframe compilation remains in Phase 14; the fixed 120-word budget and omission behavior remain until Phase 12. No live image generation was run.
- Review gate: Phase 10 PR pending. Phase 11 has not started.


## Unified Prompt Engineering V3 — Phase 11 Animagine XL 3.1 assembler (December 13, 2026)

- Reviewed the Cagliostro Animagine XL 3.1 model card and extracted its documented quality/negative guidance into `app/shared/animagine-prompt.ts`. Existing workflow tags were moved to this shared module without changing their values. Added a tag-oriented native reference assembler with approved subject identity, style, composition and lighting, while avoiding inferred gender/ethnicity. Required lettering and occupancy remain protected. Manual negative text remains exact.
- Unsupported style/checkpoint pairings produce an advisory and keep the selected style/checkpoint; no silent switch.
- Verified: 42 focused Animagine, all-style generation recipe, native snapshot, exact Actual ComfyUI parity and reference-generation tests passed; typecheck, build and diff check passed. Mocked tests submitted zero generation jobs.
- Limitations: full-frame Animagine remains for later integration, and the conservative native word budget remains until Phase 12. No model download, live generation, or artwork comparison. Build retains the Vite large-chunk advisory.
- Review gate: Phase 11 PR pending. Phase 12 has not started.

## Unified Prompt Engineering V3 — Phase 12 token estimates and omission diagnostics (December 13, 2026)

- Removed fixed word/character budgets and automatic authored-fragment omission from reference, full-frame, image-prompt and structured-correction compilers. Exact duplicate text may still be deduplicated; semantically distinct substrings are retained. Current full-frame prompts no longer block generation because required text exceeds an automatic prompt budget. Manual ethnicity prefixing no longer slices the user's prompt.
- Added `app/shared/prompt-diagnostics.ts`: transparent rough lexical estimate, exact word/character counts, requested checkpoint metadata, priority ordering, filtered-content reasons, and explicit unavailable/not-measured tokenizer and chunking fields. No checkpoint tokenizer is invoked. Historical recipe interpretation is preserved.
- Updated native prompt snapshots and long-detail regression fixtures. `78` focused tests passed across reference profiles/composition, full-frame and image compilation, structured corrections and external prompt paths. `npm run typecheck`, `npm run build`, and `git diff --check` passed; build retains the existing Vite >500 kB chunk advisory.
- Limitations: heuristic token estimates are not checkpoint tokenizer measurements; CLIP chunking is not measured. Existing API validation returns an error for overlong manually supplied fields rather than truncating them. No live generation, ComfyUI request, project mutation or approval change.
- Review gate: Phase 12 PR pending verification and merge. Phase 13 comparison remains planning-only unless separately authorized for live generation.

## Unified Prompt Engineering V3 — Phase 13 comparison preparation (December 13, 2026)

- Prepared exact offline baseline (`c47cf85`) and candidate (Phase 12 `9f5c15e`) prompt pairs for the available synthetic Sato Ren arrival, Grandmother Shige face, Village Lane and Paper Lantern fixtures. Added a paired-generation protocol that holds approved source assets, checkpoint, workflow, seed, dimensions, sampler/scheduler, steps, CFG, denoise and conditioning constant.
- Documented missing approved inputs: Sato Ren transformed state, Underground Cellar and Shimenawa Ropes plan/artwork are absent. Existing synthetic tests cannot stand in for approved project source data.
- No live image generation or ComfyUI request was run. Phase 13 requires separate explicit authorization for generation, and the current checkout has no measured M1 process/MPS memory stop threshold. The older free-RAM observation is not an adequate substitute.
- [Benchmark and gate record](docs/PROMPT-ENGINEERING-V3-BENCHMARKS.md). Phase 13 artistic acceptance remains blocked. The user explicitly directed continuation through Phases 14–16; this does not authorize live generation or establish visual improvement.

## Unified Prompt Engineering V3 — Phase 14 opening-frame and keyframe compilation (December 13, 2026)

- Kept the existing full-frame planner and timing resolver authoritative. Fixed state-direction lookup to use the selected scheduled authored occurrence, and carried opening/keyframe role, state ID, exact scheduled time, frame index/count, source-state index/count, prior state/occurrence, authored change/magnitude and preservation through native frame compilation and the shared visual context.
- Prior-state information is marked continuity-only; it does not override the current state. The compiler uses only approved state/subject directions and adds no inferred motion. Intentional stillness is represented explicitly. Reference selection and image-conditioning weights did not change.
- Added the native inspector's collapsible Visual state timing and continuity details. No prompt inspection or compiler path dispatches a generation request.
- Verification: 98 focused frame-production, visual-context, image-generation, external-prompt and Actual ComfyUI parity tests passed; `npm run typecheck`, production build and `git diff --check` passed. Build retains the existing Vite large-chunk advisory. No live image generation or project/approval mutation.
- Limitations: Phase 13 artwork-quality acceptance remains pending by user direction; the approved transformed-Sato, Underground Cellar and Shimenawa Ropes fixtures remain unavailable. No claim of visual improvement or M1 runtime was made. Details: [Phase 14 frame compiler record](docs/PROMPT-ENGINEERING-V3-FRAMES.md).

## Unified Prompt Engineering V3 — Phase 15 multi-character composition and face readability (December 13, 2026)

- Preserved each registered character's identity as its own prompt fragment and carried authored importance, placement/depth and face visibility into the shared frame visual context with state provenance. Per-subject appearance, clothing and other approved state details remain scoped to that identity.
- Full-frame compiler context retains authored face importance, while prompt wording expresses only explicitly authored face visibility. Review warnings use the required facial-readability setting and wide/distant framing; no camera/framing change is made.
- Added an advisory review warning for required face detail when the authored framing is wide/distant or an important subject is background/distant/explicitly face-hidden. This is a heuristic: the compilation record does not expose final output dimensions for assessing pixel-level facial readability.
- Regression fixture covers Grandmother Shige (elderly, grey hair), Sato Ren (early 30s, black hair) and Grandfather Taro (elderly, white hair) with separate clothing, roles, depth, placement and face visibility. It verifies identity separation, resolved-context provenance, advisory behavior, unchanged wide framing and no single-person negative. Focused full-frame production, visual-context and Actual ComfyUI parity suites: **35 passed, 0 failed**.
- Verification: focused full-frame production, visual-context and Actual ComfyUI parity suites **35 passed, 0 failed**; `npm run typecheck` passed; `npm run build` passed with the existing Vite >500 kB chunk advisory; `git diff --check` passed. No full test suite or browser run was performed for this phase.
- No live generation, ComfyUI submission, project mutation, approval change or additional AI request. Details: [Phase 15 multi-character record](docs/PROMPT-ENGINEERING-V3-MULTI-CHARACTER.md). PR #170 merged; CI follow-up is recorded below.

### Phase 15 CI follow-up

- Hosted CI for PR #170 found a new failure in `visual-quality-v3-baseline.test.mjs`: role/importance words were expected to stay out of prompt text. The same run also reported six unrelated failures; those six reproduced against the exact pre-Phase-15 base (`f123854`).
- Removed internal primary/secondary/extra labels and generic face-readability wording from prompt text. Importance and frame-level face-priority remain in the resolved context and warning logic; only explicitly authored `faceVisible` is rendered as prose. Updated the multi-character fixture to check identity/placement/visibility separately from role metadata.
- Verification: full-frame production tests passed; the previously failing `who does what is saved and sent, and importance stays out of the prompt` assertion passed in isolation; typecheck, build and diff check passed. The broader visual-quality suite still has its pre-existing benchmark snapshot mismatch reproduced on the Phase 14 base. PR #171 merged (`81e1d91`); CI had only the same six baseline failures.

## Unified Prompt Engineering V3 — Phase 16 regeneration and correction consistency (December 13, 2026)

- Audited reference generation, Generate Missing/All/Another, opening and keyframe regeneration, structured motion correction, per-image manual correction and historical job retry. New generation paths rebuild from the current approved plan through `planAssets()` and pass current prompt/context/compiler metadata into the existing imagegen recipe resolver. Server structured corrections use current row fragments; explicit user prompt overrides stay exact. Retry replays the immutable historical recipe and checks its dispatched text rather than silently recompiling it under a newer compiler.
- Added an offline mock-ComfyUI integration regression: inspect a current full-frame `Generate Another` recipe, dispatch it, and verify exact inspected-to-sent positive prompt equality, compiler/state provenance, preservation of the approved bound candidate and retention of the new candidate in history.
- Existing focused coverage also exercises correction assembly and inspect-before-send, reference regeneration, per-version dispatched text provenance and historical retry validation. No image compiler/dispatch logic was changed because the audit confirmed those paths already honor the authoritative resolver and lifecycle.
- Initial integration attempt exposed missing fixture parameters/assertion shape, corrected without application-code changes; the focused new regression passes. Verification: generation-recipe, generation-evidence, structured-correction, regeneration-reliability and sequence-production suites **54 passed, 0 failed**; `npm run typecheck`, `npm run build` and `git diff --check` passed. Build retains the existing Vite large-chunk advisory.
- No live generation, real ComfyUI call, project mutation, approval mutation, or additional AI request. Details: [Phase 16 regeneration record](docs/PROMPT-ENGINEERING-V3-REGENERATION.md). Merged in PR #172 (`0d5117b`); hosted CI showed only the six baseline failures reproduced on `f123854`. Phase 17 has not started.

## Unified Prompt Engineering V3 — Phase 17 Actual ComfyUI and external-profile integration (December 13, 2026)

- Unified Copy Both and the Exact Text Copied preview around the selected profile's field model. Natural-language profiles copy one complete prompt without a `Positive prompt:` label; a manual negative override is included as an inline `Avoid` section. Separate-field profiles expose Copy Positive, Copy Negative and Copy Both; individual actions use raw strings, and combined output labels both strings. Native Actual ComfyUI keeps exact native positive/negative text and does not dispatch generation.
- Updated external reference and frame formatting to use the V3 visual-context adapters for source facts, selected state, scoped subjects and explicit continuity. Replaced internal occupancy/architecture/aspect-ratio boilerplate with actionable detail from the resolved source. Generic placeholder fields are omitted from generator instructions with review findings; concrete occupancy, visibility, lighting and atmosphere remain represented. External video direction uses direct duration and scene language.
- Modified files: `app/client/external-prompt-workspace.tsx`; `app/shared/external-prompts/{profiles,image,frame,video,styles}.ts`; focused unit/browser tests; `ROADMAP-PROMPT-ENGINEERING-V3.md`; `docs/PROMPT-ENGINEERING-V3-EXTERNAL-PROFILES.md`.
- Verification: focused clipboard, image/frame/video external prompt and Actual ComfyUI parity tests passed (**29 passed, 0 failed**). Native request parity remained exact for references, selected appearance, opening frame and keyframe. Browser regression `WANDERER_BROWSER=/usr/bin/chromium node --test --test-force-exit tests/browser-external-prompts.mjs` passed (1 test, desktop and mobile flows). `npm run typecheck` passed. `npm run build` passed with the existing Vite >500 kB chunk advisory. `git diff --check` passed. No live generation, AI request, ComfyUI dispatch, project/approval mutation or native pipeline modification.
- Limitations: controlled external image quality comparison remains unrun; named approved project fixtures are incomplete. User authorized merging PR #174; it is pending CI reconciliation. Phases 18–19 remain outside current scope.

### Phase 17 CI follow-up

- The first hosted run showed two stale expectations for the updated external art-direction and stillness phrases; corrected both and reran the affected style/validation tests (**10 passed, 0 failed**).
- The remaining six failures reproduced on the PR's exact `origin/main` base (`6278dcb`) in affected test files: image batch occupancy, two reference-generation prompt snapshots, reference-upload route expectation, rendering-style stored-shot snapshot, and visual-quality benchmark snapshot. That base run had 114 passing and the same six failing tests. The updated hosted CI run ended with exactly those six failures and no others. User authorized merging PR #174; merge follows the repository's established baseline-failure process.

## Unified Artwork Card Actions (December 13, 2026)

- Matched the keyframe card’s presentation to the Reference Artwork card: role and scheduled time, title, lifecycle status and planned state appear before the artwork; source details follow it. Generate spans the card, Upload Image and Upload Video share a row, and Copy Prompt spans the row below.
- Removed the per-card Advanced frame tools disclosure and merged its versions, prompt inspection, correction, comparison, model, and related tools into the visible card content. The scene-level frame section opens on the main artwork view and is titled “Opening frames & keyframes.”
- Reused the existing upload dialogs, prompt workspace, role-aware prompt profiles, coverage resolver and approval lifecycle. External image upload works from a missing frame; the browser fixture uploaded an image, prepared it and approved it without submitting a generation job. Opening video coverage choices and keyframe interval prompt choices remain role-specific.
- Modified files: `app/client/sequence-production.tsx`, `app/client/studio.css`, `tests/browser-opening-frame.mjs`, `tests/browser-external-prompts.mjs`, `tests/browser-sequence-controls.mjs`.
- Verification: browser opening/keyframe action and upload workflow **1 passed**; external prompt browser test **1 passed** (desktop, tablet, and mobile at 375/390/430px, including internal overflow and exact prompt menus); approved-frame prompt inspector browser test **1 passed**; offline media upload/coverage suites **12 passed**. `npm run typecheck`, `npm run build`, and `git diff --check` passed. Build retains the existing Vite >500 kB chunk advisory. The browser fixture did not run a ComfyUI generation job; missing, uploaded candidate, prepared and approved card states were checked.
- No live image/video generation or production project/approval mutation. PR review is pending; no merge performed.

### Artwork & Keyframes gallery correction (December 13, 2026)

- Corrected the placement: the existing `gallery-frame-*` cards now contain the shared Generate, Upload Image, Upload Video and Copy Prompt action stack for missing and saved artwork. Removed the duplicate Opening frames & keyframes gallery from the Scene Assets view; legacy non-gallery tools remain available in other views. Kept frame version history, technical inspection, model choice and video lifecycle controls on the gallery cards.
- Removed inline positive/negative prompt blocks; the unified Copy Prompt workspace and technical inspector remain the prompt inspection surfaces. Upload and prompt targets still use the selected frame fingerprint and opening/keyframe coverage roles. Generation retains opening/reference/budget dependencies.
- Verified the main-gallery opening/keyframe browser workflows and external prompt workspace: 2 passed, including external image upload/prepare/approval, role-specific coverage and prompt menus, exact clipboard output, opacity and mobile internal overflow at 375/390/430px. No live generation. Final typecheck and production build passed (existing Vite chunk advisory); approved-frame technical inspector browser regression passed. No merge authorized.

### Native long-frame prompt rejection and card feedback (December 13, 2026)

- Confirmed source mismatch: V3 retains authored prompt content, while recipe resolution, direct generation, reference overrides, correction validation, style protection and final workflow validation still enforced 4,000 characters. Replaced these prompt-field checks/editor limits with one shared 32,768-character transport safety ceiling (`native-prompt-limits.ts`); no word budget, truncation or creative-plan rewrite. Existing overall HTTP request-size limits remain enforced separately.
- Generation request failures are now attached to affected frame fingerprints and rendered on the main gallery card as well as the existing general error. Starting another request clears that frame's previous error without clearing unrelated cards.
- Added an offline long-source fixture verifying a compiled full-frame prompt exceeds 4,000 characters, inspects successfully and reaches mock ComfyUI byte-for-byte. A longer explicit prompt also dispatches with exact inspection-to-workflow equality. Oversized request rejection queues nothing. Existing Actual ComfyUI parity tests passed (3); long-frame integration passed (1). Browser validation-rejection test passed at 390px with error scoped to the targeted card and zero generation submissions. Added it to the browser suite.
- The user's actual Village project and its six reported prompts were not loaded or generated here. No live ComfyUI, paid API, plan/approval mutation, or merge. Final typecheck, production build and diff check passed (existing Vite chunk-size advisory). Final workflow ceiling boundary checks passed at 32,768 and rejected 32,769 characters. Existing HTTP request limits still apply to manually supplied JSON prompt payloads.
### Artwork card review and history follow-up (December 13, 2026)

- Late frame-history responses now update only an open matching history popup, preventing dismissal from reopening it or replacing a draft review popup.
- Added the reference-style primary Review draft(s) (N) action for eligible unapproved versions, reusing the existing version preparation/approval popup. Existing candidate AI review status/actions remain in place; missing cards show No picture yet.
- Removed Active production source, per-frame model selector and Prompt inspector and targeted correction from the main artwork card action area. Actual ComfyUI inspection remains in Copy Prompt; native compilation/dispatch was not changed.
- Modified `sequence-production.tsx` and focused browser coverage. Replaced the obsolete gallery-inspector test expectations with absence checks. Browser upload/approval regression passed, including delayed-history dismissal, draft review, technical control absence and mobile overflow. Typecheck and build passed (existing Vite chunk advisory). External prompt browser regression passed, including exact Actual ComfyUI/clipboard output and responsive opaque workspace. No live generation, production data edits or merge.
- History presentation follow-up: frame history uses the References version-card layout with authored state, thumbnail, version status, seed, style and recorded generation details. Eligible prepared versions offer Restore this artwork; current approved artwork is marked with a disabled action. Version history shows its saved count. Browser regression passed with one approved history card/current-status check plus the delayed-response dismissal and draft flow. Final typecheck/build/diff check passed. Restoring a different approved version was not newly exercised by this UI regression; the existing approval handler is reused.

### Artwork card subtext cleanup (December 13, 2026)

- Removed the descriptive visual-state subtext beneath missing artwork titles, the secondary shot-title line on saved cards, and the inline state disclosure from Artwork & Keyframes gallery cards. Titles, frame timestamps, lifecycle status and card actions remain visible. Creative source data is unchanged; state descriptions remain available in review/history and prompt workflows.
- Modified only `app/client/sequence-production.tsx` and this record. Source diff inspected; typecheck and git diff --check passed. No generation, project data edit, full regression/browser run or merge.

### Artwork upload media-picker interaction (December 13, 2026)

- Replaced the shared Browse Files input’s 1-pixel activation target with a native file input covering the full, minimum-44px control. Added an accessible input name, keyboard focus outline and disabled styling. This lets touch/click reach the file input directly instead of depending on a label forwarding activation to a tiny hidden input.
- Moved opening/keyframe image/video dialog mounting out of gallery/legacy card loops into a single selected-frame host. Existing target fingerprints, coverage options, upload endpoints, previews and approval lifecycle are reused.
- Baseline Chromium chooser activation succeeded; the reported iPhone picker failure was not reproduced in that browser. Added chooser-event coverage (instead of bypassing Browse Files using setInputFiles), direct-input hit testing, image/video selection previews and single-modal close assertions. Local fixtures only; no live generation.
- Typecheck/build/diff check passed (existing Vite chunk advisory). Initial browser picker and opening upload/prepare/approval regression both passed. Expanded opening/keyframe picker test passed for both image/video previews, mobile touch at 390px and desktop clicks at 1280px (8 chooser interactions). iPhone Safari has not been verified in this Cloud environment; no claim of confirmed Safari reproduction or fix. No merge authorized.

### Copy Prompt workspace synchronization (December 13, 2026)

- Gave each frame/reference prompt target an explicit editor lifetime; frame identity includes image/video coverage. Added applicable Prompt type choices inside the frame workspace so switching image, opening interval, entire shot and keyframe interval loads the matching target. Temporary edits require confirmation before switching.
- Normalized natural-language copy presentation into the editable text when loading, including inline exclusions. The editor value is now used verbatim for Exact text copied and Copy Prompt; there is no hidden exclusion append during copying. Separate positive/negative profiles and exact native prompts retain existing raw individual-copy and labeled Copy Both behavior.
- Added load-version guards and invalidation on target change/close so old results, errors, loading completions and saved-profile writes cannot replace the active target. Restore uses the current successfully loaded compiled text. Failed profile loads retain the last successful prompt and edits.
- Browser synchronization fixture passed image/opening-interval/entire-shot/keyframe-interval copying, profile switching, exact whitespace in manual edits, current-target restore, and late interval/image-profile responses arriving after target switches. Appearance regression verifies arrival/transformed editor-preview-clipboard equality and 375/390/430px layout. Existing workspace regression covers raw native and separate-field copying, attachments, opacity, saved preference, failure recovery and clipboard denial. Final combined browser run: 3 passed, 0 failed.
- Native generation/compilation was not changed. Actual ComfyUI parity suite passed (3 tests). Typecheck, production build and diff check passed, retaining the existing Vite chunk advisory. No live generation or production data edits; PR review pending, no merge authorized.

### Video upload Auto Fit Duration (December 13, 2026)

- Added Auto Fit Duration using `(trimEnd - trimStart) / requiredSeconds` at full numerical precision, a custom speed input alongside existing presets, and Trim Beginning/Trim Ending shortcuts retaining respectively the end/start at the selected speed. Unsupported auto-fit ratios show a corrective message without silently clamping the result.
- Shared the existing backend 0.5–2× range and 1/24-second duration tolerance with the editor. Backend acceptance behavior is unchanged. Upload is disabled without resolved coverage/metadata or for invalid ranges/speeds and short/long effective durations. Manual trims remain available.
- Preview now applies playbackRate, starts at trim start, clamps seeks and stops at trim end. It respects the source-audio checkbox. Added an advisory for strong retiming (<0.75× or >1.5×), opaque theme surfaces, mobile sizing, and sticky header/upload actions. Corrected the unretimed upload keepAudio flag to follow the checkbox (rather than passing its inverse); retimed audio still uses the existing infrastructure.
- Browser auto-fit regression passed: 8-second audio-bearing source → exact `8/6` speed in UI/request → fitting six-second candidate; manual trim shortcuts/custom speed, preview seek bounds/end-stop, mute toggle, unsupported speed/ratio errors, short/long upload blocking, 390px internal overflow and opaque surfaces, unchanged source bytes/shot duration and unapproved derived candidate. Existing mobile-touch/desktop image/video chooser regression passed. No ComfyUI submissions.
- Offline retiming, kept-audio and coverage suites: 9 passed, 1 skipped (native export audio test requires configured Chrome environment). Typecheck, production build and diff check passed; existing Vite chunk advisory remains. No live generation, production data edit or merge. Native export audio and actual iPhone Safari behavior were not newly verified.

### Uploaded video thumbnails and player (December 13, 2026)

- Added reusable `video-preview.tsx` using the existing candidate thumbnail and range-streaming endpoints and shared `Popup`. Uploaded original/trimmed/retimed versions show a play affordance, duration overlay, coverage and approval/production status. The player has native controls plus accessible play/pause, seek, volume, mute, fullscreen and exact-version download actions. It mounts the stream only when opened and pauses/detaches it on close.
- Main opening/keyframe gallery cards now display uploaded video versions immediately, using the existing `OpeningVideos` loading, approval, retiming and production activation lifecycle. Specialized actions are under Video actions; the removed Active production source/model/technical-inspector panels were not reintroduced on main cards. Successful uploads/Auto Fit trigger the existing refresh signal. Covered full-frame requirements remain visible even without generated artwork so active clips do not disappear from the gallery.
- Added load-response guards, scoped loading/error/action feedback, correct keyframe-interval labels, and theme-token opaque responsive player surfaces. Modified `app/client/{video-preview,sequence-production,api,studio.css}`, browser suite registration and `tests/browser-video-thumbnail-player.mjs`.
- Verification: browser thumbnail/player, Auto Fit and media-picker tests **3 passed**. New test verifies original/trimmed/retimed/keyframe thumbnail decoding; no video-file requests before player open; correct stored-version stream/download bytes; play/pause, seek, volume/mute, fullscreen; pause and stream detachment on close; 375/768/1280px overflow/opacity; approved→active status and upload refresh without replacing the active clip. Follow-up test expanded adapted-version download and inspected a mobile player screenshot; passed. Offline media/coverage/activation suites **13 passed**.
- Typecheck and production build passed (existing Vite chunk-size advisory); final typecheck/build/diff check and thumbnail/player browser regression also passed after the legacy active-interval thumbnail reuse adjustment. No backend generation/approval/coverage logic changes, no live generation, paid API, production data edit or merge. Actual iPhone Safari behavior and full-project export were not newly verified.

### Uploaded video as the primary frame preview (December 14, 2026)

- Opening/keyframe cards now show the newest non-discarded uploaded/adapted video in the main preview slot, replacing the image or missing-artwork placeholder. Removed the separate inline video list below the card actions. Frame role/time, play affordance, duration, coverage and video status remain visible.
- Existing video versions, approval/activation and retiming controls are available on demand through Video versions. Users can choose an earlier video or return to the image preview; a fresh upload automatically becomes the displayed preview. Preview selection does not approve or activate a candidate. Original media and image history remain intact.
- Hid image-specific review, preparation, approval and batch-selection controls while a video is displayed to avoid acting on the hidden image. Shared generation/upload/prompt actions remain available. Modified `sequence-production.tsx`, `video-preview.tsx`, `studio.css` and the existing browser video regression.
- Final thumbnail/player browser regression passed, covering replacement of an existing image and missing keyframe placeholder, image/video version switching, fresh-upload replacement with one primary preview, original/adapted playback and exact downloads, lazy streaming, approval/activation preservation, and 375/768/1280px player opacity/overflow. Inspected the resulting mobile card screenshot. Opening/keyframe card and Auto Fit browser regressions also passed. Typecheck, production build and diff check passed (existing Vite chunk advisory).
- No native generation, backend coverage/approval changes, production data edits or live AI calls. Actual iPhone Safari and full-project export were not newly verified. PR review pending; no merge authorized.

### Shot Preview video playback and timeline (December 14, 2026)

- Reproduced the artwork workspace remaining in still-frame/missing-artwork mode with an active approved full-shot video. The shot player previously received native preview data only after a separate Review Shot Motion request. It now automatically calls the existing authoritative preview endpoint for the selected shot, with inline/global loading, scoped failure/retry and late-response guards. Changes to the resolved fingerprint or an unreviewed sheet reload refresh playback. Guided-mode approval readiness does not suppress a playable resolved video.
- Preserved separate video approval and production activation. Activating a video through Video versions updates Shot Preview without a page reload; approval alone does not select media. Added guidance when no active video is being played, and accurate uploaded-video/hybrid playback labels. Native/external compilers, generation, export and server lifecycle rules are unchanged.
- Replaced timestamp buttons positioned over the preview-mode tabs with a dedicated row of accessible keyframe markers, a full-width seek slider, start/end labels and a larger tabular elapsed/total readout. No shot duration or timing resolution changed.
- Modified `sequence-production.tsx`, `studio.css`, browser suite registration, the interval-preview regression, the fixture helper and new `browser-shot-preview-video.mjs`. Final targeted browser run: **7 passed**, covering Guided-mode full-shot playback without image artwork, live activation, paused seek/keyframe stepping, seven-state timeline layout/internal width at 375/390/430/768/1280px, failed preview/retry, late prior-shot response rejection, automatic interval decoding in Artwork, existing Motion & Animation interval timing and scene-production regressions. Earlier full-shot frame/time parity and video thumbnail/player regressions also passed. Captured and inspected before/after mobile screenshots.
- Typecheck, production build and diff check passed; existing Vite chunk advisory remains. Full npm test/CI, actual iPhone Safari, Mac mini performance and full-project export were not newly verified. No live generation or production project data edits. Review pending; no merge authorized.

### Video-covered shot readiness and pending-audio preview (December 14, 2026)

- Reproduced the reported combination: an active approved entire-shot video, seven visual states, an unprepared opening image and pending narration. Strict compilation rejected playback for missing narration, while the image-only sidebar reported 0/7 approvals and kept Prepare Opening Frame as its next action.
- Added an explicit single-shot `visualOnly` preview option using the existing compiler/source/timing path. It plays the resolved media and any available prepared tracks, lists omitted pending audio, and returns no approval/motion-review versions when audio is incomplete. Default preview, composition, shot approval and export stay strict; visual-only composition/project requests are refused.
- Current active full-shot video now covers the opening and subsequent states. Covered saved images remain history with their approvals untouched. Guided-mode visual assessment/rejection checks and preflight findings apply to artwork still used by the production source. Motion review includes active clip identity, so replacing footage requires fresh confirmation/approval. Removing footage restores native artwork requirements; stale coverage is checked against the existing coverage resolver, reusing the loaded plan.
- The shot header, coverage list, counts, gallery summary and next action now distinguish covered media from approved images. Entire-shot selection shows 7/7 states covered and routes pending narration to Audio & Effects. Inactive image preparation/review counts and native bulk-generation prompts no longer obstruct that shot; per-card image generation/history remain available.
- Modified `app/server/sequence/production.mjs`, `app/client/sequence-production.tsx`, the existing shot-preview browser and activation regressions, and new `tests/video-covered-readiness.test.mjs`. Focused server regressions: 7 passed. Browser/actual native hybrid-export regressions: 8 passed, including timeline/frame boundary checks. Final expanded narration/coverage browser test passed with 375/390/430/768/1280px internal width checks, retry/race protection, live activation and Audio & Effects navigation. Final server safety tests passed (2), including strict export rejection. Desktop coverage screenshot inspected.
- Typecheck/build/diff checks passed (existing Vite chunk advisory). The 12-second native export passed when rerun with `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium`; the plain full-suite invocation lacked that setting. Full `npm test`: 1,056 tests, 1,038 passed, 8 failed, 10 skipped. Six failures match the existing baseline; the other two explicitly reported unavailable Chromium (`export-12s` and `sequence-audio-acceptance`) and both passed separately with the installed Chromium path configured. No assertions were weakened. CI for this branch has not yet been verified. No live AI/ComfyUI generation, paid APIs, production project edits or migration. Actual iPhone Safari and Mac mini performance remain unverified. Review pending; no merge authorized.

### Switch uploaded video coverage without re-uploading (December 14, 2026)

- Added Switch coverage on primary video previews and saved Video versions. The existing opaque video trim/speed dialog now loads a saved stream instead of a file picker, offers This frame only (to next state) / Entire shot, and retains manual trims, custom speed, Auto Fit, exact duration validation and source-audio preference. A retained ancestor for the same frame can be chosen as Source version when the shortened clip cannot cover the whole shot.
- Approve & switch explicitly creates and approves a new coverage version, then replaces production coverage using existing activation validation. Full-shot replacement removes active interval links; frame-only replacement removes the full-shot link and replaces that frame's interval. Production link deletion/insertion is transactional and follows all validation. Normal activation still refuses conflicting coverage unless replacement is explicitly requested. Versions/files and historical approval receipts remain saved; approval follows the existing one-approved-candidate-per-target lifecycle.
- Reused the approved sequence/coverage resolvers, media derivation, approvals and streaming infrastructure. Keyframe→entire-shot conversion targets that shot's opening; source/destination cards and Shot Preview refresh through existing state. New endpoint modes enforce duration fit before conversion and after probing. Corrected derived hasAudio metadata and probe legacy kept-audio copies when their old metadata incorrectly says no audio. No planning database, migration, AI or generation pipeline was added.
- Modified `app/client/{api.ts,sequence-production.tsx,upload-dialogs.tsx,video-preview.tsx}`, `app/server/{index.mjs,media-candidates.mjs,sequence/production.mjs}`, browser suite registration and new server/browser coverage-switch tests.
- Focused server/media regressions: 22 passed, 2 native checks skipped without Chrome configuration. Configured native kept-audio/interval export run: 7 passed, including both skipped checks. Final legacy-audio/speed/provenance safety run: 4 passed, 1 repeated native check skipped. Browser regressions: 4 passed, covering both coverage directions, retained original selection, original bytes/receipts, no video re-upload requests, duration refusal, failed-conversion recovery, correct keyframe→opening targeting, automatic thumbnail refresh, Auto Fit, Shot Preview and playback/downloads. Dialog tested at 375/390/430/768/1280px; long source-name sizing checked and mobile screenshot inspected.
- Typecheck, production build and diff check passed; existing Vite chunk advisory remains. Full npm test and CI were not rerun/verified for this branch. Actual iPhone Safari, Mac mini performance and direct switching of the user's production footage were not verified. No live generation, paid API, model downloads or production project edits. Review pending; no merge authorized.

### Switch Video Coverage: duration and compact layout

Approve & switch failed silently when the browser read a clip 0.04 s longer than the server (6.04 s vs 6.00 s), so the trimmed range was rejected with a message at the bottom of the dialog. The dialog now uses the stored clip length, limits the trim to it, compares whole frames at 24 fps like the server, and shows errors at the top. The form is shorter (about 750 px at a 1000 px screen). Verified on a copy of the project with the same steps as the screenshot: coverage 201, approve 200, source-intervals 200. Existing unrelated failures on main are unchanged (six unit tests, phase 6–7, sequence and overlay suites).

### Interactive sequential external image generation

- **Copy Entire Shot** has two modes: Interactive Sequential (default: one image per reply, with NEXT, ACCEPT, RETRY, CORRECT:, STATUS and EXPORT) and Automatic Batch (the earlier all-at-once run). Both are built from saved shot data; no AI request.
- Opening frame: when approved, it is attached as the master composition anchor, not requested and left out of the returned ZIP. Otherwise IMAGE 1 is requested first. The popup shows which applies.
- The popup can ask for all pictures, only those without artwork, or a ticked selection. Image numbers do not move.
- Filenames use the last five characters of the project ID (`b2cae-scene1-shot1-img-2.png`). Names with the earlier longer suffix still import.
- Upload: a numbered file goes to its own frame or none (a repeated or out-of-range number must be resolved). An approved opening frame is only filled by a file that names it, and as a new candidate; the approved picture is not replaced.
- Checked: shot unit and server tests, typecheck, build, and the popup and upload dialog on a copy of a project at four screen sizes. Not checked: the prompts in an external AI chat, and a physical phone.

### Missing and standalone references in external generation

- The entire-shot interactive prompt generates required references that are not approved before the opening frame and keyframes, one at a time, and packages them separately (`<project>-sceneN-shotM-references.zip`). Approved references are attached, never regenerated; unauthored ones are reported.
- **Reference Artwork** has Copy All References Prompt, Copy Missing References Prompt, Upload References and, per reference, Copy interactive prompt. The dialog narrows by type and downloads approved references to attach.
- Reference filenames: `<project>-ref-<type>-<name>-<last five of the reference ID>.png`. A reference's exact plain name also maps. Ambiguous, unknown and other-project files are never guessed.
- Uploads become unapproved candidates. The shot and reference dialogs share one matcher and uploader.
- Missing references close the Artwork & Keyframes step, so the shot prompt and shot upload are also offered in Reference Artwork. The gate itself is unchanged.
- `external-prompt` for a reference now says whether anything was authored; restart the app for it.
- Checked: unit and server tests, typecheck, build, and both flows on a copy of a project. Browser tests for these screens have six failures that also happen on main. Not checked: any prompt in an external AI chat, and a physical phone.

### External generation panel, reference card labels, approved picture preview

- The shot and reference controls are one panel with a card for each.
- The "style unverified" note moved under the reference card's badge; inside it, it squeezed the role label to one letter per line.
- A frame with an approved picture now shows the picture unless a video is in use for it. Unused videos stay under Video versions, where Show on frame and Switch coverage are. A video uploaded while the card is open is still shown.
- Checked on a copy of a project and with unit and browser tests; some browser tests fail the same way on main.

### Entire-shot popup on phones and the shot buttons

- The summary figures are one compact card that scrolls with the popup instead of staying above it.
- The generation mode is a two-part switch in place of radio dots.
- Copy entire shot prompt and Upload Images to This Shot are one shared pair of buttons, used in Artwork Actions and the external generation panel.
- Checked in Chrome at 390 and 320 px and on desktop on a copy of a project, not on a physical phone.
- Prompt copying has a second method for browsers that refuse the clipboard API. Not reproduced or confirmed on an iPhone.

### Upload & Approve All in the batch upload

- The shot and reference upload dialogs can upload, prepare and approve the chosen pictures in one step: references first, then the opening frame, then the keyframes.
- A picture that cannot be approved stays a candidate and its reason is shown beside it. Keyframes sent with an opening frame that was not approved stay candidates.
- The dialog says how many approved pictures will be replaced.
- Checked with unit tests and browser tests at 1280 and 390 px on test projects, not on a physical phone.

### ComfyUI removal, Phase 0: baseline

- Fixed: asking for the external prompt of a reference that does not exist answered 500 instead of 404.
- Five unit tests left behind by the deliberate prompt changes of Prompt Engineering V3 were brought up to date, with the stored prompt fixtures.
- Added `scripts/snapshot-frame-links.mjs` to compare frame and reference links before and after each phase. It works on a temporary copy.
- AGENTS.md no longer allows new ComfyUI work. Nothing has been removed yet. See [the plan](COMFYUI-REMOVAL-PLAN.md).

### ComfyUI removal, Phase 1: move the code that stays

- Picture handling and references moved out of `app/server/imagegen/` into `images/` and `references/`; the revision check moved to `sequence/revision.mjs`. No behaviour change.
- Unit tests unchanged at 1091 passing. Browser results match `main` (16 known failures). Frame links unchanged on a copy of a workspace.

### ComfyUI removal, Phase 2: uploads alone complete the artwork

- Face reference prompts attach the approved character picture. Layer frames now have Upload Image and Copy Prompt.
- New `tests/browser-uploads-only.mjs` (desktop and phone width) passes. Unit tests 1092 pass, 0 fail, 2 skipped. Frame links unchanged on a copy of a workspace.
- Browser suite: the 16 failures seen on main remain. `browser-external-prompts.mjs` failed on a timing race and now waits.

### Browser tests made green

- Restored the Add text button on artwork frame cards (unreachable since the frame panel was removed).
- Updated stale browser tests. All CI tests pass locally: 1092 unit, `browser.mjs`, 76 browser tests. Frame links unchanged.

### ComfyUI removal, Phase 6: clean up

- Removed code that only generation used: seeds, quality presets, method and conditioning selection, time and cost estimates, checkpoint prompt formatting, hand-correction assembly, queued reference batches, and their tests.
- Removed the style rules of the deleted screens, the image generation guide and the old dispatch benchmark notes. Updated AGENTS.md, README.md, ARCHITECTURE.md, WORKFLOW.md, UI-UX.md, AI-PROVIDERS.md, BENCHMARKS.md and ROADMAP.md.
- `grep -rniE "comfy|checkpoint|ip-?adapter|controlnet|animagine" app` now finds only:
  - `export/engine.mjs`, `index.mjs`: "checkpoint" is a progress-timing variable, unrelated to image models.
  - `media-candidates.mjs`, `reference-upload.mjs`: uploads store `checkpoint: null` in the same record shape as older pictures.
  - `creative/schema.mjs`, `references/requirements.mjs`, `shared/image-generation-v2.ts`, `shared/creative-v2.ts`: saved settings and plan fields from older projects are still accepted, so those projects open and save.
  - `shared/model.ts`, `style-compatibility.ts`, `visual-context.ts`, `client/visual-review.tsx`, `client/sequence-production.tsx`: read-only history of pictures made earlier.
  - `shared/reference-prompt.ts`, `animagine-prompt.ts`, `rendering-styles.ts`: prompt and style text. Their output is matched against saved pictures, so it is unchanged.
  - `sequence/visual-spec.mjs`, `shared/prompt-diagnostics.ts`: diagnostic fields of the compiled prompt.
- Phase 7 (acceptance run) was skipped at the user's request: no fresh-project video run, no upgrade and rollback rehearsal by hand, no phone check.
- Checks: typecheck and build passed; unit tests 871, 868 pass, 3 skipped (one needed the stored prompt fixture updated for a reworded diagnostic note, prompt text unchanged); `browser.mjs` and 64 browser tests passed. On a copy of the real workspace both projects open as before and no frame or reference link changed.

### Scene Editor V5, Phase 1: recording reliability

- A recording now belongs to the spoken words, speaker, language, voice and (for Filipino, Cebuano, Taglish) the speech engine. The direction text and the speaking slot are no longer part of it, so editing either keeps the recording. Recordings saved under the earlier key are carried over on first read, with the words they were made for recorded beside them.
- Speech longer than its slot is kept with its true length, marked "Too long", and left out of preview, approval and export until the line, the slot or the recording changes. It is no longer refused.
- A recording made while the cue already has one waits ("New recording waiting") until you use or discard it. The first recording is accepted at once; a waiting one is not generated twice. New endpoints: `audio-accept`, `audio-discard`.
- Every earlier take is listed, not the latest twelve. A take made with a different voice or engine can be kept on purpose ("Keep this recording for this cue"); a take for other words, another speaker, another language or a longer length cannot. After a replan changes a cue id, takes saved under the old id are offered only when the words, speaker and language match.
- The cue card no longer says "Flite local speech" for an uploaded recording.
- Additive storage only: new `sequence_audio_pending` table; existing takes, mixes and caption edits keep working.
- Tests: `tests/audio-takes.test.mjs`, `tests/audio-takes-server.test.mjs`, a browser case in `tests/browser-audio-editor.mjs`. Not verified: real speech engines (Flite missing here), Windows.

### Scene Editor V5, Phase 2: start and export on Windows (first stage)

- New `app/server/platform.mjs`: environment names matched without regard to case on Windows (`Path`, `SystemRoot`), `python` instead of `python3`, a Windows lock folder, `netstat`/`taskkill`/`start` in place of `lsof`/`ps`/`open`, and `taskkill /T` so cancelling an export ends the browser and FFmpeg it started.
- `scripts/start.mjs` now starts, restarts and opens the browser on Windows. On Windows it identifies this checkout's server by the page it serves (there is no `lsof`).
- README Windows note. New non-blocking `windows` job in CI runs typecheck, build and the unit tests on a Windows runner.
- Not verified: anything on a real Windows machine. Codex or Claude launched from WanderHub (npm `.cmd` shims) and Flite are not handled on Windows; the CI job will show what else fails.

### Scene Editor V5, Phase 3: pinned preview and clearer motion controls

- The Scene Editor tabs now sit inside the preview workspace, beside the pinned preview (all three Display Layouts except 12:0, which stays preview-only and unpinned). Scrolling a long Audio or Captions list keeps the picture and its controls in view. At 1366 × 768 the tabs start at about 130 px instead of 1,280 px.
- On a phone the preview is pinned under the app's navigation, compact (picture and controls only), and the tabs follow it; the keyframe list moves below the tabs.
- Camera presets show how they move (a small frame with a moving window on hover, focus and for the chosen preset; static with reduced motion).
- The audio upload is a proper button (the native "Choose File" box is invisible but still the focusable control). The preview placeholder no longer overflows its column.
- Existing layout tests were updated for the new structure. Not done in this phase: moving the motion timeline out of Advanced, caption row layout, real-project check.

### Scene Editor V5, Phase 4: voices and narration

- Narrator voice card at the top of Audio & Effects: voice (grouped Premium, Enhanced, Standard, Flite), pace (60–140%), pause after sentences (Natural, Short, Medium, Long), "Hear a sample" (nothing saved) and Save. It applies to the project's narration; a hint appears when only standard voices are installed.
- macOS: every installed English system voice is offered (novelty voices are hidden) instead of a fixed list of eight; pace uses `say -r`, pauses use `[[slnc]]`, and speech commands inside a script are stripped.
- Windows: a System.Speech adapter driven by PowerShell (voices already installed only, nothing downloaded), with SSML pauses, pace, and word timings from the synthesizer's progress events (stored with the recording for Phase 6). Not run on Windows yet: the Windows CI job runs its real-voice test.
- Pace and pauses are part of what a recording was made with (only when changed from the default, so existing recordings keep matching); an earlier take with other pace or pauses can be kept on purpose.
- Voice comparison: `benchmarks/voices/audition.mjs` and a first run of 96 samples (see BENCHMARKS.md). Piper was not downloaded.
- Not done: a recording interface, delivery directions text, Filipino/Cebuano voices.

### Scene Editor V5, Phase 5: sound levels and a compact Audio tab

- New "Sound levels" group in Audio & Effects: one level for each kind of sound present (narration, character dialogue, ambience, sound effects). Speech 5–120%, beds and effects 0–200%. Saved for the project in `sequence_audio_levels` (additive), applied where shots are compiled, so the preview and the export get the same sound. Each cue's own volume, trim and fades still apply on top; saving a level asks for the affected shots to be reviewed again.
- Groups with no cues are no longer shown as empty rows; one line names what is not planned. "Copy prompts for all cues" copies every cue's audio prompt in the current scope for an outside tool.
- Not done: levels for scene music (it is set in Video Production), a loudness meter, per-scene overrides.

### Scene Editor V5, Phase 6: caption modes and word timing

- Caption style gains **Show words**: Full sentence (as before), Word by word, Karaoke (whole line, spoken word highlighted, highlight colour choosable). Saved with the style at shot, scene or project level; existing styles keep Full sentence.
- Word timing, in order: the voice engine's own word times (Windows system voices) when they spell the cue's text; otherwise an estimate from word length, shown as an estimate in the panel. A cue whose text was edited falls back to the estimate. Mac voices and uploaded recordings have no engine timing, so they use the estimate; no alignment tool was added.
- One drawing function (`drawCaptionAt`) is used by the preview player and the native export, so they cannot differ.
- Not done: manual per-word timing, extra caption animations and performance profiles (Phase 8 of the plan), alignment of Mac or uploaded recordings.

### Scene Editor V5, Phase 7: final verification and documents

- README, ARCHITECTURE, UI-UX, WORKFLOW, ROADMAP and AI-PROVIDERS updated for V5 (BENCHMARKS and PROGRESS were updated in Phases 4–6).
- Verified on the Mac mini (typecheck, build, unit, browser suites) as listed in the PR. Not verified: a run on real Windows, listening to a Premium/Enhanced voice, a rendered export with Word by Word or Karaoke, and the Windows CI job result.

### Fix: phone preview no longer sticks

On phones the Scene Editor preview scrolls with the page at full width; pinned, it covered the editor. Desktop and tablet keep the pinned preview.

### Caption & Style tab

The Scene Editor tab is renamed from "Captions & Caption Styles" to "Caption & Style". A "Show captions for" choice lists caption text and timing for the shot, its scene, or all scenes, grouped by shot; with no shot chosen the scene (or all scenes) shows instead of a prompt. Style editing still applies to the chosen shot, scene or project via Apply to.

### External audio and timeline sync, Phase 1: audio prompts and voice direction

- **Prompts.** One builder (`app/shared/audio-prompt.ts`) writes a prompt for one cue, one scene, selected scenes or the entire project, optionally split at scene boundaries into parts. Global rules and voice profiles appear once per prompt. Each cue lists project time, allocated seconds, silence before it or a planned overlap, voice, emotion, delivery, emphasis, sentence continuity and the approved text verbatim. No phrase or word times are written.
- **Timeline.** `app/server/sequence/audio-plan.mjs` places cues from the shots' planned lengths in timeline order (a saved timeline edit's order and trims are applied when valid), never by adding recording lengths. A dialogue cue with no identified speaker is flagged, not guessed.
- **Voice profiles.** `sequence_voice_delivery` gains `description`, `style`, `emotion` and `pronunciations` (nullable, additive). Per-cue `emotion`, `emphasis` and `delivery` notes live in the new `sequence_cue_direction` table. Both are prompt-only: saving them changes no recording, audio key, pending take or approval.
- **UI.** Audio & Effects: "Voice profiles" and "Prompt for an outside audio tool" cards (scene checklist, length choice, copy buttons, review box); each speech cue has "Voice direction" and its Copy Audio Prompt uses the new cue prompt. "Copy prompts for all cues" is replaced by the project prompt.
- **Not done (later phases):** scene/project upload, audio analysis, alignment, speech recognition, timing correction.

### External audio and timeline sync, Phase 2: recording uploads, analysis, source windows and manual alignment
- **Storage.** `audio_sources` and `audio_source_windows` (created with `CREATE TABLE IF NOT EXISTS`; additive, no migration of existing data). A recording belongs to the **project**, not to a scene: its file sits in the media folder under a random name, like project music, and is never rewritten. Deleting or reordering scenes cannot remove it; the project delete removes it with the project; the startup orphan cleanup now keeps it (and also keeps project music files, which that cleanup did not list before: a project music track was deleted from disk on the next restart, found while auditing this phase and covered by a test of the new guard).
- **Upload.** `POST /api/projects/:id/audio-sources` streams WAV or MP3 (magic-byte check, ffprobe readability, 16 B to 128 MB, same exact file refused twice). Scope is the entire project (file time 0 = 00:00.000) or chosen scenes (file time 0 = the first chosen scene's start). Upload shows progress and can be cancelled.
- **Analysis.** `app/server/audio/source-analysis.mjs`: FFmpeg `silencedetect` (-35 dB, 0.25 s) and `volumedetect`, a 1200-bucket peak outline, and a full-scale clipping flag. Runs in a queue, one at a time, can be repeated, and is marked failed (not stuck) if WanderHub stops while it runs.
- **Windows.** `app/shared/source-windows.ts` holds the rules: a cut is *verified* only when it lies in a detected silence or at the file edge; otherwise the person must listen and confirm it. Suggestions follow the plan, snap to a nearby silence, and never invent a silence inside a sentence that runs across cues. Overlapping windows are refused unless the plan itself overlaps those cues. Saving a window that already feeds a cue and moving its cut stops it counting as applied.
- **Takes.** `POST .../source-apply` cuts each chosen window into its own WAV with FFmpeg (job with progress, cancel and notice) and stores it through the existing take mechanism: the first take is accepted, a later one waits as a pending take and the approved audio is not replaced. The original recording is untouched, no cue plays the same audio twice, and the existing speech-trim guard in the mix route is unchanged.
- **UI.** Audio & Effects: "Upload a whole recording" with waveform, silences, window rows (start, end, play window, snap to silence, listened-and-confirmed), suggest, save, create takes, stop using, analyse again, remove. A recording that cues use cannot be removed.
- **Tests.** Unit: window rules, FFmpeg analysis against synthetic recordings with known timing, upload validation, multi-speaker windows, restart persistence, project delete. Browser: upload, analyse, suggest, save, create a take on desktop and phone widths.
- **Limits.** No speech recognition and no automatic alignment (Phase 3, needs model approval). Timing correction and sync report (Phase 4), caption, preview and export changes (Phase 5). Cut takes are separate files, so the recording's audio is stored twice for cues that use it. Silence detection is a measurement, not proof that words are complete; a cut in speech is only used after the person confirms it. Not verified on real Windows.

### External audio and timeline sync, Phase 3: optional local speech recognition and automatic alignment
- **Status: built and tested with a stand-in recogniser; real-engine accuracy is NOT yet verified.** No model has been downloaded and nothing was installed by this phase. A whisper.cpp binary (`whisper-cli` 1.9.6) was already on this Mac; no model file was found. Accuracy, RAM, speed and Windows behaviour of the real engine are measured only after the model download is approved (see "To verify" below).
- **Recogniser.** `app/server/audio/recognizer.mjs`: whisper.cpp through its `whisper-cli` command, CPU only (`-ng`), `-ojf -ml 1 -sow` for one timed word per segment, English (`en`) and Filipino (`tl`). The audio is converted to 16 kHz mono in a temporary folder; the uploaded file is only read. `WANDERHUB_WHISPER_PATH` and `WANDERHUB_WHISPER_MODEL` point at an existing binary or model. Unsupported project languages are refused with a plain message. Nothing falls back silently to another engine.
- **Model consent.** The model is `ggml-small.bin` (Whisper small, multilingual, about 466 MiB) from `huggingface.co/ggerganov/whisper.cpp`, MIT. It downloads only when the person ticks the box naming the file and size and presses Download model; the request must repeat the file name. The download streams to a `.part` file, shows progress, can be cancelled, is size-checked (450–520 MB) and the partial file is removed on failure. WanderHub never deletes a model file.
- **Alignment.** `app/shared/word-align.ts`: global alignment (match, near-match for close spellings, gaps) of the approved script against the heard words. Misheard, dropped or invented words lower that cue's confidence without moving the other cues; an unheard cue is reported and gets no window; the same line said twice goes to the next cue in script order. Recognition only locates words: a cut is placed in the quiet between words and counts as verified only where FFmpeg also measured silence (the Phase 2 rule). Cuts through speech stay "needs a listen". Windows record `method` (auto or manual) and the share of words matched; moving a cut makes it manual. Re-aligning keeps cues that already play from the recording. Heard words are stored per recording (`audio_source_words`) for the Phase 4 report.
- **Job.** "Align recording to the script": listening, fitting, saving, with progress, cancel and a notice that lists cues not found.
- **UI.** Audio & Effects → Upload a whole recording → a "Place cues by listening (optional)" block (engine found?, consent and download) and "Align to the script by listening" on each recording; windows show "Placed by listening · N% of the words matched".
- **Tests.** Unit: aligner (clean, misheard, dropped, repeated, oversized), recogniser (no engine, consent, bad download size, language), server alignment against a stand-in that hears the synthetic recording exactly where its tones are (known timing; windows contain all speech and none of a neighbour's, with the speakers 1.3 s off the plan). Browser: consent block lists file, source and size and does nothing until ticked; alignment shows how windows were placed. A real-engine test exists but is skipped unless `WANDERHUB_WHISPER_MODEL` is set (macOS).
- **To verify with the real model (needs download approval):** word-timing accuracy against independently known timing, Tagalog/Filipino quality, memory and speed on this Mac, and the same on Windows. sherpa-onnx forced alignment is the fallback to evaluate if whisper word timing is not good enough.
- **Not done:** sync report and timing correction (Phase 4), caption, preview and export integration (Phase 5), Windows validation (Phase 6).

### External audio Phase 3 follow-up: real-engine measurement (whisper.cpp 1.9.6, `ggml-small.bin`, CPU only, macOS Apple Silicon)
- **Model.** `ggml-small.bin`, 487,601,967 bytes, downloaded from huggingface.co/ggerganov/whisper.cpp on the user's explicit approval; its SHA-256 (`1be3a9b2…987b`) matched the value the host publishes.
- **Measured** with six system-voice lines (three voices) placed in a 22.7 s recording at known offsets, truth taken from FFmpeg silence detection on each clip alone: all 62 words heard and all six cues matched; 12.3 s to recognise 22.7 s of audio (0.54x real time, CPU only); peak memory about 0.9 GB.
- **Finding.** Whisper's word times are padded: a cue starts 0.27–0.72 s before the speech and ends up to 0.5 s after it (worst 0.72 s). The gap between neighbouring cues is therefore closed, so the earlier "cut in the gap between words" found no room in 5 of 5 cuts. Fixed: the cut is searched from the start of the earlier cue's last word to the end of the later cue's first word, and taken from the middle of a silence FFmpeg measured there (`cutBetween`). Now 5 of 5 cuts fall in measured silence and none touches true speech; with no such silence the cut is midway and still "needs a listen".
- **Also found.** A novelty voice (macOS "Albert") was mostly not transcribed (28 of 62 words); the test voices are ordinary ones. Whisper hears machine voices unevenly, so a poor match is reported, not hidden.
- **Not measured.** Filipino/Tagalog: macOS has no Filipino voice, and no Tagalog recording was available. Real human recordings and recordings with overlapping speakers. Windows.
- **Tests.** Two gated real-engine tests (`WANDERHUB_WHISPER_MODEL`, macOS): lines heard and placed; cue times within 1 s and every cut in measured silence outside true speech.

### External audio and timeline sync, Phase 4: synchronization report and safe timing correction
- **Report.** `app/shared/sync-report.ts` (pure) and the sheet's `syncReport`: one row per spoken cue with planned time, slot, the recording (or the new take waiting) and the difference, plus a status: no recording, too long, can be shortened, needs a listen, new take waiting, in sync. "Too long" uses the same one-frame (1/24 s) limit as the existing speech-length guard, so the report and the compile block always agree. "Needs a listen" is a window that cuts through speech or a cue where under 70% of the script words matched.
- **Safe fix.** `POST .../fix-timing` shortens a take that runs past its slot only by trimming measured silence at the edges of its window (an 80 ms pad of quiet is kept on each side); it gives up when the silence cannot cover the overrun, so words are never cut. All cuts are made first and stored together: if any cut fails or the result is still too long, nothing changes and no stray file is left. The shortened takes wait as pending takes, so nothing is approved or replaced, and the report is measured again when the job ends.
- **UI.** Audio & Effects → "Synchronization report": counts, "Fix all safe timing issues (N)", "Review next cue to look at", a table of cues (only those to look at by default), jump to a cue.
- **Deliberately not done.** Time stretching: no stretch limit has been tested on real recordings, so none was invented (the plan asked for no fixed 5%). A cue start shift inside its slot: the mix has no start delay, so a late-starting cue is reported as too long or in sync, not moved. Silence trim applies to takes cut from an uploaded recording (where silence is measured); other takes are reported with advice.
- **Tests.** Unit: report rules and trim limits; server: report from a real take, fix by silence only (speech kept), pending not approved, atomic failure, nothing-to-fix refusal. Browser: report, disabled fix, jump to cue.
- **Gap from Phase 3 noted here:** the install card shows file, source, size and licence but not a SHA-256 of the model (none is published to this project); the size range check is the only integrity check.

### External audio and timeline sync, Phase 5: caption words, mouth timing, preview and export checks
- **Caption words.** A take cut from a recording gets caption word times from the words the recogniser heard in its window: the script's own words and spelling with the heard times, used only when every word was heard with identical spelling (`scriptWordTimes`); the cue's caption lines are moved onto those times (`retimeCues`). Otherwise the estimate stays, as before. The times are located by recognition, not independently verified, and the report does not call them verified.
- **Mouth timing.** A dialogue take gets mouth timing from its own audio with the existing phonetic analysis. If that fails the take is still made and the job says so ("Mouth timing could not be made for N cues"); it never blocks. **Not covered by a test**: the project's audio fixture has narration only, so the dialogue path ran no test; it reuses the same function as imported dialogue.
- **Shortened takes** (Phase 4) get their word times and caption lines from the new window as well.
- **Preview and export.** No new playback path: a window take is an ordinary saved take, so the preview's master audio and the export use the same plan. A new acceptance test uploads a multi-speaker recording, aligns it, cuts every cue, approves, previews and exports: the whole recording never plays beside its windows; every caption word has a time at the position it was spoken; the exported audio is as long as the video (within a frame at 30 fps); speech is present in the middle of each cue and quiet in the gaps between them (measured on the exported file). Missing or overlong speech still blocks preview and export with a reason (existing guard, now covered for window takes).
- **Not done / unverified.** Real-recogniser word times (needs the model); motion keyframe changes (nothing in motion depends on audio length except mouth timing); a real Windows run (Phase 6).

### External audio and timeline sync, Phase 6: validation and performance
- **Measured on this Mac (Apple Silicon, macOS, Node 24, CPU only).** `scripts/benchmark-external-audio.mjs` reproduces the synthetic numbers.
  - FFmpeg analysis: 5 min of audio 0.2 s, 20 min 0.4 s, 40 min (96 MB) 0.8 s.
  - Script alignment: 500 words 0.04 s, 2,000 words 0.5 s, 5,000 words 3.1 s, 7,500 words 7.4 s (peak about 780 MB). The limit is 60 million cells (about 7,700 words each side, roughly 50 minutes of speech); a longer recording is refused with "upload it in parts or by scene".
  - Real whisper.cpp `ggml-small.bin`: 22.7 s of audio in 12.3 s (0.54x real time), 5.1 min of audio (1,040 words, 64 cues) in 192 s (0.63x real time), peak about 1.2 GB; all 64 cues placed, mean word match 94.7%. An hour of speech therefore takes about 38 minutes to recognise.
  - Recognition now reports real progress (whisper.cpp `-pp`): the job shows "Listening to the recording (N%)".
- **Existing projects.** New tests: a restart keeps recordings, windows, takes and the report unchanged; a Phase 2 database (without the Phase 3 columns and table) gains them and keeps its windows applied; a project with no recordings is unchanged. Only additive tables and columns were ever added.
- **Windows.** CI has a Windows job (non-blocking). Reading its logs showed the full unit suite there never finishes: `discovery`, `legacy-projects` and `media-candidates` tests stall for about an hour and the job is cancelled, so Windows has had no complete result. This is older than the external-audio work. This phase adds a step that runs only the external-audio tests first (12 files, 3-minute per-test limit, no browser needed) and a 5-minute per-test limit on the full suite so a stall is reported instead of cancelling the job. Their first result is available after the next CI run. The export acceptance test needs Chrome and runs only on Linux and macOS. A manual checklist for a real PC is in `docs/EXTERNAL-AUDIO-WINDOWS-CHECKLIST.md`. Nothing here was run on real Windows by the author.
- **Limits.** Filipino accuracy unmeasured (no Filipino voice or recording). Real human recordings and overlapping speakers unmeasured. Whisper on a long recording uses 1.2 GB and runs in one piece; there is no resume.

### External audio: loop guard for the speech recogniser
- A real Tagalog test (6 FLEURS clips, whisper.cpp small, CPU) showed Whisper getting stuck on one phrase for a long sentence and dropping the rest (clip of 37.6 s: 66% word errors, cue matched 29%). Without a guard, repeated words could also absorb script words that really repeat elsewhere.
- `collapseLoops` (app/shared/word-align.ts) keeps a phrase repeated 3+ times in a row (a single word 5+ times) once, unless the script itself repeats it. Cues within 1 s of a loop have their match confidence capped at 50%, so they show as "matched the script poorly" and need a listen. Verified on the real looping clip: 24 heard words became 16 with one loop reported.
- Tagalog on read speech: 16–23% word errors on typical clips, all 6 cues placed on a joined recording, all 5 cuts in measured silence and none touching speech. Cue ends came out early by up to 2.4 s (Whisper trims last words), which only shortens windows. Human conversation, noise and the user's own voice remain unmeasured.
## Unified Import & Export V1 — Phase 0 baseline (2026-12-17)

- **Status: baseline prepared; Phase 0 visual gate BLOCKED, not complete.** Implementation is authorized, with one phase at a time and no merge without approval. Baseline main is `affe6ad`; branch `feature/import-export-v1-phase-0` is in `/tmp/wanderhub-import-export-v1` because the original checkout's Git metadata is read-only. Existing user image/screenshot edits were left untouched.
- Added `ROADMAP-IMPORT-EXPORT-V1.md`: visible requirements, complete persistent-module scope, preservation/recovery/portability contracts and a **proposed** Phases 0–9 mapping. The original approved phase text was not recovered, so the mapping is not claimed to reproduce it.
- Added `docs/design/import-export-v1/BASELINE.md`, `persistence-sources.json` (112 static source-defined table candidates, including migration/retired tables), `ACCEPTANCE.md` and `index.html`. The HTML is an interactive responsive **source review viewer**, not the requested approved-source product prototype.
- Complete backup needs global/retained media, Audio Production/voice versions/consent, Series, Story DNA/media, histories/approvals/progress, jobs/notices/settings and browser-held titles/presets/drafts as well as Projects and Discovery. Runtime schema/files/browser reconciliation, dependency mapping and secret/model scope remain future implementation work.
- **Blocker:** approved illustration `image(20261216-222640).webp` was found by metadata, but pixels were unavailable and its authorized download failed with DNS. The original interactive references/full roadmap were not recovered. Product prototypes and source/candidate screenshot comparisons remain unfinished. No independent redesign or fabricated visual acceptance was substituted.
- No application code, production data, renderer, models or installed software changed. No provider requests, live media generation or video output. Verified source locations, documentation links, script syntax and whitespace. Headless browser checks were blocked at Chrome launch; see the acceptance report; macOS/Windows runtime transfer and native HyperFrames acceptance remain unverified. Stop here for Phase 0 review/source recovery; do not start Phase 1.

## Unified Import & Export V1 — supplied design references (2026-12-17)

- The user supplied the landing-panel and reusable-popup screenshots. These resolve the visual direction and exact labels: Export/Import Projects, Export/Import Stories, Export/Import Backup. The original full phase roadmap is still unrecovered.
- Replaced the source viewer with the source-based responsive interactive prototype in `docs/design/import-export-v1/index.html`, `prototype.css` and `prototype.js`. Three transfer sections, six entry buttons, one native dialog, All/Select Specific, search, filtered Select All, sample thumbnails, counts, reset, dependency note and keyboard focus return. History stays a disclosure row. All six contexts use sample data and explicitly perform no real transfer.
- Source appearance: dark background/panel, outline cards and controls, white confirmation, circular choices, film/book/database/history icons, source text and hierarchy. The shown Projects popup begins with the two selected projects from the reference. Narrow layouts reflow; these adaptations need human acceptance.
- Verification: JavaScript syntax, six exact entry labels, single-dialog/three-section structure, local links and diff whitespace passed. Browser screenshots, responsive interaction execution and pixel comparison remain unverified: shell Chrome launch is blocked; in-app browser policy disallows local-file URLs. No bypass attempted. Source image bytes could not be materialized, so no source image hashes are asserted.
- This design-only branch changes no runtime application code and produces no video. Phase 1 foundation work is isolated on `feature/import-export-v1-phase-1`; no later implementation phase or merge is authorized by these artifacts.

## Unified Import & Export V1 — Phase 1 transfer foundation (2026-12-17)

- User authorized continuing with “proceed”; runtime foundation is isolated on `feature/import-export-v1-phase-1`. Includes the subsequent supplied-design prototype baseline. No merge to main and no Phase 2 export/import work.
- Added `app/server/transfers/{registry,package,inspection}.mjs`: explicit module/table/file/browser coverage, bounded portable manifest validation, dependency closure primitive, and metadata inspection through existing global jobs/notices/progress/cancellation. Added only `transfer_reports` persistence and inspect/report API routes in `app/server/index.mjs`.
- A completed inspection is explicitly not backup-ready: coherent snapshots, semantic JSON dependencies, checksum verification, archive payloads, approval/fingerprint remapping and browser value capture remain later work. Unknown tables/files/keys and credential/model/recovery policy decisions are visible blockers. No content/secret/model file is read by inspection.
- Verification: 9 targeted tests passed, including actual initialized schema and dispatch through a stand-in HTTP transport; typecheck, syntax and diff whitespace passed. Live network attempt blocked by `listen EPERM`; no real-network, browser, Windows, round-trip backup or restored-video acceptance claimed. Details in `docs/IMPORT-EXPORT-V1-PHASE-1.md`.
- Actual output: code, persisted fixture inspection reports and sample-only design reference; no real package or video. No provider calls, AI/image generation, installations or production workspace changes. Stop at this phase boundary for review.

## Import & Export V1 — Phase 2 project export (2026-12-17)

- User now authorizes all remaining phases back to back, with final merge approval after completion. No intermediate merge is authorized.
- Added framed, streaming .wanderhub packages, bounded manifest/header validation, SHA-256 verification, consistent SQLite snapshot collection, project-owned histories and embedded identity dependency closure, copied media and captured per-project browser titles/drafts. Unknown schema and missing required files fail rather than silently producing an incomplete package. Cross-project dependencies require explicit project selection.
- Shared persistent jobs/notices provide stages, cancel and download history; other workspace mutations are guarded during transfer. Model/software binaries, credentials, working renders and nested prior backup packages are explicitly disclosed exclusions. No image generation or provider calls.
- Targeted export/corruption test passed: selected project isolation, original media bytes, browser-key scope and checksum rejection. Phase 1 targeted checks remain passing.

## Import & Export V1 — Phase 3 project import (2026-12-17)

- Added bounded streaming upload/checksum inspection before selection, strict schema/value/identity validation, stable-ID merge import, conflict refusal preserving existing content, and identical reimport without duplicates. Browser state returns as a separate validated capture for explicit client application. No automatic approval or ID remapping.
- Safety database copy, file-promotion journal, deferred-FK SQLite transaction, commit receipt and startup journal recovery protect original content. Staged records/files are checked again before use; missing media and changed existing media block import. Interrupted work does not restart automatically.
- Project export/import fixture and initialized dispatch tests passed: original IDs/media, selected scope, duplicate handling, existing-content protection and checksum failure. Native restored-video acceptance remains Phase 9.

## Import & Export V1 — Phase 4 Story Discovery (2026-12-17)

- Enabled the shared verified package flow for conversations/messages/research, saved stories, Story DNA profiles/references/revisions, reference media and relevant analysis/transcript caches. Original identities and embedded sources/usage/routing data are preserved. Saved stories can retain a deleted conversation reference, matching the existing library contract.
- Targeted Discovery round trip passed for an orphan saved story and Story DNA audio reference with exact media bytes and authored text; project round trips remain passing.

## Import & Export V1 — Phase 5 complete workspace backup (2026-12-17)

- Enabled All/selected-module workspace exports with ten registered module groups, global/retained/unlinked media, all persisted module records, browser settings/drafts and explicit exclusions. Unknown/non-portable persistent content blocks a completeness claim. Catalog exposes actual Projects, Discovery records and all module groups for the shared popup.
- Complete-backup fixture passed for global approved voice metadata, retained and unlinked media, browser draft/preferences and explicit credential/model exclusion; existing project/Discovery round trips remain passing. Installed software and models are not removed or opened.

## Import & Export V1 — Phase 6 restore and recovery (2026-12-17)

- Added a non-writing import review job, selected-module merge and explicit confirmed complete replacement. Full restore retains the pre-import SQLite snapshot and copies original persistent media into a safety folder, promotes incoming files, commits records with deferred FK validation, records a commit marker and requires a server restart before production changes continue.
- File/database failure recovery and startup journal handling retain committed data and roll back uncommitted file promotion. Current transfer progress survives workspace record replacement. Existing-content conflicts block selective merge; full replacement is a separate reviewed choice.
- 15 targeted checks passed, including complete replacement, saved source IDs/media, safety originals, restart gate and an injected post-file-promotion failure restoring original destination bytes. Live native render and Windows execution remain unverified.

## Import & Export V1 — Phase 7 Settings UI (2026-12-17)

- Added Settings → Import & Export with the supplied three-section/six-button hierarchy, line icons, outline cards, compact spacing, shared All/Select Specific popup, search, filtered Select All, selection counts, Reset, dependency messaging and History disclosure. Import inspects a real package before selection and reviews conflicts/replacement before writing. Global Jobs/notices persist operations; export results download from History.
- All Projects/Stories/Backup buttons use one popup component. No runtime sample data. Browser captures are scoped and imported separately: matching replacement preserves unrelated projects, full restore keeps a browser safety copy, and quota failures recover prior browser values while reporting the failure.
- Typecheck and production build passed; browser preference tests and transfer round trips passed. Native browser interaction/screenshots remain blocked in this session, so rendered spacing/pixel comparison, actual keyboard behavior and real Windows UI acceptance are not claimed.

## Import & Export V1 — Phase 8 integrity and portability (2026-12-17)

- Hardened bounded dependency scanning, explicit-own table lookup, record/PK/MIME validation, filename identity selection and staged-media matching. Journal writes are synced before promotion; exclusive hard-link promotion records inode ownership so failure rollback cannot delete a different concurrently-created target. Missing prior downloadable packages report unavailable rather than pretending to survive backup recursion.
- Corrected All on a selected-module package to merge its available modules, never replace unrelated workspace data. Added a dedicated portable-transfer test step before other Linux/Windows CI suites. Real Windows execution remains pending.
- Integrity checks cover framing/truncation/header limits, active MIME, prototype-like unknown tables, committed/uncommitted recovery markers and concurrent-file ownership. Existing import/export/browser round trips pass, including selected-module import preserving another project. See `docs/IMPORT-EXPORT-V1-PLATFORMS.md` for remaining platform acceptance.

## Import & Export V1 — Phase 9 production continuation and final evidence (2026-12-17)

- All implementation phases are prepared on sequential branches for an ordered merge review; nothing has been merged. Added final acceptance and operating limits, the Linux/Windows targeted CI checks, browser interaction/candidate screenshot capture, and a gated native restored-video/ffprobe check.
- Local checks: 23 targeted tests pass, typecheck/syntax/whitespace and production build pass. Exact creative/frame/shot/scene/composition approval data and reviewed preview versions survive portable project import; pinned retired/successor voice versions, consent/source metadata and pending/held/historical narration rows are preserved.
- Native output attempt: the restored project reaches export, but HyperFrames fails because Chromium cannot be used in this restricted session. No local MP4 is claimed. Browser screenshots/interaction and real Windows execution remain unverified. CI configuration is not a substitute for actual CI results.
- Actual artifacts: code, source-based design prototype, validated fixture packages and acceptance documentation. No production data, providers, image engines, installed models/software or Wander Studio were changed. Final merge requires the user's explicit approval after reviewing the ordered PR set and these remaining acceptance gates.


### Import & Export V1 — review fixes (2026-12-17)

Implemented the eight findings from the review of main `b8faa67` on `fix/import-export-review`; not merged. Required media is validated during package inspection, preview/import revalidation and before full restore touches content. A portable additive retained-file registry preserves restored unlinked media through restart; earlier V1 backups without that registry remain restorable. Transfer journals recover before startup cleanup. Request write leases prevent a transfer from racing earlier body reads/uploads; shared voice references no longer pull unrelated generated speech into a selected-project export.

Browser quota rollback clears modified values before recovering originals and reports incomplete recovery accurately. Imported draft keys invalidate the planner cache without deleting stored drafts, with an explicit app reload action for other saved preferences. Browser-only workspace modules can export/import without database roots. Uploads reserve a visible cancellable job before bytes are sent, retain cancellation through verification, and expire abandoned reservations. Existing direct upload callers remain supported.

Validation: 40 targeted transfer, regression, planner-stash and server-shutdown checks passed, including 12 new regression cases. Typecheck and production build passed (existing large-bundle advisory). The desktop/mobile browser acceptance attempt could not launch Chrome: it exited with SIGABRT in this environment, so no visual acceptance is claimed. Native video and real Windows acceptance remain open; no paid/provider/model operation or production workspace mutation was performed. New regressions are included in Linux and Windows portable-transfer CI steps. See `docs/IMPORT-EXPORT-V1-REVIEW-FIXES.md`.

## Security & Stability V1 — Phase 0 partial audit

- Baseline/main independently checked at `3a8fe54ae51bf793d315e41f3674ae401dfbf424` (PR #306). No open PRs or published post-baseline patch branch found after fetching branch refs. Earlier checkout is clean and untouched; audit is isolated in `/workspace/wanderhub-security-stability-v1`, branch `feature/security-stability-v1`.
- Blocker: the referenced `WanderHub code review.txt` is not attached or available in accessible workspace files. The reportedly unpushed patch is also unavailable. Original findings 1–14 cannot be classified or marked resolved without their text. Release 1 implementation phases have not begun; Release 2 is not authorized yet.
- Added `docs/roadmaps/ROADMAP-SECURITY-STABILITY-V1.md` with evidence inventory, independently reproduced findings, known existing transfer protections, release gates and explicit unverified areas. No application source, data, dependency versions, installed engines or models changed.
- Confirmed in temporary fixtures: malformed URL kills an isolated server child with ERR_INVALID_URL; generic deletion can remove an approved library entry and clear another project's scene reference; a dependency-conflict deletion instead returns 500 and rolls back; corrupt draft JSON makes global state return 500; portable-record validation accepts a synthetic runtime engine-folder setting. No interpreter/model/provider execution was used in these probes.
- Baselines: npm ci, typecheck and build passed (existing bundle advisory); npm audit reports one Critical package, Vite, with a non-major fix available. Focused transfer/integrity/recovery/remote-access baseline: 66 passed, 0 failed. The complete configured npm test run is still in progress and already has voice/engine failures; no final aggregate or six-failure-baseline assumption is made.
- No commit/PR/merge or security-fix completion claimed. Resume Phase 0 after receiving the original review (and patch/branch if available), reconcile current full-suite output, then proceed sequentially through the authorized Release 1 phases with validation.

## Security & Stability V1 — supplied patch review

Reviewed the five-commit Claude patch against fetched main `3a8fe54`, applying it only to `/workspace/wanderhub-patch-review` (detached worktree). Clean application and whitespace check; no initiative application files changed, no commit/PR/merge. Details: `docs/roadmaps/SECURITY-STABILITY-V1-PATCH-REVIEW.md`.

Verified 26 supplied server tests, 112 existing API/remote-access/heavy-lock/transfer regressions and five Chromium browser tests pass; typecheck/build pass, npm audit reports zero vulnerabilities after the patch dependency update. Actual macOS/Windows and complete regression certification are not claimed. Independent temporary probes confirm generic deletion still deletes an unused approved Library item and clears a direct scene reference in another project; session-cookie replay remains accepted after the documented 30-day lifetime. The patch also lacks the requested local engine-authorization boundary. No real engines/providers/models or production data used. The original numbered review is still needed for the exact 14-finding matrix. This is review evidence, not Release 1 completion.

## Security & Stability V1 — patch review follow-ups implemented

On `feature/security-stability-v1`, reused the supplied Claude patch and fixed all four independently reported follow-ups. Generic asset deletion no longer recursively deletes consumers: approved Library items are protected, other scenes/projects receive actionable 409 conflicts, and unknown asset consumers fail closed. Added transactional failure/byte-preservation tests. Remote cookies now have unique signed, host-bound sessions and server-enforced expiry. Newly detected, legacy-settings and environment engine folders require explicit authorization through the existing local Engine card; remote/proxy configuration, discovery and installation are refused. Authorization is machine-local and cannot be imported.

Modified the relevant server routes, remote-access helper, voice-engine and Engine card, portable transfer settings, creative state isolation/scoping, lock guard, proxy/dependency configuration and tests. Added portable security CI for Linux/macOS/Windows, a real cross-process lock/crash-recovery test and reproducible synthetic state benchmark. Claude attribution is retained. See `docs/roadmaps/SECURITY-STABILITY-V1-FIXES.md` for behavior changes, limitations and evidence.

Verified: 59 targeted server/API/engine tests pass; 114 transfer/security/lock/remote tests pass (sets overlap); eight Chromium browser checks pass, including 390px/1280px local authorization without worker execution. Typecheck/build pass with the existing bundle advisory; npm audit reports zero vulnerabilities. Synthetic selected-project state response at 500 projects decreases from 17,931,235 to 351,465 bytes; timing/RSS measurements are Cloud observations with background regression activity, not Mac mini benchmarks. Full unit run is in progress; no final full-suite or native Mac/Windows acceptance claimed. No real engine/model/provider use, paid calls, production workspace mutation or merge. The exact original 14-finding matrix still requires the original review text; Release 2 remains unstarted.

CI setup correction: the new isolated Linux security job lacked FFmpeg needed by the existing remote upload/approval test (46/47 passed), and GitHub rejected the macOS 14 runner configuration. Added explicit FFmpeg setup per OS and switched the new security matrix to macOS 15 with native platform reporting. No assertion or required job was weakened; rerun results pending.

Final local verification for the patch follow-ups: complete unit suite **1,523 passed, 0 failed, 0 cancelled, 5 legitimate native/model skips** (1,528 total), using Chromium for local HyperFrames/media checks and four test-file workers. Skips: two real whisper/macOS-model checks, two installed macOS voice checks, one Windows-only voice check. Eight targeted browser checks, typecheck/build and zero-advisory dependency audit passed. Corrected required security CI passes **47/47 on Ubuntu and 47/47 on Windows** at application commit `ec680b9`; macOS 15 is queued. These do not establish real MLX/M1 performance or complete browser/Release 1 acceptance. Draft PR #307 is open and linked; no merge or Release 2 work.

## PR #307 — credential redaction and current-schema plan isolation follow-up

Fixed the two review gaps on `feature/security-stability-v1`. Claude SDK/Error failure details now use `safeProviderDetail` before either logging or constructing the returned provider error. Added synthetic Anthropic/OpenAI/GitHub credential cases covering SDK errors, result text and Error objects; provider status, rate-limit handling and ordinary error descriptions remain covered. Made the home-path test independent of the host's HOME environment so it runs on Windows too.

Added `app/server/creative/readable-plan.mjs`, a deterministic, read-only structural guard for saved versioned plans and prior approved baselines, called before staged-state evaluation or returning the document. It checks core scene/profile collections and known container/scalar types without normalizing content or enforcing artistic/timing approval. Malformed data goes through existing per-project unreadable handling; strict complete restore rejects it and rolls back. Original draft bytes, approvals, versions and historical receipts are preserved. Updated the old state-scoping fixture to include real required plan collections.

Verification: 133 creative/provider/staged regression checks pass; 141 transfer/security/provider checks pass (sets overlap). Five Chromium browser checks pass, including the exact `schemaVersion:2, scenes:5` failure, recovery notice, absence of browser errors and navigation to a healthy project. Typecheck/build and diff whitespace check pass; existing bundle advisory remains. The prior 1,523-pass full suite predates these follow-ups and is not claimed as re-run at this revision. Added the new read-safety/provider suites to the existing required Linux/macOS/Windows security matrix; fresh CI pending. No provider calls, generation, model downloads, production-data changes or merge.

## PR #307 — complete nested contracts, dotenv parity and Windows cleanup

Addressed the next three review findings on `feature/security-stability-v1`. The earlier read guard incorrectly treated required nested fields as optional. Replaced it with explicit read-only contracts for Draft, scene, production, shot and their visual/motion/action structures. Known optional extensions stay optional; unknown additive fields are retained. Preserved the existing historical repair workflow for a missing derived full-frame hint and partial authored action-detail maps. No normalization, approved-data mutation or creative/timing acceptance rules were added.

Vite now uses the same root `.env` loader and validated port resolver as the backend, retaining exported-environment precedence. Added an isolated temporary-root test for dotenv-only ports, exported overrides, defaults and invalid ports, and a type declaration for the shared JavaScript helper. Added the proxy suite to required portable security CI. The malformed-request fixture now waits for child `close` after termination, with bounded escalation, before removing its SQLite workspace; deletion has bounded Windows filesystem retries.

Validation so far: 160 creative/security/staged checks passed, including 192 required-field deletion/type cases; 33 overlapping focused checks passed; eight Chromium browser checks passed, including missing dialogue/source IDs and incomplete shots with healthy-project navigation and unchanged saved bytes. Typecheck, build (existing bundle advisory) and whitespace check pass. Complete local unit suite and updated Windows CI are pending; no fresh full-suite/native pass is claimed yet. No production data, real AI generation, models, provider requests or merge.

Final verification for application commit `e12d725`: complete local suite **1,552 tests, 1,547 passed, 0 failed, 0 cancelled, 5 legitimate native/model skips**, in 383.78 seconds with installed Chromium and four file workers. Eight targeted Chromium browser checks pass. Re-running the original review probes confirms all three malformed-plan cases now return unreadable recovery states with no browser errors. Required security CI passes **70/70 on Ubuntu and 70/70 on native Windows x64**, including the malformed-request cleanup and real dotenv proxy tests. macOS/full CI remain pending. Typecheck/build and whitespace checks pass. PR #307 remains unmerged; these are completed fixes for the three latest findings, not certification of the missing original 14-finding matrix or Release 2.

## PR #307 — saved-configuration isolation and test-server restart cleanup

Added read-only configuration contracts to the existing saved-plan safety module. Both full reads and lightweight summaries now reject malformed core settings, source records, detail fields and optional nested preferences before they reach React. Strict workspace restore uses the same boundary and rolls back malformed incoming configuration. No source IDs, approved settings, versions, receipts or serialized configuration bytes are rewritten. Compatibility coverage preserves older omitted optional settings, partial generation preferences, historical custom looks/source IDs/URLs and the existing retired-setting behavior.

Regression coverage includes numeric sources and production-format values, missing core collections, malformed nested settings, healthy-project navigation, all four state read scopes, unchanged stored approvals/bytes and complete-restore rollback. Targeted results: 266 creative/transfer/security checks and ten browser checks passed, plus typecheck/build (existing bundle advisory). Test sets overlap; these are not a new full-suite total.

Also diagnosed the broad Linux CI hang: the shared fixture restart opened a new HTTP server without closing the old one. A controlled reproduction retained a listening server after the assertions finished. Fixed the helper to close an existing server before restart; explicit stop-then-restart remains supported. Added a lifecycle test proving old SSE connections close and project data survives. The previously hanging engine setup and dialogue suites now finish naturally: 13 checks pass without forced exit. Required portable security command also finishes naturally: 84 passed, no failures/skips. Removed forced exit from that CI job rather than masking the leak.

Complete natural-exit local suite and current CI are pending. Prior broad Windows CI had additional failures/timeouts, and macOS jobs were not assigned runners due to hosted ARM capacity; these are not certified resolved by this configuration fix. No merge or Release 2 work, real generation, paid provider request, model download or production-data mutation.


Final verification at application/test revision `44b4cb9`: the complete local suite finishes **without forced exit**, with **1,566 total; 1,561 passed; 0 failed; 0 cancelled; 5 legitimate native/model skips**, in 333.46 seconds. Command: `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-concurrency=4 --test-timeout=120000 tests/*.test.mjs`. The skips are the same two real whisper/macOS-model checks, two installed-macOS-voice checks and one Windows-only voice check on Linux. Ten targeted Chromium browser checks, typecheck/build and whitespace validation pass. Required security CI at this revision passes **84/84 on Ubuntu and 84/84 on Windows x64 without forced exit**. macOS and broader existing CI remain pending; earlier broad Windows failures are not claimed resolved. These results verify the saved-configuration fix and natural fixture shutdown, not the missing original 14-finding matrix or full Release 1 acceptance. PR #307 remains unmerged; Release 2 has not begun.

## PR #307 — investigation of failed full CI

Inspected workflow 50156971566 and reproduced failures using both the CI Chromium build and the system browser; compared built main `3a8fe54`. Full CI units actually pass (1,560 passed, six skips); the failing verify step contains 11 browser failures. Five media timeouts share absent H.264/AAC decoding in the CI browser; representative failures reproduce on main, while all five pass with a codec-capable browser. Two Story DNA cases race the asynchronous profile refresh; a 350ms diagnostic delay reproduces the exact count failure on main and PR. Three parity failures compare different grayscale conversions; identical RGB conversion passes existing 24 fps thresholds and brings captioned-film samples within their existing threshold. The 320px audio OUTPUT overflow did not reproduce locally, including its exact CI-browser case, and remains unclassified.

Unchanged local targeted run: 17 passed. Actual Windows logs confirm Unix shell stand-ins, open SQLite file cleanup and a platform-specific discovery assertion, followed by job timeout; no broad Windows pass claimed. macOS annotations confirm runner acquisition/capacity cancellation before any step. Details, reproduction limits and focused remediation: `docs/roadmaps/SECURITY-STABILITY-V1-CI-INVESTIGATION.md`. Application code and committed test assertions remain unchanged. Merge recommendation remains hold; no merge, native model execution or Release 2 work.

## Unified Audio Intelligence V1 — Phase 2

Implemented the VoiceStudio model install/status/cancel/remove flow, explicit local confirmation and license acknowledgment, persistent catalog snapshots, model/profile provenance for new voice versions, and optional VoiceStudio clone samples and narration. Existing Zonos, approved voice versions, pending-take review and production history remain in place. See `docs/audits/UNIFIED-AUDIO-PHASE-2.md` for upstream API evidence, files, limitations and risks.

Verification: full local suite **1,581 passed, 0 failed, 5 platform-dependent skips** (1,586 total); targeted Phase 2 plus transfer tests **14 passed**; typecheck, build and diff check pass. The build retains the existing large-bundle advisory. No live VoiceStudio, model download, real inference, voice quality, macOS/Windows hardware or physical performance validation was performed. Phase 3 has not started; this branch awaits Phase 2 review and is not merged.
## Unified Audio Intelligence V1 — Phase 4

Reorganized Audio Production into Overview, My Voices, Voice Cloning, Narration, Audio Intelligence, and Engines. Engines now contains Voice Generation, Speech Recognition, Dependencies, and Storage. The recognition catalog has All, Installed, Available, Compatible, Incompatible, and Benchmark required filters. Host facts, detected tools, known installation sizes, and workspace free disk space are presented using existing read-only APIs. Existing operation confirmations, global jobs, waveform/audio analysis, script-matching review, voice approval, and backup rules are retained.

Added responsive desktop, tablet, and mobile HTML design references with interactive example filters and confirmation. Whisper managed models can now relocate to a new local or external-volume folder through a plan-bound local confirmation, checksum verification, exclusive destination claim, and transactional registry switch. The storage path remains machine-local and is excluded from portable settings. VoiceStudio-owned storage relocation and safe shared-cache cleanup remain unsupported; the UI does not present fake controls. See `docs/audits/UNIFIED-AUDIO-PHASE-4.md` and `docs/audio/STORAGE-MANAGEMENT.md`.

Validation: `npm run typecheck`, `npm run build`, and the Audio Production Chromium regression at desktop/tablet/phone widths pass. `git diff --check` passes. The build retains the Vite large-chunk advisory. Full browser/unit CI and Phase 5A validation remain outstanding. No real models were downloaded, no inference or hardware benchmark performed. Awaiting Phase 4 review; Phase 5A has not started.

## Unified Audio Intelligence V1 — Phase 5A review and findings

Reviewed the Phase 1–4 engine-management, recognition, VoiceStudio, resource, storage-relocation, approval, and backup/restore paths. No confirmed critical or high-severity security issue was found in the audited scope; `npm audit` reports zero vulnerabilities. Fixed Phase 4 browser-test selectors and the recognition-install confirmation fixture, made Codex CLI path discovery deterministic for cross-platform tests, corrected a Windows path assertion, and closed an SQLite fixture before cleanup. See `docs/audits/UNIFIED-AUDIO-FINAL-REVIEW.md`.


Phase 5A review findings: Typecheck/build pass (existing 1.30 MB entry-chunk warning); dependency audit has zero advisories; 41 targeted engine/model/recognition/VoiceStudio/alignment/resource tests pass; 39 Audio Production browser checks pass with one expected missing-macOS-voice skip; Story DNA's explicit install confirmation now passes at desktop and mobile; three native export acceptance tests pass with Chromium configured. The full local unit run reported 1,576 passes, 3 missing-Chromium environment failures, and 17 platform/environment skips; the three failed tests passed when rerun with Chromium explicitly configured. The full browser run had 208 passes, 10 failures and one expected skip before the Story DNA correction. All remaining video playback and preview/export parity failures were reproduced on a clean, built latest-main checkout with the same Playwright Chromium and FFmpeg, proving they predate this feature branch. The refreshed Ubuntu, macOS 15, and Windows 2025 security regression jobs pass. The verify CI job remains red on inherited browser failures; the full Windows job is pending. Phase 5A acceptance is blocked by those baseline failures; PR #308 remains draft and must not be merged. See `docs/audits/UNIFIED-AUDIO-FINAL-REVIEW.md`.

No real model download/inference, physical machine validation, merge, or Phase 5B work.

## Intelligent Motion & Visual Effects V1 — Phase 2

Added optional SAM 2.1 checkpoint management, project-scoped image segmentation, point-prompt mask refinement, and video-predictor propagation across ordered saved visual states. New masks are preserved as separate assets and remain pending review; every tracked mask must be approved before the time-indexed subject mask can drive a deterministic visual effect. Phase 2 reuses the verified installer, local authorization, shared heavy-work resource lease, and safe managed uninstall behavior. The permanent model catalog survives uninstall. See `docs/audits/INTELLIGENT-MOTION-VFX-PHASE-2.md`.

Validation is limited to fixture-based lifecycle, tracking, mask review, transfer, renderer-input and engine-manager tests, plus typecheck/build/whitespace checks. No SAM runtime or checkpoint was installed, no inference was run, and no physical hardware was available. Full uploaded-video frame extraction/tracking and browser/physical validation remain Phase 3 work. Phase 3 has not started; this branch remains unmerged.
## Vercel UI Preview Mode V1 — Phase 1 (2026-12-18)

- Added a dedicated static preview build (`npm run build:preview`) that reuses the real React frontend while avoiding the local `.env` loader and API proxy. The preview build is isolated in `dist-preview/` and excluded from Git.
- Added browser-only synthetic demo state/API, safe project creation/edit/delete, demo persistence and Reset Demo Data. Preview mode blocks all API uploads and external requests, replaces the event stream with a local stub, and displays a persistent simulation banner with branch, commit and PR metadata.
- Added browser integration/security coverage for mobile rendering, navigation, project creation, reset, blocked API XHR and external fetch; documented the preview boundary in `docs/deployment/VERCEL-UI-PREVIEW.md`.
- Validation: `npm run typecheck`, `npm run build`, `npm run test:preview`, and `git diff --check` pass. The production and preview builds retain Vite's existing large JavaScript chunk advisory (~1.34 MB minified / ~403 KB gzip). No Vercel project, deployment, authentication setting, paid service, backend, inference dependency, or model download was created or used.
- Phase 1 is complete and awaits review. Phase 2 (Vercel Authentication for All Deployments, project setup, automatic PR previews, and protected deployment validation) has not started; merge to main was not performed.
## WanderHub Vercel UI Preview V1 — Phase 2 status (2026-12-18)

- Created the `wanderhub-preview` Vercel project in team Wanderer (`wanderer19`) and linked the repository. Vercel Authentication is verified for **all deployments**. Settings use Node 24, `npm ci`, `npm run build:preview`, and static output `dist-preview/`.
- Team plan is Hobby. No paid service or billing setting was changed. The project has no ready deployment; its default Vercel domain aliases exist and remain protected by Vercel Authentication.
- Pushed commits `318aad8` and `4120c73` on `feature/vercel-ui-preview` and opened draft PR [#310](https://github.com/jeromeongcz/wanderhub/pull/310). The first branch build was incorrectly classified as Production and was canceled before completion. Automatic deployments are disabled again.
- Blocker: the Vercel project’s Production Branch must be set to `main` in **Settings → Git → Production Branch**. The available Vercel project API tool does not expose that setting, and the cloud browser could not initialize. After `main` is set, automatic PR previews can be re-enabled and verified as Preview before resuming. No merge performed.

### Phase 2 correction and resumed validation

- The user confirmed with a dashboard screenshot that Production already tracks `main` under Settings → Environments → Production → Branch Tracking. The previous Git-settings blocker diagnosis was incorrect; the cause of the initial Production classification remains unconfirmed.
- Re-enabled automatic previews and requested an explicit Preview deployment (`staging` in Vercel's API). Automatic feature-branch deployment and access protection remain under validation. No merge performed.

### Protected automatic preview verified

- Git push `25b8a9a` automatically created READY deployment `dpl_9gD7g65Bb3UkT86rRbkQV8YUEhT8` with the normal Preview target and feature-branch alias. Unauthenticated HTTP returns 302 to Vercel sign-in. Authenticated HTML/JavaScript fetches returned 200 and confirmed branch, SHA, PR 310 and simulation banner metadata.
- Vercel Authentication remains enabled for all deployments. No billing changes or merge. Local browser interactions were tested in Phase 1; deployed browser/visual acceptance remains outstanding.

## Production settings clarity and engine access

- Consolidated access to existing voice generation, Whisper recognition and SAM 2.1 model managers under Settings → Production. Purpose cards explain narration/dialogue, transcription/caption timestamps, and subject segmentation/tracking. Overview links switch local tabs instead of taking users to Audio Production. Existing Audio Production entry points remain available.
- Added preview-only catalog fixtures copied from the pinned Whisper and SAM 2 metadata. These show available entries without claiming installations, runtime availability or hardware compatibility. Preview runtime/download actions remain unavailable. Replaced the misleading preview host-loading message with an explicit unavailable explanation.
- Validation: typecheck, production build, preview build and browser regression pass. Added mobile coverage proving navigation stays in Settings, all eight recognition entries and three SAM 2 entries appear, and preview downloads/runtime checks are disabled. Inspected mobile overview screenshot. Build retains the existing large bundle advisory. No model downloads, inference, data migrations or merge.

### SAM 2 model lifecycle labels and host tools

- SAM 2 now names checkpoint actions Download & install, Delete installed files, and Download & reinstall after removal. Descriptions and the delete confirmation explain that only managed checkpoint files are removed; catalog entries, masks, tracking results, effects, projects and approvals remain. Added pinned manual runtime installation guidance; web preview runtime and download actions remain unavailable.
- Source inspection confirmed the host's resource list reports voice engines and recognition only. Renamed Detected tools to Audio tools on this host and described generation versus transcription, with SAM 2 runtime status in its own tab.
- Typecheck, preview build/browser regression and the SAM 2 fixture lifecycle test pass. Extended the fixture test to verify the checkpoint file is deleted, the permanent catalog stays, and the same model can be reinstalled. No real model download, runtime installation, inference or merge.

### Zonos and VoiceStudio model lifecycle

- Exposed Zonos Download & install and Delete installed model files controls with explicit preview/platform limitations. Added exact-plan, localhost-only Zonos model removal for installations carrying a new WanderHub ownership receipt. Only the fixed checkpoint allowlist can be removed after size/digest, symlink and hard-link checks; runtime/dependencies, voices, reference recordings, generated/approved audio and project assignments remain. The permanent Zonos entry remains and its existing installer restores the missing weights. Older/external installations without a matching receipt remain disconnect-only. No database migration.
- Removal uses the shared resource lease and Jobs reporting. Status checks avoid hashing weights; the confirmation plan and removal verify them using streamed hashes. Files are staged and verified before removal, with rollback if staging or verification fails. Filesystem deletion failures remain reported as failures; repair/reinstallation may be needed after a partial cleanup.
- Clarified VoiceStudio model Download & install / Delete installed model labels and disconnected-catalog guidance. Model operations continue through the existing external API and preserve local production assets.
- Validation: 11 engine setup/removal fixture tests passed; the enhanced integration test additionally verified remote deletion requests return 403 and reinstallation reaches Ready. Typecheck, preview browser regression, production/preview builds and whitespace checks pass. Existing bundle-size advisory remains. No real installation, AI model download, inference, user-device operation or merge.

### Audio Production navigation cleanup

- Removed Engines from Audio Production's subnav and its duplicate manager panel. The five production sections remain. Voice setup/legacy engine shortcuts now open Settings → Production → Voice generation; engine, recognition and SAM 2 controls stay in Settings.
- Updated historical browser navigation selectors to reach the current Settings tabs and five-section keyboard behavior. Normal production browser verification exposed an existing undefined preview flag in network-guard initialization; changed the entry guard to the safe `isPreview()` check so non-preview builds start correctly.
- Validation: typecheck, production/preview builds, preview browser regression, two normal-production navigation/keyboard checks, and the engine setup/cancel and host validation browser checks pass. Those browser checks cover desktop and phone widths. Other historical browser scenarios were updated for the navigation move but not all rerun. Existing bundle-size advisory remains. No model operation or merge.

### Import & Export theme consistency

- Replaced the transfer panel and popup's fixed gray/white palette with shared WanderHub surface, border, foreground, muted, accent, button, success and backdrop colors. Preserved the existing layout and transfer behavior; both light and dark themes now inherit the same app palette.
- Preview build and whitespace checks pass. Manually exercised the landing panel and export popup at 390px in dark/light themes, compared computed panel/dialog surface colors, checked horizontal fit and captured screenshots. No transfer operation, backend change or merge.

### Assets → Audio

- Added an Audio category under Assets with Voice profiles, Cloned voices, Recordings & audio, Reference samples and Generated audio sections. Reuses existing profile/version, cloning, recording and sample components against the same server records. Existing dependency checks, consent, reviews and approval rules remain server-controlled; no new schema or asset copies.
- Recordings includes uploaded music, extracted tracks, enhanced copies and mixes through the existing library. Generated audio opens the AI-generated filter. Voice setup links reach Settings → Production; Generate narration opens Audio Production with the selected approved voice version.
- Added normal-production browser coverage creating a profile from Assets and finding that same record in cloned voices and Audio Production. Registered it in the browser suite. Typecheck, production/preview builds, shared-profile browser check, five-section preview navigation, whitespace check and phone screenshot inspection passed. No live voice generation, import, model download, migration or merge.

### PR #310 merge validation — render blocker

- Reproduced the native restored-project failure locally and captured HyperFrames' underlying cause: less than 1 GB free disk space. Cleared disposable npm and duplicate Playwright browser caches using their supported cleanup commands, retained system Chromium and all source/project data, and reran the real native acceptance successfully (about 16.5 seconds).
- Added a bounded disk-exhaustion error classification to the native renderer, preserving credential/path redaction, plus a portable subprocess regression. CI now reports disk space before native acceptance and runs the isolated preview browser checks explicitly.
- Native restored-project acceptance and the new error regression pass locally. Full unit and affected browser suites plus updated CI are under validation before the authorized merge.

### Unified Stability & Integration V1 — Phase 1

- Added explicit video voice routing for approved Zonos3-Mini and VoiceStudio versions, with no fallback.
- New prepared takes wait for review. Mask application checks the active shot source and rejects outdated masks.
- Corrected preview mask URL loading and staged mask files for offline native rendering.
- Targeted router, SAM 2, effects and VoiceStudio tests passed with fixtures. Real inference and native rendering with masks remain unverified.
- Remaining phases cover video compositing and timing, preview and resource safeguards, and hardware acceptance.

### Unified Stability & Integration V1 — Phase 2

- Shared visual effects drawing across native artwork and uploaded-video preview and export.
- Applied artwork crop and camera placement to subject masks. Video masks are restricted to their source clip.
- Resolved tracked artwork times from visible output frames and reject out-of-order selections.
- Added compact intensity, direction and speed controls for library and subject effects.
- Typecheck and targeted tests passed. Native video export tests were skipped because Chrome is unavailable in this environment. Real SAM 2 inference and pixel-level export parity remain unverified.

### Unified Stability & Integration V1 — Phase 3

- Added a synthetic populated project scene sheet to the static preview. Preview media is served from the bundled synthetic artwork, and the Vercel build has explicit security headers and no local environment-file loading.
- Centralized lease heartbeats and exposed the host's resource policy. The memory planning ceiling is half of physical RAM, capped at 8 GiB, and applies only when a job supplies an estimate. Actual inference peak memory remains unmeasured.
- SAM worker timeouts now wait for process closure before releasing the shared lease. Interrupted managed Zonos removal restores remaining staged files where possible and reports when reinstallation is required.
- Loaded scene production, discovery, series, audio production and transfer sections on demand. Added a selected-project mask/effect transfer round-trip test.
- Targeted fixture tests, typecheck, production and preview builds and whitespace checks passed. Browser interaction, native mask export and physical hardware validation remain outstanding. See [Phase 3 report](docs/audits/UNIFIED-STABILITY-PHASE-3.md).
- Phase 4 has not started. No models or dependencies were installed, and no merge was performed.

### Unified Stability & Integration V1 — Phase 4

- Added a portable acceptance command and target-hardware checklist in [the Phase 4 report](docs/audits/UNIFIED-STABILITY-PHASE-4.md).
- Fixed three regression tests to explicitly approve generated takes before using them. The corrected tests pass.
- Preview browser tests now detect a working executable before launching and report an explicit skip when unavailable.
- Typecheck and production/preview builds pass. The full suite initially reported 1,604 passed, 7 failed and 17 skipped. Three failures were outdated approval expectations, now corrected and rerun. Four required a working Chromium binary.
- Physical Apple Silicon/Windows testing, SAM inference, native masked export and deployed Vercel review remain pending. No models were installed or run and no merge was performed.
### Windows AI provider launcher fix

- Resolve Windows npm provider entry points without passing prompts or arguments through a shell. Preserve case-insensitive Windows environment variables needed by provider subprocesses.
- Avoid masking provider errors when Windows temporarily locks the scratch directory or the Claude SDK closes an already-stopped stream.
- Added simulated Windows launcher and environment tests. Native Windows provider discovery and sign-in require validation on the user's computer.

### Production engine and model lifecycle fixes

- Verify existing managed Zonos checkpoints before reuse and check receipted checkpoints against pinned hashes.
- Restore download controls for missing SAM 2 checkpoints after backup recovery and block deletion of missing records.
- Add a Whisper runtime recheck and clarify activation, CPU execution and VoiceStudio connection status.
- Add synthetic lifecycle regression tests. Physical hardware inference and real model downloads remain unverified.

### Whisper confirmation and SAM 2 runtime installation

- Return the requested Whisper action in model plans and keep the confirmation dialog bound to the selected action.
- Add a confirmed, isolated SAM 2 runtime installer for Apple Silicon macOS and Linux x64, with progress and cancellation. Native Windows requires WanderHub inside WSL.
- Connect the private runtime to SAM 2 inference and retain separate checkpoint installation.
- Synthetic tests and typecheck pass. Real package installation and hardware inference remain unverified.
## VoiceStudio local discovery (2026-12-19)

- Added an explicit local search for VoiceStudio's fallback ports. Only marked health responses are listed, and selecting an address still requires Connect & verify before it is saved.
- Discovery is restricted to the local WanderHub computer. No service, model or voice is installed or switched by searching.
- Targeted tests and TypeScript checks pass. Discovery has not been verified against a running Windows VoiceStudio installation.

## VoiceStudio direct installer downloads (2026-12-19)

- Added platform-specific links in VoiceStudio setup to the official v0.6.1 desktop release assets. The browser downloads the installer; users run it and finish VoiceStudio setup themselves.
- Pinned release filenames, sizes and SHA-256 values match GitHub release metadata. Checksums are displayed for manual verification. The browser download is not verified by WanderHub.
- Clarified the local server requirement and corrected outdated preview test selectors. Targeted tests and typecheck passed. The preview build passed, but the browser test was skipped because a working Chromium executable was unavailable here. Windows connection remains unverified.

## SAM 2 Windows WSL bridge (2026-12-19)

- Added explicit Ubuntu WSL discovery, prerequisite checks, reviewed CPU runtime installation, and Windows-to-WSL path translation for image segmentation and video tracking. WanderHub and checkpoints remain on Windows.
- WSL and Ubuntu are installed by the user. The private Python runtime lives in the selected Ubuntu home and is excluded from portable backups; restore requires setup on the destination.
- Targeted tests and TypeScript checks pass using mocked WSL commands. Physical Windows/WSL installation, inference and cancellation remain unverified.
## Experimental native Windows SAM 2 runtime (2026-12-19)

- Added opt-in Windows x64 Python 3.11 runtime setup with separately selected CPU or NVIDIA CUDA 12.1 PyTorch builds. The private environment pins SAM 2 and disables its optional compiled CUDA extension.
- Added prerequisite checks, explicit installation review and a persistent Windows backend selection. Existing WSL installations remain selected until a replacement is explicitly installed.
- Targeted tests and TypeScript checks pass with mocked Windows commands. Native Windows installation, GPU inference and cancellation require physical validation. No Python packages or checkpoints were downloaded.

## VoiceStudio license display (2026-12-19)

- Replaced raw license JSON in model cards and confirmation dialogs with readable license, review, commercial-use and evidence details. Unknown permissions remain unverified.
- TypeScript and two license-formatting tests passed. Live VoiceStudio visual acceptance remains unverified.

## Creative approval feedback (2026-12-19)

- Review now explains approval gates and offers to save restored edits without discarding them. Both approval actions use the same gate. Factual confirmation remains required.
- TypeScript and three approval-state tests passed. The reported project was not available for live verification.

## SAM 2 guided subject tracking

- Keep runtime management in Production settings. Installed runtimes offer verification without reinstall controls.
- Scene Editor exposes separate image, keyframe and approved-video workflows with visible image prompts and review instructions.
- TypeScript, targeted SAM 2 tests and UI structure tests passed. Preview build passed; browser acceptance was skipped because Chromium is unavailable in this environment.

## SAM 2 planned shot identifiers

- Accept both 32-character planned shot IDs and UUIDs for subject masks and tracking, while retaining project ownership and source checks.
- Move mask errors next to the action. Twelve targeted tests and TypeScript passed with simulated inference.

## Rejected SAM 2 mask cleanup

- Hide rejected masks from active review and provide confirmed deletion of unreferenced generated masks. Tracking groups are deleted only when all members are rejected.
- Preserve source artwork, approved masks and referenced assets. TypeScript and targeted SAM 2 tests passed with simulated inference.

## 2026-12-21 — Artwork: distinct styles, character looks, framing, sitting

- The six styles now differ in palette, line weight and finish (near-white line art, sepia wobbly pencil, high-contrast comic with halftone, hard black and white). Built-in characters get hair, hat or glasses and trousers from their id. Medium shots show the whole figure; sitting has a seat and bent knees; oversized AI-designed heads are scaled back.
- Checked: stick unit tests 83/83, stick browser tests 4/4, typecheck, sample sheets viewed. Not checked: designs from a live AI provider; export time (parked).

## 2026-12-21 — References moved to Scene Production

- The Three.js references panel now lives in Scene Production, References. An approved plan accepts reference designs and approvals; scene plans no longer wait for them, shot approval still does.
- Checked: stick and scene approval tests 103/103, stick browser tests 2/2, typecheck, build, a 390px screenshot. Not checked: a live AI provider; the full suite.

## 2026-12-21: stickman branch merged to main

- Added since the last entry: per-action camera and shot size; All scenes selection, playback and shot settings; scene, shot and action toggles (closed unless one shot is picked).
- Full `npm test`: 1696 tests, 1514 pass, 34 fail, 148 skipped. Four hung test files were stopped by hand. Each failing file was rerun on the previous main and failed there too.
- Not run: the older browser tests (`npm run test:browser`). Not checked: an exported video.

## 2026-12-31: A story can be filmed in one town (on feature/3d-world, not merged)

- A 3D story can take a town from Assets → Worlds (New story, or Scene Production → Story town). Each scene is played at the place its setting names (kitchen, living room, market, terminal…); Scene Production can move a scene or keep its own setting.
- Preview and export draw those shots inside the town with the app's own acting: people drawn in to fit a room, the camera kept inside its walls, the room's own furniture used instead of the shot's drawing of it, and open ground for someone carrying something in.
- References no longer lists an environment whose every scene is played in the town, and Automatic does not draw it. A place the town lacks is drawn as before.
- Checked with tests (tests/town-story.test.mjs) and still pictures of the first story's scene 1 drawn by the app's renderer. Not checked: an exported video, the new pickers on screen, a real phone. The first frame of a town takes about 9 seconds here; later frames are fast.
- Not done: walking and riding as scene actions, the fly-in through the window in videos, drawings on a saved town's buildings in videos.

## 2026-12-31: Town shots move like a film (feature/3d-world, not merged)

- Reaching a new place, the camera flies there, indoors in through the front window. It snaps in on a face when a feeling lands, closes in on the tap while it is mended (water drips until it is), follows a tricycle that drives, and otherwise creeps closer.
- People leave and enter rooms by their doorways; somebody who arrives from elsewhere walks in. Whoever the shot seats in a vehicle rides as the passenger, with a driver when it moves. The old wooden house is now its own house in the town.
- Outdoors, and in a sala or bedroom, whatever of the town stands between the camera and the people is cut away.
- Checked with tests and still pictures of the first story's shots drawn by the app's renderer (most shots, a few moments each). Not checked: playback, an exported video, a phone.
- Limits: a parked tricycle seats its passenger on the pillion; people walk straight to a doorway rather than along the town's paths.

## 2026-12-31: From script to film, first version of each step (feature/story-pipeline, not merged)

Plan: docs/STORY-PIPELINE-PLAN.md.

- Story: "Plan the story first" (New story → Concept) writes a plan of secrets, clues, turns and silences, checks it, asks once more when it is weak, writes the script from it and shows what a first-time reader suspects. Two or three extra AI requests.
- Town: with a built-in town chosen, the script writer sets scenes in its places and the shot planner is told about its doors, rooms, following and seats.
- Continuity: Check shots flags things that leave or enter a hand unseen, people who jump across the picture and actions by someone absent.
- Acting: a follow action; tap mending and passenger seats can be said plainly in the plan.
- Camera: each shot names its intent (establish, discover, react, confront, hold) and the town camera follows it.
- Sound: reaction, discovery and silent shots leave up to 1.5 s without words before and after speech.
- Quality: the story plan's problems show in Check shots.
- Not done from the plan: a separate approval of the story plan before the script; separate dialogue and narration passes; computed World State that refuses a shot; walking on town paths; camera intent outside a town; delivery per line, place ambience and music on beats.
- Not checked: any real AI request, the new screens in the app, playback, export.
- Added 2026-12-31: Check shots flags a thing that vanishes from, or appears on, a table between shots; a sweep action draws a broom, and the town camera shows the sweeper down to the floor. Checked with still pictures only.
- Added 2026-12-31: Concept offers only the two 3D character styles; 3D Worlds cards with a picture and a full-screen preview replace the look tiles and the town list; new videos start with Cinematic Cartoon 3D in San Isidro. The 2D styles still draw older projects. Old browser click tests of this page were not updated.

## 2026-12-31 San Isidro refinement

Church forecourt with hedges and benches, flag moved off the church door, market ground with side stalls and goods, cemetery with grass, path and trees, River viewpoint no longer behind the church roof. Checked on still pictures of the viewpoints; no video made.

## 2026-12-31: Three-room layout for any chosen house — phase 1 review

- A project world can mark any house `rooms:true`. The existing three-room Three.js house, walking obstacles, room spots, preview window fly-in and video town alignment now use a shared layout that handles rotated houses. The shipped San Isidro world data was not changed.
- Checked: 17 focused room/town/walking tests, TypeScript and whitespace checks passed. A turned house has an open door, blocked wall and path to its bedroom; its window viewpoint and video-stage transform align with the rotated room.
- This phase does not assign families, addresses or decoration, or change Create with AI. No provider request or dependency installation was made. A rendered project video and live browser review remain open for the later two-family acceptance story.
## 2026-12-31: Family homes and decoration choices

- The existing script request can return households, registered residents, room targets and choices from a fixed decoration list. San Isidro stories assign reachable houses locally and save a separate town snapshot with the project.
- The selected homes use the shared room layout and draw the chosen colors and furnishings. Scene placement uses the saved house and room. The script screen shows each family’s address.
- Focused tests cover two households, persistence, room resolution and invalid choices. The exported two-family video remains a separate acceptance step. No live provider request was made.

## 2027-01-01 — Automatic Video Fix (feature/automatic-video-fix)

- Create with AI now runs Video Fix after Check video and before approval. It applies local corrections, asks the configured AI to repair remaining blocking shots, and rechecks the result. Failed AI repairs can be retried with different staging instructions, up to three rounds and eight targeted requests within the agreed budget.
- Unresolved blockers still prevent export. Export-only remains read-only and never asks AI. The progress display shows Video Fix as a separate step.
- Targeted autopilot tests and TypeScript checks passed. A local two-second native 3D MP4 matched preview samples within 0.65% of pixels. Live provider repair and the V3 project export remain unverified. No paid requests were made.

## 2026-12-31: Video Production character references

- Added Character References in Video Production. Each character can use a scene character, a saved library design or a ready-made look. Choices are copied into the video and can be refreshed or restored without changing the scene references.
- Preview, video checks and full-video export use the video selections. Changing a look requires composition review again. Uploaded clips retain their recorded appearance.
- Focused character-reference and town-story tests passed, along with TypeScript and whitespace checks. A local native HyperFrames fixture exported an eight-second H.264 video at 1280 × 720, 24 fps, with 192 frames. A frame showing the changed look was reviewed at `C:/Awesome/wander-video-character-check-20261231/render/result.mp4`.
- The browser controls and a full saved-project export through the UI still need interactive verification. No provider requests or new dependencies were used.

## 2027-01-01 — Cinematic storytelling and phone direction

- Script and shot planning now encourage motivated flashbacks, visual storytelling, emotional framing, restrained performances and pacing. Approved dialogue stays verbatim during shot planning.
- Memory labels distinguish past and present in the renderer and continuity checks. Phone readers see the screen facing them, and linked full-frame phone inserts retain the held device and its color while showing its contents. Intentional holds are respected by pacing notes.
- Focused tests cover prompt guidance, phone orientation, linked inserts, memory continuity and performance. TypeScript passed. Native HyperFrames exports of a memory and a linked phone insert matched sampled preview frames within 0.49% and 0.21% of pixels respectively.
- No paid requests or new dependencies were used. A fresh Create with AI story and a human review of its full export remain unverified. Existing saved shots are unchanged until replanned or edited.

## 2027-01-01: World-aware object placement

- Added stable placement slots for kitchen, living room and bedroom surfaces and floors, plus ground slots for outdoor locations. Shot staging offers automatic placement and a world location selector. Put-down actions can select a destination.
- The resolver checks slot conflicts and invalid locations, preserves named instances across shots, and carries the final position of supplied plates into later shots. Existing kitchen plates move as world geometry during pickup and put-down.
- This phase covers slot-based placement. General mesh collision, arbitrary fixed furniture manipulation, outdoor stall surfaces, and precise hand reach or path planning remain open. World-provided plates are the only movable supplied meshes in this phase.
- TypeScript and seven focused tests passed. A native 2-second H.264 export at 1280 × 720, 24 fps produced 48 frames. Sample frames were reviewed at C:/Awesome/wander-placement-check-20270101/frames.png. Video is C:/Awesome/wander-placement-check-20270101/render/result.mp4. The fixture used local designs and no provider requests. Full saved-project browser acceptance remains unverified.

## 2027-01-01: Named world navigation — phase 1

- Added named targets for house doors, existing seats and public places. Ordinary houses have front-door targets and require an assigned interior before entering.
- Scene and Shot Planning can select a world target for walking, running, sitting or standing. The shot planner receives relevant target IDs and labels. The app resolves routes against the world walk map and rejects missing, blocked or overly fast routes before preview/export.
- Preview and native export use the same route positions. Existing untargeted staging remains available. Sitting requires a reachable approach near the selected seat.
- TypeScript and 20 focused navigation, placement, reference and 3D staging tests passed. The broader affected test run initially found a missing existing coverage-table entry for memory; it was added and the focused staging tests passed afterward.
- Native HyperFrames exported 72 H.264 frames at 1280 × 720 and 24 fps. Sample frames were reviewed at C:/Awesome/wander-navigation-check-20270101/frames.png. Video is C:/Awesome/wander-navigation-check-20270101/render/result.mp4. No provider requests were made.
- Remaining phases include precise hand contact, door and furniture manipulation, full object collision, outdoor surfaces, fixed world picture links, and a full saved-project acceptance run. Character-to-character avoidance and animated door opening are also pending. No live saved-project browser check was performed.
## Character asset workspace — 2027-01-01

- The preview platform is drawn behind the character at floor level. Desktop and mobile screenshots show the feet and legs unobscured. Rotation remains available through the preview and drag control.

- The Art style selector sits inside Character library above the character categories. It remains limited to the two 3D styles.
- The character preview has a draggable platform with mouse, touch and keyboard rotation. The existing four authored character views are selected as the platform turns.

- Assets → Characters lists full character designs and saved characters on the left. Women, Men, Children & teens, and Older adults group the built-in designs. Hairstyles appear on the right for built-in characters.
- The center preview supports play/pause, speed and existing actions. Saved characters retain their own appearance. Applying a saved character clears older appearance presets for that project character.
- The character workspace offers only Cinematic Cartoon 3D and Storybook Cartoon 3D. Opening a 2D project or switching from another asset tab cannot switch the character workspace to 2D. Existing projects and other asset tabs retain their settings.
- TypeScript, the focused library tests and a desktop/mobile browser check passed. The browser check covers character selection, hairstyle changes, playback and horizontal overflow. A desktop screenshot was reviewed. No AI requests or new dependencies were used.

## 2027-01-01: Movable world furniture

- Added named kitchen chairs, sofas, armchairs, coffee tables and stools in furnished story houses. Scene and Shot Planning offers Move furniture with a piece and floor destination.
- The planner approaches the piece, checks its swept footprint and the character's route, and moves the same world geometry. The coffee table's decorations and placement slots follow it. Final positions carry into later shots and affect walking routes.
- The room cutaway keeps selected-room furniture visible. The camera frames the approach and push from the side.
- Movement is a straight slide within one room. Blocked paths, insufficient time and incompatible destinations are reported. Lifting, rotating, multiple people moving one piece and arbitrary mesh collision remain outside this phase.
- TypeScript and 84 focused tests passed. A native HyperFrames H.264 export produced 216 frames at 1280 × 720, 24 fps, 9 seconds. Reviewed sampled frames including the push at C:/Awesome/wander-furniture-check-20270101-final/frames.png. Video is C:/Awesome/wander-furniture-check-20270101-final/render/result.mp4.
- No provider requests or new dependencies were used. Full saved-project browser acceptance and broader collision and outdoor interaction phases remain open.

## 2027-01-01: World collision checks

- Added continuous swept oriented-box checks for characters, vehicles and moving furniture against named world footprints and each other. Height separates overhead and resting objects, and authored contact and riders are exempted.
- Shot planning and export report the colliding pair and time. Water is checked as a ground obstacle, with bridge height respected.
- Collision volumes are conservative boxes, with moving poses sampled at 30 Hz and swept between samples. Arbitrary mesh geometry and automatic avoidance remain outside this phase.
- Focused collision, navigation, door, furniture and interaction tests passed. Native HyperFrames exported a four-second, 96-frame H.264 video at C:/Awesome/wander-collision-check-20270101/render/result.mp4. No provider requests or dependencies were used.

### Outdoor interactions — 2027-01-01
Market counters and fruit now have stable world placement targets. Market fruit uses its existing mesh when picked up and placed down. Terminal and bus stop benches are named navigation targets. Targeted placement/navigation tests passed and the native outdoor fixture rendered 216 frames at 720p/24 fps. Rear fruit may be unreachable from the public side and is reported as such.

### Family portraits — 2027-01-01
World picture frames now show the assigned household residents using their selected character artwork. Picture textures stay fixed on the world frames and follow character look changes. A native 96-frame diagnostic render was inspected at 720p/24 fps. Unassigned homes retain plain frames.

### Saved projects and grip verification — 2027-01-01
A real isolated project was composed, assigned a saved town, reopened from its database, and rendered from the restored preview. The saved town and stage matched before and after restart. Native output: 192 frames at 720p/24 fps. A separate 336-frame native grip/phone fixture exposed an instance-ID mismatch; fixed pickup ownership and phone-to-ear handling. Wide objects use both hand positions for placement. Outdoor benches now have walking and collision volumes, with intentional seat entry allowed. Targeted world tests, grip tests, and TypeScript checking passed. Collision checks use conservative volumes, and visual contact remains dependent on the character artwork and camera.

### Saved-video moment review - 2027-01-02

- A completed native export now exposes a read-only timing map from its saved manifest. It includes teaser, title cards, frame-rounded shot windows and the final card. If the saved timings disagree with the decoded MP4 duration, review mapping is withheld instead of guessing.
- The Autopilot Ready card can play the saved MP4, mark its paused moment, and route feedback for a matching current storyboard shot to the existing scoped AI repair flow. Older shots that no longer exist in the current storyboard direct the user to scene review. The user still starts any new render.
- Two pure timing tests and TypeScript passed. No live provider request or native render was started for this UI slice. Browser interaction remains unverified in this sandbox, where loopback browser tests are blocked.
- Ready to Render now shows the latest measured native render wall time for the same project when an earlier completed export recorded one. This is a past measurement, not a forecast. TypeScript passed. A combined focused test run passed 30 of 31 tests; the one browser-backed test could not connect to local loopback (`EACCES`), and no render was initiated.
- The Ready to Render preflight now fails closed when a production sheet cannot be inspected, so a completed Autopilot run cannot present an unverified plan as render-ready. The export folder reports measured available GiB when the platform supplies it. Two focused readiness tests and TypeScript passed; no render or provider request was made.
- The first-viewer screenplay pass now asks for a concrete story concern when a reveal seems unearned, a cause is missing, or a character appears to use information too early. The existing single bounded rewrite can address it, and the Story Plan view exposes the concern with a scoped scene improvement action. Four focused story-plan tests and TypeScript passed; a live provider response and actual film review have not been verified.
- The Projects card also waits for the current readiness response before enabling the user-started render button. If the check request fails, it shows a retry message and Refresh reruns the check. TypeScript passed; browser interaction is unverified due loopback access in this sandbox.
- Ready storyboard shot cards now show saved audio cue names, voice selection when available, measured recording length, and whether each cue is recorded or awaiting approval. The summary reloads after production jobs finish. A focused Autopilot readiness test and TypeScript passed. Listening, Tagalog pronunciation, lip movement, mix balance and actual video acceptance still need a user-started short render.
- Video Review now displays the completed MP4's saved native decode details and technical quality report: frames, duration, audio presence, measured peak, longest detected quiet span, sampled frames and exact quality concerns. These are technical observations, not an artistic pass. TypeScript passed. No new render or provider request was started.
- Review fixes: bounded screenplay rewrites now reject changed story structure, unrequested scenes, and removal of planned clue/answer wording that existed in the original script. The Ready card includes final composition approval, stale clips and blocking visual preflight findings. Review of an older MP4 remains watchable but cannot send a shot fix directly to a changed plan. Focused story and readiness tests (5 selected) and TypeScript passed. A live provider rewrite and browser interaction remain unverified.
- Follow-up review fixes: a bounded screenplay rewrite must keep a planned clue/answer in spoken screenplay content when it was spoken in the original, even when its scene beat still names it. A prop with no explicit ID gets a derived model identity only when it is the sole copy in that shot; ambiguous copies become continuity review notes. Eight continuity tests, a focused screenplay test, and TypeScript passed. These checks cannot prove an implied visual clue or artistic delivery without a rendered scene; no render or provider request was started.

## 2027-01-01: World movement Phase 1 diagnostic

- Added a read-only top-down diagnostic using world collision volumes, resolved routes, actor positions, travel facing and the existing camera. Run `node tests/world-movement-debug.mjs <output-directory>` to produce the interactive map and JSON report.
- The two-person house fixture supplies the requested door and kitchen starts through a diagnostic adapter. The normal stage position conversion cannot independently place both starts across rooms. The fixture resolves the sofa walk, sit, approach, stand and a walk to the kitchen doorway. Collision checking flags A and B near 14.54 seconds.
- The existing give pose is scheduled. Physical hand contact, a straight exit toward the camera, actual rendered scene continuity and preview/export parity remain unverified. No movement behavior was changed.
- Typecheck and nine targeted tests passed. No sounds were added or auditioned. No video was exported. Diagnostic stills and report are in `C:/Awesome/wander-phase1-debug`. Phase 2 awaits review.

## 2027-01-01: World movement Phase 2

- Added per-character standing spots and approaches to another character. The stage editor and scene planner expose these choices. Free walks in a town now use the walk map and report blocked destinations.
- Routes use distance and walking or running speed for travel time, with the existing gait easing applied to position. Standing people can cause a detour. The approach planner leaves room for a seated person to stand. Collision validation still checks crossings between moving people.
- Consecutive shots in the same house or place carry resolved positions and seated state. An explicit standing spot or memory cut resets that character's continuity. Existing scene dialogue times are unchanged.
- The two-character fixture resolved the door walk, sit, approach, stand and exit with no reported route or collision warnings. Typecheck and 17 targeted tests passed.
- Actual browser stills were captured before and after at `C:/Awesome/wander-phase2-debug`. The fixture uses default character looks. The camera can crop a character or show the back of a figure. A straight path toward the camera and exact foot planting remain unverified. The handoff uses the existing pose and has no verified physical contact.
- Preview and export share the movement resolver and drawing code. A saved-project export parity check was not run because the user requested no video export. No sounds were added or auditioned. Phase 3 awaits review.

## 2027-01-01: Room scale review before Phase 3

- Rechecked the Phase 2 house and movement fixture. Wide indoor shots now fit the people at their actual depths using the existing camera. Explicit camera views remain under their existing controls. Reduced the shared world figure scale to 0.76 and adjusted school-age figures by 1.15 relative to their previous child factor.
- Indoor stage depth now uses the room boundaries. Walking and interactions use the world walk map, and the interaction planner no longer treats the camera's horizontal framing as a wall. Moved the kitchen table and chair 0.45 units toward the room center. Their drawing, collision footprints, seat approach and placement slots share the same positions. Room dimensions and walls did not change.
- In the rendered cinematic fixture, adult height changed from 2.36 to 1.80 units and child height from 1.40 to 1.22. Nominal door opening 1.10 × 2.20, ceiling 3.00, chair seat 0.535, table 0.864, counter 0.90 and bed blanket 0.64. The kitchen counter/table gap is 1.16, table/chair gap 0.38 (seat access), and table/left wall clearance increased from 0.23 to 0.68. The living sofa/coffee-table gap is approximately 1.12. Measurements use world units.
- The Phase 2 fixture reports no route or collision warnings. Twenty targeted tests and TypeScript checking passed. Browser-rendered stills and maps are in `C:/Awesome/wander-room-scale`. The before maps reconstruct the earlier furniture positions; before stills were captured before the changes.
- The visual check covers one cinematic style and a fixed house fixture. Other styles and saved-project export parity have not been visually verified in this review. No sounds were added or auditioned and no video was exported. Phase 3 awaits approval.

## 2027-01-01: World actions Phase 3

- Added room-specific targets for washing dishes, knocking, waiting, opening doors, peeking, wiping tables and sweeping floors. Targets declare standing and facing points, hand contacts, tools and associated doors or furniture. The planner and shot editor offer the targets for the selected room.
- Approaches use the walk map and avoid standing characters. The planner reports blocked, unreachable, overlapping, occupied and insufficient-time actions. The sink uses a world dish that moves to its drying rack and persists across consecutive shots in the same house.
- The existing renderer draws water during rinsing, moves door leaves, and reveals the relevant window or doorway during a peek. Work strokes and hand targets are calculated from time. The same drawing path is used for preview and export.
- Fourteen focused tests and TypeScript checking passed, including rotated houses and dish continuity. Browser stills are in `C:/Awesome/wander-phase3-smart`. These use one cinematic fixture and default character artwork.
- The stills show hands reaching the work area, but exact grip, cloth placement, broom contact and occlusion are not consistently verified across artwork styles. Moving-character crossings still rely on the scene collision checker. Saved-project export parity and motion between stills were not visually verified. No dedicated sounds were added or auditioned and no video was exported.
- Phase 4 awaits review. No commit, merge or push was performed.

### Phase 3 contact correction

- Removed the generic hand solver from world-targeted work actions so it cannot also bend the character toward an unrelated prop. Lowered the work camera and added a check that replaces a saved view when it projects the surface above shoulder height.
- Targeted tests, typecheck and the local client build passed. New browser stills are in `C:/Awesome/wander-phase3-contact-fix`. The fixture shows hands near the sink, with some crossing of the arms still visible.
- The supplied screenshot has no shot identifier. The exact saved shot and motion have not been verified. No project data was changed and no video was exported.
- The existing server on port 4318 continued serving an older build. Automatic process restart was blocked by the environment. The source preview on port 4387 serves the updated client and connects to the existing local API.

### Phase 3 hand pose follow-up

- Washing now tilts and lifts the dish, assigns hands consistently for the selected camera, and uses a closed grip. The character turns toward the work surface.
- Reviewed scrub, rinse and rack stills at `C:/Awesome/wander-phase3-hand-contact-final` using the cinematic fixture. The hands reach the plate in the scrub and rinse stills. The rack still has partial counter occlusion.
- Targeted tests and TypeScript were checked. Exact finger contact, motion between stills, other artwork styles and the user's saved shot remain unverified. No video was exported. Phase 3 remains open for review. No commit, merge or push was performed.

## 2027-01-01: World camera Phase 4

- Extended the existing world camera with low and high angles, point of view, side follow, slow orbit and door peek. The shot editor exposes the direction and the relevant character or target.
- Camera placement checks walls, furniture and character sight lines. Follow uses the resolved walking route. Orbit and follow check the camera path. When a directed view cannot be placed safely, the existing shot camera is used and a warning is saved.
- Consecutive explicitly directed shots in the same place retain the camera side of the action axis where possible. Memory cuts reset that continuity. Point of view hides the viewer's own cutout.
- Thirty-five focused tests and TypeScript checking passed. Browser stills for the baseline and all six directions are in C:/Awesome/wander-phase4-camera-reviewed/comparison.png. The fixture uses one cinematic house and default character artwork.
- Camera checks use conservative world volumes and sampled sight lines. Flat artwork limits side angles. General cut continuity and saved-project preview/export parity have not been visually verified. Preview and export share the world drawing code.
- No sounds were added or auditioned. No video was exported. Phase 5 awaits review. No commit, merge or push was performed.

## 2027-01-02: World movement work integrated into Autopilot branch

- The uncommitted world-movement diagnostics, room scale, smart actions and camera changes from the local world-movement branch were integrated into feature/wander-autopilot without changing main or the original working tree.
- TypeScript and 23 focused world tests passed in the isolated combined checkout. No full video was rendered; saved-project preview/export parity, physical contact and audio acceptance remain unverified.
- Startup correction: restored the missing closing JSX brace in Creative Studio, removed a duplicate continuity declaration in Autopilot export recheck, and removed a duplicate test import. A syntax scan of 56 other changed .mjs files found no further parser errors. The isolated checkout passed TypeScript before these remote parser corrections; a production build of the updated user worktree remains to be run after pull.
