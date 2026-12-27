---
name: storybook-character
description: Use when the user gives a character sheet, turnaround or picture of a person for WanderHub's Storybook Cartoon 3D style, or asks to add, redraw or fix one of its people (body, face, hair, shoulders, arms, ponytail, clothes), or when such a person shows gaps, squared shoulders, detached sleeves, oversized hands or a broken side view.
---

# Storybook character

Turn a picture of a person into one drawn in code: four views that agree, joints that bend without gaps, chosen by stories and by hand. The user approves pictures before anything is committed.

## Rules

- Draw it as shapes in code. The user's picture is only looked at: never store, trace automatically, crop or embed it.
- Do not export a video or run `*-export.test.mjs` unless the user asks.
- Change only what the user named. Approved faces, hair, outfits, colours and proportions stay as they are.
- Work in a worktree on a `feature/` branch. Commit, merge, push and restart only after the user approves the pictures.
- Before the first change, save `turn` sheets of the people you will touch, to compare with later.

## Where things are

All in `app/shared/stick/`:

| File | Holds |
|---|---|
| `bookrig/people.mjs` | People with a drawing of their own: `people` (`body`, `head`, `hair`), `LOOKS`, `kindOf` |
| `bookrig/family.mjs` | `FAMILY` measures for father, mother and child; all body parts; `rigParts(who,view)` with draw order |
| `bookrig/heads.mjs`, `bookrig/wigs.mjs` | Family heads; hairstyles, and tails as the separate part `hair_tail` |
| `bookrig/assemble.mjs` | Joins the parts; `trialPoses` are the check poses |
| `art/storybook.mjs`, `art/storybook-head.mjs` | The same person acting in a video: walking, sitting, talking |
| `hints.mjs` (`storybookPeople`) | Which person a story gets; the story's own hair and clothes win |
| `ready-looks.mjs`, `.d.mts` | What the user can choose by hand |

## Which change is it?

| Request | Change |
|---|---|
| Other clothes or colours | Usually none: `garment`, `sleeve`, `lower` and colours come from the story |
| A new hairstyle | First a row in [hairstyles.md](hairstyles.md): hairline, part, crown, fringe, sides, nape, colour, tie. Then the four views of that row: an entry in `CUTS` of `hair-designs.mjs` for short hair (one `outer` outline gives front and back), or in `more-wigs.mjs` (`MEN`, `WOMEN`). `back` is drawn as seen from behind, `left` is the left side of an uneven cut, `within` keeps the locks inside the outline, `streaks` are flat shades, `fade` lets the skin through, `flowers` lie over a bun. Then a look at the end of `ready-looks.mjs`; `silver` gives it its own colour. `storybook-cartoon.test.mjs` compares crown, width, depth and length of the four views |
| Fix one person | That person's measures or paths |
| Same fault on several people | The shared function in `family.mjs`, then check all of them |
| A new body, age or face | A new entry in `people`, all steps below |

## Steps for a new person

1. **Read the sheet.** Note heights above the ground (crown, chin, neck, shoulder, waist, hip, knee, ankle), widths, hair masses, clothes and colours. The sheet may cut off the feet; draw them anyway.
2. **`body`.** Copy the nearest person. `who` is the family member whose clothes are fitted; each `fit` row is `[their height, own height, width from the front, width from the side, how far back from the side (optional)]`, from top to bottom. `placket:true` makes the shirt a polo. `trim` is the edge of a sleeve, `apron` a colour for an apron over a blouse and a skirt, `wing` a collar shape of its own, `throat` a thicker neck for a wide chin.
3. **`head`.** Front shapes, then `side`. `ys` pairs side heights with front heights so eyes, nose, mouth and chin agree. `side.eye` is `[x, y, width, height, pupil half width, pupil half height]`.
4. **`hair`.** `mass`, `locks`, `strands`, then `behind`, `rear`, `side`; `combed` are strands of its own from behind. `bun.front` moves a bun sideways from the front; `tail.over` lays a tail or braid over the shoulder, in front of the clothes. Give it a new `id`.
5. **Make it reachable.** Add it to `LOOKS` and `kindOf`. `kindOf` needs a flag that a story can set, so add that to `hints.mjs` too. In `ready-looks.mjs` add it at the END under `Storybook characters`: projects save the number of a look. Names must be unique in the whole list ("Grandfather" is taken). A third value names their hairstyle, so other characters can have it too; leave it out for hair that fits only that head, such as a receding hairline.
6. **Add the id** to `PEOPLE` in `scripts/storybook-rig.mjs` (and to `GOWNED` for a skirt or dress), and extend the test of the people in `tests/storybook-cartoon.test.mjs`. `tests/browser-artwork-style.mjs` counts the cards of the tab.
7. **Look, correct, look again** with the sheets below. Then check, update PROGRESS.md and send the pictures.

