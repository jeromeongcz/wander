# Edge TTS Voices in Scene Production > Audio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a scene's narrator, characters and line overrides speak with Microsoft Edge's online neural voices (Filipino and English), chosen in Scene Production > Audio next to the existing engines, so a whole video is narrated in minutes instead of hours.

**Architecture:** Edge voices are stock voices, not clones, so they follow the existing system-voice path (`mac:` / `win:` ids in `app/server/sequence/audio.mjs`), not the approved-profile path (`clone:`). A new id form `edge:<ShortName>` (for example `edge:fil-PH-BlessicaNeural`) is spoken by a new module `app/server/audio/edge-voice.mjs` that returns WAV bytes, a duration and caption cues, like the Windows voice runner. The voice is offered only after an explicit, default-off opt-in setting, because every line's text is sent to Microsoft.

**Tech Stack:** Node 24+ ESM (`.mjs`), node:test, ffmpeg already used by the app (`formatPath('ffmpeg','FFMPEG')`), React + TypeScript for the picker. Transport (npm package or a small own WebSocket client) is decided in Task 0.

**Spec:** The chat request ("add Edge TTS directly in Scene Production > Audio") plus `AGENTS.md`. There is no separate design doc; Task 0 settles the one open technical question.

## Global Constraints

- `AGENTS.md`: "Use supported provider integrations only; no silent fallback." An Edge failure is shown as an error. It never switches to another voice or engine.
- `AGENTS.md`: "No mandatory ... paid APIs." Edge TTS is free and optional. Nothing else may depend on it.
- `AGENTS.md`: "Every asynchronous action must integrate universal progress from the beginning." Edge generation runs inside the existing audio generation jobs and reports through them.
- The app's promise is that everything stays on this computer. Edge voices break that for the lines they speak, so: off by default, labelled "online" wherever shown, and no network call is ever made while the setting is off.
- Edge TTS is an unofficial Microsoft endpoint (the one the Edge browser uses). It may change or be blocked. The setting text and `AI-PROVIDERS.md` must say so.
- No voice cloning, no child voice, no new image or engine-model features. Scope is Scene Production > Audio only (not Voice Cloning, Voice Profiles or the Narration screen).
- CRLF files: edit with the Python `newline=''` method used elsewhere in this repo. Browser tests need `WANDERER_BROWSER` set and `npx vite build` first.
- Never send a real line to Microsoft in tests. Tests use an injected fake transport. The one live check is Task 0 and Task 6, each only after the user approves the exact sentence.

## Review Focus

1. **The service is unreachable, blocked or times out** (offline, firewall, Microsoft changes the endpoint): the line fails with one plain sentence ("The Edge voice service did not answer. Nothing was generated and no other voice was used."), the job ends as failed, no other voice speaks. Pinned in Task 1.
2. **The setting is off while a project already uses an `edge:` voice:** no network call, generation refuses with "Online voices are turned off in Audio settings", and the voice stays selected (it is not silently replaced). Pinned in Task 2.
3. **Text that breaks SSML:** `&`, `<`, `>`, quotes, Filipino accents, emoji and a 6-character line must be escaped and spoken, not rejected or truncated. Pinned in Task 1.
4. **Cancelling mid-batch:** cancelling a job stops further requests at once and leaves earlier approved takes untouched. Pinned in Task 3.
5. **Regeneration cost and privacy:** speaking the same text with the same voice reuses the saved take and sends nothing; changing the voice or the pace makes a new take. Script text is never written to logs or error messages. Pinned in Task 3.

---

### Task 0: Live check and decision (no merged code)

**Files:**
- Create: `docs/superpowers/plans/2026-12-23-edge-tts-voices-spike.md` (the written result, 1 page)

**Interfaces:**
- Consumes: nothing.
- Produces: the decision recorded in the spike note, used by Task 1: (a) which transport, (b) the exact voice list for `fil-PH` and `en-PH`/`en-US`, (c) the audio format returned and the ffmpeg arguments to turn it into mono 48 kHz WAV, (d) whether word-boundary events are available for captions.

