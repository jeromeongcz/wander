# Wander: from script to film

Review draft, 2026-12-31. No code was changed for this. Based on reading the pipeline and the script of "Tuwing Ika-Labimpito". Not watched: an exported video. Not studied closely: voices, music and the character drawing.

## The short answer

Wander writes the story **once**, then every later step reads that text again and guesses what it meant: the shot planner, the acting, the camera, the sound. Nothing records the facts of the story (who knows what, who is where, who holds what), so nothing can check them.

The fix is your Director's Blueprint: one structured, approved record that every step reads from and is checked against.

## What already works (keep it)

- Script first, approved by you, then shots scene by scene.
- The writing instructions already ask for curiosity, early clues, two turns, a first-person teller and no named feelings.
- Shots are validated data drawn by the app, never AI code. Preview and export use the same drawing.
- Approvals, partial redo, sound and caption checks, lip movement, music ducking.
- An "AI look" that compares drawn shots with the script.
- A 3D town with places, walkable paths, doors and vehicles.

## What is wrong, and why

| What you see | Root cause |
|---|---|
| The twist comes without being earned | One AI call plans and writes everything. Clues and turns are asked for in words and never checked. |
| Narration reads like a list of events | The instructions require speech to fill nearly all of every scene and cap a wordless moment at 3 seconds. There is no room for silence. |
| Pauses never land | Speech lines are spread across each shot by word count. A planned pause cannot be expressed. |
| Actions do not match the story | An action is a verb on a flat left-to-right stage. "Fix" does not know there is a tap. There is no "follow". |
| Things move or vanish between shots | Each shot lists its own stage from scratch. Continuity is an instruction to the AI, not something the app tracks. |
| Characters hit walls, blocked views | The shot is planned on a flat stage and then placed into the 3D town afterwards. |
| Camera does not serve the feeling | The plan says wide, medium or close. It does not say what the viewer should notice or learn. |
| Problems appear only after drawing | Checks cover files, timing and approvals. None checks story logic or continuity. |

The town work from today (doorways, the tap close-up, the rider) partly guesses from words in the script. It helps now, and the Blueprint would replace the guessing.

### Your story as evidence

- **The secret is short-lived.** "Who is this man?" opens in scene 4 and is answered in scene 5.
- **Nothing points at the father.** Scene 2 is all warm memories. The only clues are Noel's silence and the paper bag, so the viewer cannot suspect the truth.
- **The turns are early.** Both are out by about two thirds (scenes 5 and 7). The last three scenes, about a third of the video, resolve.
- **Narration repeats the picture**, for example "Nakaupo si Kuya sa tricycle ni Tatay, hawak ang lumang school program".
- **It names feelings** despite being told not to ("Gusto kong magalit kay Tatay").
- **Shot text contradicted the story:** it had Noel driving the tricycle, though he is the passenger, and the drawn shot left him out entirely.

## Three ways to fix it

1. **Better prompts and more review passes.** Cheapest. Story improves somewhat. Continuity and acting do not.
2. **A Blueprint layer between script and shots (recommended).** New record, checked by code. The current shot format stays as what gets drawn, so old projects keep working.
3. **Rebuild as a full 3D animation engine.** Best result, by far the most work, and it breaks what works.

## How the parts talk to each other

```
Premise
  -> Story Plan      secrets, questions, clues, turns, arcs      (you approve)
  -> Script          dialogue, then narration, with pauses       (you approve)
  -> Blueprint       beats and shots: place, people, things,
                     actions, camera intent, sound               (you approve)
  -> World State     worked out by the app, shot after shot
  -> Stage           built by the app from the Blueprint
  -> Video           checked against the Blueprint
```

Three rules hold it together:

- **One set of names.** Each person, thing, place and secret has an ID that every step uses.
- **The app works out continuity.** The AI says only what changes ("Lia puts the plate down"). The app knows where everything is afterwards, and refuses a shot that uses a glass nobody brought in.
- **A later step never invents.** If the camera or the acting needs something missing, it goes back to the Blueprint.

A change upstream marks only the shots that depend on it as needing redo.

### What the Blueprint holds

