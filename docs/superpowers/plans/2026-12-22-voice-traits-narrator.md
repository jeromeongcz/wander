# Voice Traits and Automatic Narrator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every voice profile carries a gender and an age group (Adult or Child) that you can edit and that are guessed when you clone; when the story is planned, the AI also says whether the narrator is a he or a she and an adult or a child, and wander picks the matching voice for the narrator by itself.

**Architecture:** Two optional columns on `voice_profiles` hold the traits. A small pure function guesses them from the cloning sample's speaking pitch (no download). The story-planning step (`narrativeSchema`) gets one more field, `narrator`, and a pure `pickNarrator` function chooses the best approved voice. The pick is saved once as the project's narrator voice, so it is visible and editable, never a hidden default.

**Tech Stack:** Node 24 server (`app/server/audio-production`, `app/server/creative`, `app/server/sequence`), React + TS client, `node --test`.

**Spec:** This conversation. Decisions from you: edit traits on a profile; detect age and gender when cloning; detect from the story whether the narrator is she or he and the narrator's age; use that to pick the narrator.

## Global Constraints

- Traits are optional. Not specified is always allowed and never blocks cloning or narration.
- Nothing new is downloaded or installed. No paid or extra AI request: `narrator` is one more field in the story-planning answer that is already requested.
- The pitch guess is shown as a guess ("Guessed from the sample, please check") and is never saved as fact without the person's create/save click.
- An automatic pick never replaces a narrator voice you chose, and never changes recordings already approved.
- Never delete user files or database rows; columns are added with the same additive pattern `profiles.mjs` already uses.
- Branch `feature/voice-gender-narrator`. One commit per task. No merge to main without approval. `npm run typecheck` passes.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Decisions I made (change any before we start)

1. **Values:** gender is `male`, `female` or not specified; age group is `adult`, `child` or not specified. A child's pitch does not say the child's gender, so the guess leaves gender empty for a child.
2. **Guess method:** speaking pitch (median fundamental frequency of the voiced parts): under 165 Hz adult male, 165 to 255 Hz adult female, over 255 Hz child. These are rules of thumb; a low-voiced woman or a high-voiced man can be guessed wrong, so it is always editable.
3. **Narrator from the story:** the AI plan returns `narrator: { gender, ageGroup }` with each value allowed to be `unspecified`. Existing projects have no value and keep working as today.
4. **Matching order:** an approved cloned voice with the same gender and age group, then one with the same gender only, then a system voice (Windows/macOS) of the same gender, else nothing is picked and today's default stays.
5. **When it happens:** once, when the narrator is detected and the project has no chosen narrator voice. The pick is saved as the narrator voice and labelled "Picked automatically".

## Review Focus

- A recording with no clear pitch (noise, whisper, music) → no guess, fields stay Not specified.
- A story with no clear narrator, or an AI answer missing `narrator` → treated as unspecified, nothing picked, no error.
- Several matching voices → the most recently updated approved one wins, deterministic.
- A project that already has a chosen or overridden narrator voice → never changed.
- A voice edited to Child/Adult after being picked → the saved pick stays until you change it.

## File Structure

- Modify `app/server/audio-production/profiles.mjs`: columns, `update`, output.
- Create `app/server/audio-production/voice-traits.mjs`: `guessTraits`.
- Modify `app/server/audio-production/voice-studio-intake.mjs`: guess on prepare, save on create.
- Modify `app/server/index.mjs`: profile update route accepts traits.
- Modify `app/client/voice-studio-clone.tsx`, `app/client/voice-profile-list.tsx`: select fields and tags.
- Modify `app/server/creative/staged.mjs` (+ where the narrative is saved): `narrator`.
- Create `app/server/sequence/narrator-pick.mjs`: `pickNarrator`; modify `app/server/sequence/production.mjs` to save the pick; modify `app/client/scene-production/narrator-voice-card.tsx` for the label.
- Tests: `tests/voice-traits.test.mjs`, `tests/voice-profile-traits.test.mjs`, `tests/narrator-pick.test.mjs`, additions to `tests/voice-studio-*.test.mjs`, `tests/browser-voice-studio.mjs`.
- Modify `PROGRESS.md`.

---

### Task 1: Traits on voice profiles

**Files:** Modify `app/server/audio-production/profiles.mjs`, `app/server/index.mjs` (the `PUT /api/audio-production/profiles/:id` route); Test `tests/voice-profile-traits.test.mjs`.

**Interfaces:**
- Produces: `profiles.update(profileId, { name?: string, gender?: 'male'|'female'|null, ageGroup?: 'adult'|'child'|null }) -> profile`; `profile.gender` and `profile.ageGroup` (null when not set) in `list()`; `profiles.create({ name, language, gender?, ageGroup? })`.

- [ ] **Step 1: Write failing tests:** `a new profile has no traits`; `update sets and clears gender and age group`; `update rejects other values (400)`; `update with only a name keeps the traits`; `rename still works`; `existing databases gain the columns without losing profiles` (create a store, insert a profile, call `createVoiceProfiles` again).
- [ ] **Step 2: Run** `node --test tests/voice-profile-traits.test.mjs`. Expected: FAIL, `update is not a function`.
- [ ] **Step 3: Implement** nullable `gender TEXT` and `age_group TEXT` via the existing `ALTER TABLE … ADD COLUMN` guard; `update` validates against the allowed values; the PUT route calls `update` with the JSON body (a body with only `name` behaves as before).
- [ ] **Step 4: Run** the same command plus `node --test tests/voice-studio-create.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "voice profiles: gender and age group"`.

### Task 2: Guess traits from the cloning sample

**Files:** Create `app/server/audio-production/voice-traits.mjs`; Modify `voice-studio-intake.mjs`; Test `tests/voice-traits.test.mjs`, `tests/voice-studio-intake.test.mjs`, `tests/voice-studio-create.test.mjs`.