- [ ] **Step 1: Ask the user to approve one test sentence** (the first Missing Remittance sentence, "Apat na araw lang ako sa bahay.") being sent to Microsoft. Do not continue without a yes.
- [ ] **Step 2: Compare two transports in a scratch directory outside the repo:** an existing npm package that implements the Edge protocol, and a minimal own client using Node's built-in `WebSocket`. Check each can set the headers and the signed token the service now requires, produce audio for the sentence with `fil-PH-BlessicaNeural` and `fil-PH-AngeloNeural`, and list voices.
  Expected: at least one transport returns playable audio. Record time per line.
- [ ] **Step 3: Pick the transport.** Prefer the own client when it is under about 150 lines (no new dependency to maintain against a moving endpoint). Otherwise use the smallest maintained package, pinned to an exact version. Record the reason in the spike note.
- [ ] **Step 4: Write the spike note and commit it.**

```bash
git add docs/superpowers/plans/2026-12-23-edge-tts-voices-spike.md
git commit -m "Edge TTS: record the live check and the transport decision"
```

### Task 1: The Edge voice module

**Files:**
- Create: `app/server/audio/edge-voice.mjs`
- Test: `tests/edge-voice.test.mjs`

**Interfaces:**
- Consumes: the Task 0 decision; `defaultDelivery` from `app/server/audio/delivery.mjs` (`pace`, `pause`); ffmpeg path via `formatPath('ffmpeg','FFMPEG')` from `app/server/export/native.mjs`; `captionCues` from `app/server/audio/engine.mjs`.
- Produces:
  - `edgeVoiceId = name => 'edge:' + name` and `edgeName = id => id.slice(5)`.
  - `listEdgeVoices({ transport, cache }) -> Promise<{id, name, label, locale, gender}[]>` (id is `edge:<ShortName>`; cached on disk for 7 days; only called when the setting is on).
  - `runEdgeSpeech(text, voiceId, signal, delivery, { transport } = {}) -> Promise<{ bytes: Buffer /* WAV */, duration: number, phones: [], engine: 'Edge online voice' }>`.
  - `transport` is an injectable object `{ voices(), synthesize({ ssml, signal }) -> Promise<Buffer> }` so tests never touch the network.

- [ ] **Step 1: Write failing tests** in `tests/edge-voice.test.mjs` with a fake transport:
  - `escapes ampersands, angle brackets and quotes in the text before sending` (assert the SSML the fake receives contains `&amp;`, `&lt;`, and the Filipino word `bahay` intact).
  - `speaks a 6 character line and a 112 character line` (both return audio with `duration > 0`).
  - `maps delivery pace to a speaking rate` (pace 1 → `+0%`, pace 0.8 → `-20%`, pace 1.25 → `+25%`).
  - `a transport failure becomes one plain sentence and keeps the script text out of the message` (assert message equals the sentence in Review Focus 1 and does not contain the input text).
  - `an aborted signal stops before sending` (fake records zero calls).
  - `lists voices with locale and gender and reads them from the cache the second time` (fake `voices()` called once).
- [ ] **Step 2: Run and see them fail**
  Run: `node --test tests/edge-voice.test.mjs`
  Expected: FAIL, module not found.
- [ ] **Step 3: Implement the module** to the signatures above. WAV conversion with one ffmpeg call (`-ac 1 -ar 48000`), duration from the converted file with the existing `probe`. Request timeout 30 s. One retry only for a connection reset, never for an HTTP refusal.
- [ ] **Step 4: Run and see them pass**
  Run: `node --test tests/edge-voice.test.mjs`
  Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add app/server/audio/edge-voice.mjs tests/edge-voice.test.mjs
