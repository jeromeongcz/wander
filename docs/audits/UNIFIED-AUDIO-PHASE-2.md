# Unified Audio V1 — Phase 2 implementation report

**Branch:** `feature/unified-audio-intelligence-v1`<br>
**Base:** `main` at `75e8af325d42781683cd38c1a3622a777231a9f8`<br>
**VoiceStudio source reviewed:** `a9855fc026b9344b87f33d2ed39dc3a520329451`<br>
**Status:** implemented remotely; awaiting Phase 2 review. No merge performed.

## What changed

- Added supported VoiceStudio model install, status polling, cancellation and removal operations. Each operation is bound to a fresh plan fingerprint and requires a trusted local request. Downloads require a separate acknowledgment of model and dependency license disclosures. Jobs, operation records, resource leases and interrupted-operation recovery are used. VoiceStudio-reported incomplete models can be repaired through its own install endpoint. Removal refuses when the target is currently selected or the active model cannot be determined.
- Added a persistent catalog snapshot for VoiceStudio model IDs. It is backed up in the `audio-production` module, excludes machine-local installed/acceptance state, remains visible when a model is removed or disappears upstream, and is not treated as proof of installation after restore.
- Extended voice-version records with additive `model_id`, `model_version`, and `external_profile_id` fields. New VoiceStudio clone versions preserve the selected catalog identity, model version when VoiceStudio exposes it, external profile identity, reference transcript, model engine, language, source recording and consent record. Existing Zonos versions continue to use the same schema defaults and generation path.
- Added VoiceStudio selection to the guided clone flow for installed/supported catalog entries, with a required reference transcript. The authorized recording is posted only to the loopback VoiceStudio API after consent. Generated test clips are validated and stored in WanderHub's existing library/generation history, then the voice remains in the existing human review and approval flow.
- Added VoiceStudio narration for voice versions all pinned to that engine. It verifies model and external profile identity, records generated clips as pending takes, and preserves existing approval/rejection/history behavior. Mixed Zonos and VoiceStudio generation in a single run is refused with an actionable message; existing approved audio is preserved.

## Upstream API evidence and limits

The pinned upstream source exposes `GET /models`, `POST /models/install`, `GET /models/install/status`, `POST /models/install/cancel`, `DELETE /models/{repo_id}`, `GET /engines`, `GET/POST /profiles`, `GET /v1/models`, and `POST /v1/audio/speech`. Model installation uses VoiceStudio's model allowlist and its pinned `revision_for` helper. Its deletion path handles shared cache ownership.

The model catalog does not return the resolved immutable artifact revision or exact managed install directory. The confirmation shows both limitations rather than inventing them; byte sizes are labeled approximate when sourced from `size_gb`. There is no selected-revision update API. WanderHub offers no fabricated update control. Reinstall uses the revision selected by the pinned VoiceStudio service at that time. Repair is exposed only when VoiceStudio marks its own cache entry incomplete.

VoiceStudio's OpenAI speech API accepts an engine ID and profile ID, while the catalog reports model IDs separately. WanderHub therefore verifies the specific catalog model is installed, verifies the TTS backend and active model identify the requested model, and verifies the external profile's ID, name and transcript before making new audio. It does not silently activate another model or use a different external profile. If VoiceStudio cannot provide matching identity evidence, generation fails closed. The check does not make VoiceStudio settings atomic with an inference request; a person changing settings in VoiceStudio at the same instant remains an external concurrency limitation.

The current VoiceStudio catalog disclosures include noncommercial and unreviewed entries, including model dependencies. The acknowledgment in WanderHub is not upstream license acceptance or commercial authorization. No model was downloaded or run for this phase.

## Changed files

- `app/server/engine-management/index.mjs`, `app/server/index.mjs`
- `app/server/audio-production/engines/voicestudio/connection.mjs`
- `app/server/audio-production/profiles.mjs`, `clone.mjs`, `narration.mjs`
- `app/client/audio-clone.tsx`, `audio-engines.tsx`, `studio.css`
- `app/server/transfers/registry.mjs`
- `tests/helpers/app-fixtures.mjs`, `tests/unified-audio-phase2.test.mjs`
- `docs/audio/ENGINE-CAPABILITIES.md`, `INSTALLATION-LIFECYCLE.md`, `MODEL-LICENSES.md`
- `ROADMAP-UNIFIED-AUDIO-V1.md`, `PROGRESS.md`

## Verification

- `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium npm test`: 1,581 passed, 0 failed, 5 skipped (1,586 total; 890.4 seconds). The skips are platform-dependent installed voice/model checks on Linux/Windows. This suite used no model downloads or real inference.
- Targeted phase and transfer checks (`node --test tests/unified-audio-phase2.test.mjs tests/transfers-foundation.test.mjs tests/transfers-production.test.mjs`): 14 passed, 0 failed.
- `npm run typecheck`: passed.
- `npm run build`: passed; Vite printed the existing >500 kB chunk advisory.
- `git diff --check`: passed.
- No real VoiceStudio service, model download, model inference, quality evaluation, physical hardware, or macOS/Windows behavior was tested. The added mock tests do not establish production readiness.
- Existing full-suite baseline and native export caveat are documented in `PROGRESS.md`; this phase did not claim a full suite run.

## Remaining Phase 2 limitations

- VoiceStudio itself must already be installed and running; managed VoiceStudio application installation/service lifecycle is not implemented.
- VoiceStudio does not expose a client-selected revision or supported update endpoint through the pinned API. Updates to a selected version remain unavailable.
- External model install progress can only reflect the supported status endpoint fields. If VoiceStudio provides no total byte count, the UI must remain indeterminate.
- A profile imported to a different VoiceStudio service is marked usable only if its external ID, name and transcript match; WanderHub does not yet recreate profiles automatically. Stored reference audio and transcript remain available to guide a later approved recreation.
- Mixed-engine narration batches are not supported in one request; they fail safely and require separate generation runs.
- Model activation and exact voice quality are not physically validated. Zonos3 remains available unchanged.

Phase 3 has not started. Approval is required before continuing.