- **Story ledger:** each secret, what the viewer suspects at each scene, each clue and where it pays off.
- **Beat:** what changes, for whom, and how the viewer should feel. Tension from 1 to 5.
- **Shot:** purpose ("viewer notices the second paper bag"), who and what must be visible, actions with a target ("mend: kitchen tap"), camera intent (discover, react, confront, leave alone).
- **Sound:** line, delivery, silence before and after, ambience, music in or out.

### Named destinations for actions in a 3D town — follow-up

Scene & Shot Planning already directs much of the action: the actor, action, timing, scene setting, camera intent and some objects. Town staging then matches that setting to a supported place and handles selected behaviours such as door entry, walking, riding and tap mending. This is real direction, but it does not consistently bind an action to a particular house, door, seat, object or destination in the world. San Isidro's new street and house labels are currently for finding a house in Assets; an ordinary house such as Diamond 1 is not yet a selectable story place.

Add a validated destination reference to the shot plan when an action depends on a specific world target. The AI may choose from a compact list of available named places and targets; the app resolves the chosen ID from the selected world, never from AI-written coordinates or code. A scene should keep its chosen house across shots, and a household should keep its assigned house across scenes. Show the resolved name and location in Scene & Shot Planning and Scene Production, with a manual override and a clear error for a missing, unreachable or incompatible target. Generic scenes can continue to use the current place matching.

Acceptance should use a short story with two different named homes, a move from one home to a named public place, and actions at a specific doorway and object. Check that the same targets survive planning, preview and native video export, and that changing the world or moving an action invalidates only the affected approvals. This is proposed work; it is not implemented or video-verified.

## Roadmap

Each step is useful alone and ends with your review. Size: S small, M medium, L large.

| # | Step | What you get | Done when | Size |
|---|---|---|---|---|
| 1 | **Story Plan and script** | A plan you approve before any script. Writing in separate passes: plot, dialogue in each person's voice, then narration around them. Pauses allowed. A "cold reader" pass that sees only what the viewer has seen and says what it suspects. | The cold reader cannot name the twist early, but every clue makes sense afterwards. You prefer the new "Tuwing" script to the old one. | M |
| 2 | **Blueprint and continuity** | Facts per shot, World State, checks before drawing. | A dropped or teleported object is refused with the shot named. | L |
| 3 | **Blocking and acting** | People stand and move in town coordinates on real paths. Actions name a target: sit on that chair, ride as passenger, follow Noel, mend the tap. | A test story with 10 common actions plays each correctly. | L |
| 4 | **Camera and editing** | Camera chosen from intent: establishing, over the shoulder, reaction, reveal, holding still. Cuts follow the beats. | No blocked faces; every move has a stated reason. | M |
| 5 | **Voice, sound, music** | Delivery per line, real silences, room sound per place, music entering and leaving on beats. | You hear the difference on the two turns. | M |
| 6 | **Quality gate** | One report before export: story, continuity, visibility, sync. | A planted mistake of each kind is caught. | S |

**Start with step 1.** It is your biggest weakness, needs no change to the 3D world, and its ledger is the first part of the Blueprint.

Before step 1, score the current video on: suspicion built, narration repeating the picture, wrong actions, continuity breaks. That is the yardstick.

## What else is missing

- **Not every story needs a twist.** The Story Plan should pick a shape: mystery, slow family drama, or a quiet four-part story without a villain.
- **Character arcs:** what each person wants, hides and changes. Noel's guilt should be visible before it is explained.
- **Filipino speech:** po and opo, interrupted sentences, Taglish where a person would use it. A person still needs to read it; an AI check is not enough.
- **Opening seconds:** short videos are dropped early, so the first image should hold the question.
- **Real viewers:** two or three people saying where they guessed or got bored will tell you more than any automated score.

## Costs and limits

- Step 1 uses several AI calls where there is now one for the script. It uses the provider you choose, within your limits, with no silent switching.
- Checks done by the app cost nothing.
- No image generation and no paid service is needed.
- Facial expressions and gestures are limited by the current cartoon figures. Richer acting than that is a separate drawing project.
- Old projects stay as they are unless you choose to plan them again.