git commit -m "Edge TTS: a voice module with an injectable transport"
```

### Task 2: The opt-in setting

**Files:**
- Modify: `app/server/audio-production/library.mjs` (settings defaults near the `audio_production_settings` read at line ~106 and write at ~120), the route that exposes audio settings in `app/server/index.mjs`
- Test: `tests/edge-voice-setting.test.mjs`

**Interfaces:**
- Consumes: existing settings store (`audio_production_settings`, JSON values).
- Produces: setting key `onlineVoices` (boolean, default `false`) readable and writable through the existing audio settings endpoint, and `onlineVoicesEnabled(): boolean` for Task 3.

- [ ] **Step 1: Write failing tests:** `onlineVoices is off by default`, `onlineVoices can be turned on and off and survives a restart`, `a non-boolean value is rejected with 400`.
- [ ] **Step 2: Run and see them fail**
  Run: `node --test tests/edge-voice-setting.test.mjs` Expected: FAIL.
- [ ] **Step 3: Add the key** to the settings defaults and validation next to the existing keys.
- [ ] **Step 4: Run and see them pass.** Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add app/server/audio-production/library.mjs app/server/index.mjs tests/edge-voice-setting.test.mjs
git commit -m "Edge TTS: an online voices setting, off by default"
```

### Task 3: Wire Edge voices into scene audio

**Files:**
- Modify: `app/server/sequence/audio.mjs` (`voiceOptions`, `englishVoiceEngine`, `buildAudio` speech branch at line ~58-64, `auditionSpeech`), `app/server/sequence/production.mjs` (`checkChoice` at line ~1884, the voice-gender list at line ~1738, voice label at line ~1926), `app/server/sequence/narrator-pick.mjs` (`systemVoiceGender` for edge ids)
- Test: `tests/edge-voice-sequence.test.mjs`

**Interfaces:**
- Consumes: Task 1 `listEdgeVoices`, `runEdgeSpeech`, `edgeVoiceId`; Task 2 `onlineVoicesEnabled()`.
- Produces:
  - `voiceOptions()` stays synchronous and lists only the static, cached `edge:` voices when the setting is on (the list is refreshed by a separate async `refreshEdgeVoices()` that the sheet endpoint awaits once before building the options).
  - `buildAudio` speaks an `edge:` voice for English and Filipino lines when the voice's locale matches the project language; result shape equals the Windows voice result, with `captions = captionCues(line, duration, [])`.
  - `englishVoiceEngine('edge:…') === 'Edge online voice'`.
  - Take keys: `audioKey` already includes the voice id, so a different Edge voice makes a new take; the same voice and text reuses the saved one.

- [ ] **Step 1: Write failing tests** with an injected fake transport:
  - `an edge voice is not offered while online voices are off, and no request is made`
  - `a Filipino project accepts a fil-PH edge voice and refuses an en-US edge voice`
  - `a line spoken with an edge voice is saved as a take with the Edge engine name and caption cues`
  - `generating the same line twice with the same voice sends one request`
  - `with the setting off, a project that already uses an edge voice refuses to generate and keeps the voice selected` (Review Focus 2)
  - `cancelling a batch stops further requests and keeps earlier takes` (Review Focus 4)
  - `a voice list failure leaves the other voices working and shows no edge voices`
- [ ] **Step 2: Run and see them fail**
  Run: `node --test tests/edge-voice-sequence.test.mjs` Expected: FAIL.
- [ ] **Step 3: Implement.** In `buildAudio`, branch on `voice.startsWith('edge:')` before the `language==='English'` gate. In `checkChoice`, an `edge:` voice is valid when it is in `voiceOptions()` and its locale starts with the project language code (`fil` for Filipino, `en` for English). Gender for automatic casting comes from the voice list, through `systemVoiceGender`.
- [ ] **Step 4: Run and see them pass, plus the existing sequence audio tests**
  Run: `node --test tests/edge-voice-sequence.test.mjs tests/sequence-*.test.mjs` Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add app/server/sequence tests/edge-voice-sequence.test.mjs