**Interfaces:**
- Produces: `guessTraits(wav: Buffer) -> { gender: 'male'|'female'|null, ageGroup: 'adult'|'child'|null, pitchHz: number|null }` (pure, reads 16-bit mono PCM WAV); `intake.status(draftId)` gains `guess: { gender, ageGroup }`; `intake.create(draftId, { …, gender?, ageGroup? })` stores them on the profile.

- [ ] **Step 1: Write failing tests:** a 120 Hz voiced tone → `male`/`adult`; 210 Hz → `female`/`adult`; 320 Hz → gender `null`, `child`; silence and white noise → all null; a stereo or non-PCM file → all null without throwing; `status` carries the guess; `create` stores the chosen traits (not the guess unless sent).
- [ ] **Step 2: Run** `node --test tests/voice-traits.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `guessTraits`: 40 ms frames, keep frames above an energy gate, autocorrelation pitch search 70 to 500 Hz with a clarity threshold, median of the kept frames, then the thresholds in Decision 2; fewer than 10 usable frames → all null.
- [ ] **Step 4: Run** the three test files. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "voice cloning: guess gender and age group from the sample"`.

### Task 3: Edit and show traits in the page

**Files:** Modify `app/client/voice-studio-clone.tsx`, `app/client/voice-profile-list.tsx`; Test `tests/browser-voice-studio.mjs`.

- [ ] **Step 1: Extend the browser test:** after upload the Age and Voice selects are prefilled from the guess and a note says "Guessed from the sample, please check"; choosing Child changes the permission statement to the guardian wording; the created card shows "Adult · Female"; **Edit** on a card changes name, Age and Voice together and the tag updates; Not specified shows no tag.
- [ ] **Step 2: Run** `node tests/browser-voice-studio.mjs` with `WANDERER_BROWSER` set. Expected: FAIL.
- [ ] **Step 3: Implement** the two selects (Voice: Male, Female, Not specified; Age: Adult, Child, Not specified), the tag, and **Edit** replacing **Rename** (name plus the two selects, Save/Cancel).
- [ ] **Step 4: Run** the browser test, `npm run typecheck`, `npm run build`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** `git commit -m "voice profiles: edit and show gender and age"`.

### Task 4: The story says who the narrator is

**Files:** Modify `app/server/creative/staged.mjs` (`narrativeSchema`, `narrativePrompt`, the cleaning step near line 578) and wherever the saved narrative is stored (found in the first step); Test `tests/narrator-detect.test.mjs`.

**Interfaces:**
- Produces: the saved narrative has `narrator: { gender: 'male'|'female'|'unspecified', ageGroup: 'adult'|'child'|'unspecified' }`; `narratorOf(narrative) -> { gender: 'male'|'female'|null, ageGroup: 'adult'|'child'|null }` (null for unspecified or missing).

- [ ] **Step 1: Write failing tests:** the schema accepts the three values and rejects others; a plan with no `narrator` is accepted and `narratorOf` gives nulls; the prompt text tells the AI to decide the narrator from the story and use `unspecified` when the narrator is a neutral voice; saved narrative keeps the field when scenes are re-planned.
- [ ] **Step 2: Run** `node --test tests/narrator-detect.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema field (optional in validation so old answers still pass), the prompt rule, and `narratorOf`. First find where the narrative is persisted and record that in the ledger.
- [ ] **Step 4: Run** the new test and `node --test tests/*staged*.test.mjs tests/creative*.test.mjs`. Expected: PASS, no other creative test changes.
- [ ] **Step 5: Commit** `git commit -m "story plan: who is narrating"`.

### Task 5: Pick the narrator voice automatically

**Files:** Create `app/server/sequence/narrator-pick.mjs`; Modify `app/server/sequence/production.mjs` (where a narrative is saved or approved, next to the `sequence_voices` writes at about line 1840), `app/client/scene-production/narrator-voice-card.tsx`; Test `tests/narrator-pick.test.mjs`.

**Interfaces:**
- Consumes: Task 1 traits, Task 4 `narratorOf`, `profiles.offered()`, `voiceOptions()` (system voices carry a gender).
- Produces: `pickNarrator(narrator, { cloned: Array<{ id: string, gender, ageGroup, updated: number }>, system: Array<{ id: string, gender }> }) -> string | null`.

- [ ] **Step 1: Write failing tests:** exact gender+age match wins; same gender only is the second choice; several matches pick the most recently updated; a system voice of the same gender is the third choice; unspecified narrator → null; no candidates → null; the project's saved narrator voice is never replaced; a pick is saved once and labelled automatic (`from: 'automatic'`).
- [ ] **Step 2: Run** `node --test tests/narrator-pick.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `pickNarrator` (pure) and the one-time save when a narrator is detected and `sequence_voices` has no narrator row; the card shows "Picked automatically: adult woman" and the existing voice choice still overrides it.
- [ ] **Step 4: Run** the new test and `node --test tests/voice-clone-overrides.test.mjs tests/sequence*.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "narration: pick the narrator voice from the story"`.

### Task 6: Check it on this PC and record it

- [ ] **Step 1: Real check:** run `guessTraits` on the 18-second samples of your two recordings and show the guesses (nothing is saved unless you tell me).
- [ ] **Step 2: Run** `npm run typecheck`, `npm run build`, every new test file, and the browser test; list any failure by name.
- [ ] **Step 3: Add a PROGRESS.md entry** (what works, what was checked, what was not) and commit `git commit -m "progress: voice traits and automatic narrator"`.

## Not in this plan

A trained age/gender model (needs a download), traits for character voices (only the narrator is matched), teen/senior groups, and changing a narrator voice you already chose.
