# Three.js stickman production: design

Status: draft, awaiting approval. No code has been changed.

## Intent
Every picture in a video is drawn by Three.js in a stickman style. AI plans the scenes and shots. There are no keyframes and no pictures made elsewhere.

(Assumed purpose: consistent videos without the copy-prompt, generate, upload loop.)

## Asked for
- Only Three.js generation.
- Only these six artwork styles:

| Style | Look |
|---|---|
| Bold Line Stickman | Heavy outlines, expressive round faces, thin articulated limbs, colorful illustrated settings |
| Soft Illustrated Stickman | Warm muted palette, gentle contours, simplified layered environments, softer faces |
| Minimal Line Stickman | Fine ink lines, small expressive eyes, gentle colors, unobtrusive settings |
| Hand-Drawn Stickman | Warm paper texture, slightly irregular ink contours, nostalgic colors |
| Graphic Novel Stickman | Confident ink shapes, angular shadow blocks, cinematic teal and warm tones |
| Monochrome Stickman | Charcoal grayscale characters, dark atmospheric settings, restrained amber light |

- Remove Genre and Visual theme. AI decides both unless "Describe the idea" states them.
- Scene Production: no keyframes. AI generates scenes and shots, drawn by Three.js.

## Non-goals
3D models, photorealism, image or video generation models, a new audio or export system.

## Approaches
1. **Port `wanderer`'s drawing engine into `wander` (chosen).** It already has the six styles, a movement rig, camera and AI-designed characters, all in Three.js. `wander` keeps its script, audio, captions and export. Cost: adapting Remotion-based code to HyperFrames.
2. Write the engine fresh in `wander`. No adapting, but redoes working art and animation.
3. Move `wander`'s features into `wanderer`. Rejected: the project to update is `wander`.

## Design

### Creative Studio
- Remove the Genre grid, the Visual theme grid and the Visual atmosphere input.
- The planning request tells the AI to take genre and mood from the idea notes, and to choose them when the notes are silent. Stored old values are ignored, not deleted.
- "Rendering Style" (18 styles) becomes "Artwork style" with the six above. Default: Bold Line.

### Scene and shot plan
The AI returns structured data, validated before saving. It never returns code.
Per shot: duration, location, cast with position and facing, movements and expressions over time, objects, camera, effect, speech cues.
Characters, objects and locations are AI-designed from the engine's simple shapes, then reused across shots, so the same character looks the same everywhere.
A movement or shape the engine cannot draw is a visible validation error, not a silent still.

### References
Every reference (character, object, location) is AI-designed shape data rendered by Three.js. None is uploaded or generated as a picture. Each is approved before its shots, and a change applies to every shot that uses it.

Atmosphere effects (rain, snow, fog, smoke, wind, water, fire light, embers, clouds) are references too: AI sets their colour, density, size, speed and direction, Three.js draws the particles, and they are approved like any other reference. They replace the flat overlays for these effects.

**Asset library.** Characters and effects (also objects and locations) can be saved to a library and added to any project. A project gets its own copy, so editing it never changes the saved item or other projects. A new item takes its style from the project it is used in.

### Animal movement
Birds can fly: take off, flap, glide and land. Four-legged animals and birds can also jump, sit, stand up and lie down, alongside walking and running. An action the body type cannot do is a validation error.

### Vehicles and moving objects
Cars, bikes, trains, boats, ships, planes and other objects are AI-designed references that can be saved to the library. They drive with turning wheels, sail with a bob and roll, fly with take-off and landing, spin moving parts such as propellers, or move along a path (thrown, falling, floating). Characters can ride in or on them and move with them.

### Living environments
Locations move on their own: trees, grass and flags sway, water ripples, clouds and the sky drift, lights and fire flicker, chimneys smoke, windmills and fans turn, and small background life (birds, butterflies, fish) passes through. Near and far layers shift at different speeds when the camera moves. The amount is Still, Gentle (default) or Lively per shot, and wind strength follows the weather.

### Storytelling
- **Shot sizes:** wide, medium, close-up and over-the-shoulder, chosen by the AI per shot and editable.
- **Expressions:** neutral, happy, sad, afraid, angry, surprised, crying, laughing, thinking, confused.
- **Lip movement:** the mouth follows the loudness of the recorded voice. Without a recording it moves for the length of the line.
- **Interactions:** hand over an object, hug, hold hands, push, look at someone.
- **Time of day:** morning, day, sunset and night lighting.
- **Sound effects:** footsteps, engines and rain are placed to match what is on screen, using sounds you supply or license. An event with no assigned sound stays silent. Each placed sound can be muted or its volume changed.

### Extras
- **Scene transitions:** cut, fade, dip to black and wipe, chosen per scene change.
- **Comic effects:** speed lines, impact bursts, sweat drops and "!" or "?" marks.
- **Crowds:** background people walking, standing or cheering.
- **Thumbnail maker:** a cover image drawn from any moment of any shot, with a title.

### Scene Production
1. Plan: generate or regenerate a scene's shots, or refine one with a written instruction.
2. References: preview and approve the Three.js characters, objects and locations.
3. Motion & Animation: live playback per shot and scene. Edit timing, cast, movement, camera and effects.
4. Audio and approval: as today.

### Motion & Animation
Still needed, in a simpler form. All animation is Three.js movement, never a swap between pictures.

| Today | New workflow |
|---|---|
| Camera presets and intensity | Keep |
| Weather, atmosphere, light and particle effects | Keep, chosen from the Three.js effect references |
| Motion review confirmation before approval | Keep, reviewing the playing shot |
| Planned movement list | Becomes the shot's editable action list |
| Subject motion and subject effects (need picture masks) | Remove; character actions and object motion replace them |
| Imported video and keyframe playback, coverage counts | Remove |
| Advanced clip timing and playback speed | Replaced by action start and duration |
| Creative Studio motion settings (picture states and budget) | Remove |

Movements beyond the built-in set (walk, run, wave, sit and so on) are AI-written joint angles over time.

### Removed
Keyframes, artwork gallery and upload, picture and video prompts, imported pictures and clips as shot visuals, artwork review, mask and subject-motion tools (SAM2), the other rendering styles.

### Kept
Story Discovery, research and script, audio and voices, captions, Video Production, export, jobs and AI providers.

### Old projects
Script, speech and audio are kept. Visuals must be regenerated as stickman scenes. Uploaded files stay on disk and nothing is deleted from the database. The database is backed up before any migration.

## Order of work
1. Prove it: one Three.js stickman shot in preview and MP4 export through HyperFrames, matching frame for frame. Stop if this fails.
2. Engine and six styles.
3. Shot data format, validation and AI planning.
4. Scene Production screens.
5. Creative Studio changes.
6. Remove the old picture pipeline, its tests and outdated docs.

## Checks
Each style renders a test shot. The same frame renders identically in preview and export, including out of order. Invalid AI output is rejected. An old project opens without data loss. One 60-second video is made end to end.

## Conflicts to settle in the repo
`AGENTS.md` and two roadmaps say not to expand Three.js. They get updated to match this design.

## Calls made here, open to change
- AI designs location backdrops too, as `wanderer` does over its five built-in settings.
- Genre filters in Story Discovery stay. Only Creative Studio's Genre is removed.
- Old projects are converted, with no second legacy player.