git commit -m "Edge TTS: scene audio can speak an edge voice"
```

### Task 4: The Audio tab picker and the opt-in switch

**Files:**
- Modify: `app/client/scene-production/voice-picker.tsx` (add the `Edge (online)` engine, tag it "online"), `app/client/scene-production/production-types.ts` (option type gains optional `locale` and `gender`), `app/client/scene-production/narrator-voice-card.tsx` and `voice-generator-card.tsx` (nothing to change if they only use `VoicePicker`; verify), the audio settings panel that already holds the other audio switches
- Test: extend `tests/browser-stick-scene.mjs` (picker part), add `tests/browser-edge-voices.mjs`

**Interfaces:**
- Consumes: sheet `voiceOptions` entries with ids starting `edge:`; the audio settings endpoint from Task 2.
- Produces: engine list `VoxCPM2 / VoiceStudio / Edge (online) / System voices`. While the setting is off, Edge shows as "Edge (online) · turned off" with the sentence "Sends each line's text to Microsoft. Off by default." and a switch that turns it on. A "Listen" sample uses the existing audition call.

- [ ] **Step 1: Write the failing browser test:** with the setting off the Edge engine says it is turned off and lists no voices; after switching it on a fake-transport server lists Blessica and Angelo; choosing Blessica for a character saves `edge:fil-PH-BlessicaNeural`; the page at 390 px wide has nothing past the right edge.
- [ ] **Step 2: Run and see it fail**
  Run: `npx vite build && node tests/browser-edge-voices.mjs` (with `WANDERER_BROWSER` set) Expected: FAIL.
- [ ] **Step 3: Implement** the engine group and the switch with the existing pill and switch styles from the Captions panel (`cap-switch`).
- [ ] **Step 4: Run and see it pass; run `npx tsc --noEmit`.** Expected: PASS, no type errors.
- [ ] **Step 5: Commit**

```bash
git add app/client tests/browser-edge-voices.mjs
git commit -m "Edge TTS: pick Edge online voices in the Audio tab"
```

### Task 5: Documentation and progress

**Files:**
- Modify: `AI-PROVIDERS.md` (one section: what Edge voices are, unofficial, online, off by default, no fallback), `PROGRESS.md` (newest entry first)

- [ ] **Step 1: Write both entries,** stating exactly what was and was not verified.
- [ ] **Step 2: Commit**

```bash
git add AI-PROVIDERS.md PROGRESS.md
git commit -m "Edge TTS: document the online voices and record progress"
```

### Task 6: Acceptance on the real project

- [ ] **Step 1: Ask the user to approve sending the 47 Missing Remittance lines (about 2,400 characters) to Microsoft.** Do not start without a yes.
- [ ] **Step 2: Restart the server on the branch build (no new browser tab), turn the setting on, assign Blessica to Mara and Aunt Lita and Angelo to Nico and the narrator, and generate all lines.**
  Expected: all 47 lines produce audio; record total wall time (the working estimate is minutes, not hours; unverified), the number of failed lines, and the longest line.
- [ ] **Step 3: Listen** to a narrator line, a Mara line and a Nico line on the phone and note quality honestly in `PROGRESS.md`.
- [ ] **Step 4: Run the targeted suites:** `node --test tests/edge-voice*.test.mjs tests/sequence-*.test.mjs`, the Scene Production browser test, `npx tsc --noEmit`.
  Expected: green; list any pre-existing red tests by name, unchanged from before.
- [ ] **Step 5: Stop at the phase boundary** for the user's review. No merge to `main` without approval.

## Out of scope (named so they are not assumed)

- Using Edge voices in the Narration screen or Voice Cloning. The router there is built around approved clone profiles.
- Word-level caption timing from Edge's boundary events (captions use even splitting like the system voices; a possible later task if Task 0 shows the events are available).
- A child voice, voice cloning, or any fallback to another engine when Edge fails.