## What makes shoulders, arms and tails right

- The shoulder slopes from the collar into the sleeve. Tune `shoulder`, `x.shoulder`, `r.shoulder` and `spread` (`[upper arm, forearm]` angles at rest). Do not stretch the shoulder ball: that makes it square.
- The arm turns at a pivot under the sleeve. The bare upper arm reaches up to that pivot, so nothing opens when it is raised.
- Upper arm, forearm and hand are three parts with round overlaps. One set of lengths, widths and `cuffed` (`[sleeve length, outer half width, inner half width]`) serves all views.
- `hand` is a scale. If hands look too big, lower it, and keep `r.wrist` at 21 × `hand`.
- From the side, the far arm is drawn behind the torso and the near arm in front. Both always exist.
- A single ponytail hangs at `x:0`, the middle of the nape. From behind it is drawn over the clothes and the arms; from the front it is behind everything.

## Size in a scene

A turnaround does not show size: every sheet fills its cell. `UNIT` in `art/storybook.mjs` turns rig heights into scene heights, and a child is drawn at 0.75 of that (`child` in `build.mjs`). Compare people side by side in `scene`: the boy and the little girl are equally tall, about 65% of their grandmother; the cousins are older, about 73%. The girl has the boy's body and head size.

## Pictures

Run from the root of the worktree and write to the scratch folder. Open every picture and look at it.

```bash
export HYPERFRAMES_BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
node .claude/skills/storybook-character/scripts/sheets.mjs turn  out.png teenboy,teengirl
```

| Sheet | Shows |
|---|---|
| `turn` | Full figures down to the feet, four views |
| `hair` | Four views and close-ups from behind and the side (first person only) |
| `arms` | Down, raised, bent and reaching, in four views (first person only) |
| `parts` | Both arms in pieces, pivots and drawing order (first person only) |
| `scene` | Up to five people standing, from behind, walking, waving, pointing and sitting in the app's own drawing |
| `faces` | Calm, talking, blinking and every expression, close up, in the app's own drawing (up to two people) |

Hairstyles have a script of their own: `node .claude/skills/storybook-character/scripts/hairs.mjs rigs/hairstyles all` writes one transparent 1024 x 1024 picture for each hairstyle and view, and the review sheets made from them (`rigs/` is not committed). The app does not use these pictures: it draws the hair as shapes at the size of the video.

`scene` is not optional. The app draws moving heads with other code than the rig, so a perfect turnaround can still have a broken walk.

## Checks

```bash
node scripts/storybook-rig.mjs <scratch folder> <who>
node --test tests/storybook-rig.test.mjs tests/storybook-cartoon.test.mjs tests/filipino-looks.test.mjs
npx tsc --noEmit
```

The rig check takes about 30 seconds a person and must say `54 poses, 0 failed`. Run at most two at once. Changes to shared files (`family.mjs`, `wigs.mjs`, `hints.mjs`, `build.mjs`) need the check for everybody and the other `tests/stick-*.test.mjs` without exports. For the Assets page: `npx vite build`, then `WANDERER_BROWSER` set to the same Chrome and `node tests/browser-artwork-style.mjs`.

## Common mistakes

| What you see | Cause |
|---|---|
| Huge skin area or a long line from the eye when walking | Side eye or mouth on the wrong scale: `KIN` in `storybook-head.mjs` |
| Gap at the waist when sitting | The `sit` skirt does not reach the belt of a dress |
| No neck from the side | The collar rows of `fit` too high or too far forward: lower them, use the fifth value |
| Small see-through slivers between arm and waist | `spread` too wide or the waist row of `fit` too narrow |
| Small see-through specks at the neck | Collar too high, nape hair too short, or a neck too narrow for the chin when the head turns: `throat` |
| A sleeve is wider in one view | A width given per view instead of once in `cuffed` |
| Stubble or eyelashes the sheet does not have, only in `scene` | `storybook-head.mjs` adds them by age and gender |
| Eyes half closed in one picture | A blink: draw another moment before changing the eyes |
| Face looks right in `turn`, wrong in `scene` | `eye` and its brows in `storybook-head.mjs` draw the moving face: compare both close up |
| A child as tall as a grown-up | `child` in `build.mjs` or `UNIT` in `art/storybook.mjs` |
| Works in the rig, missing in the app | `kindOf`, `LOOKS` or `ready-looks.mjs` forgotten |
| Tests fail that you did not touch | `HYPERFRAMES_BROWSER_PATH` not set in the worktree |

## Asking for approval

Send the pictures with `SendUserFile`: `turn`, `arms`, `faces` and `scene`, plus `hair` or `parts` when that was the request. Say what changed, what was left alone and what was not checked. Then ask one question: whether to commit, merge, push and restart.
