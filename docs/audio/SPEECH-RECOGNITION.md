# Speech recognition and recording evidence

## Current path

WanderHub keeps the existing `whisper-cli` recognition flow as the supported timed-word path. It converts the supplied recording to 16 kHz mono with FFmpeg, invokes whisper.cpp with one-word segments, parses the JSON offsets, and returns the existing `{engine, model, modelVersion, language, words}` result. The current invocation uses `-ng`, so it requests CPU inference. No GPU acceleration is claimed.

The user selects an installed model explicitly. Installing a model never changes the active selection. An unavailable selected model stays unavailable until the user installs that exact catalog entry or explicitly selects another installed one. Recognition records its model revision with the original word list in `audio_source_words`.

## Catalog evidence

The initial catalog is sourced from the `ggerganov/whisper.cpp` Hugging Face repository at snapshot revision `5359861c739e955e79d9a303bcbc70fb988958b1`. Artifact names, byte counts and SHA-256 LFS object digests are code-pinned in `app/server/audio/recognition/catalog.mjs`. The current entries are Tiny, Base, Small, Medium, Turbo Q5, Large V3 Q5, Turbo and Large V3. The source revision, checksum, exact filename and size are shown in the installation confirmation.

The upstream model card reports MIT. Each entry nevertheless displays commercial eligibility as requiring separate review; the catalog does not grant rights to a particular production use. Every configuration remains `Benchmark required` until actual inference and quality/performance checks are recorded. English and Filipino/Tagalog are listed as model-language support; Taglish quality has not been validated.

## Install, activate and remove

The permanent catalog is separate from `speech_recognition_installations`. Each operation requires confirmation bound to a plan hash covering the exact model, source, revision, byte count, checksum, active selection and target. Install also requires explicit acknowledgement of the license disclosure. The server accepts only the code-pinned source and approved HTTPS redirect hosts, checks free space, enforces the exact byte count and SHA-256 digest, and promotes a temporary file only after verification. Failed or cancelled downloads are cleaned up and are not registered as installed. Progress and terminal state use the existing Jobs system and persist in `speech_recognition_operations`.

Activation verifies the file again when its size or modification time changes. Uninstall is limited to WanderHub-owned files, refuses the active model, and uses the shared resource lease. It removes only the model file and local installation record. Catalog entries, transcript evidence, projects, approvals, captions and production audio remain. Reinstall is available for every catalog entry while the pinned upstream source remains available.

Restored installation metadata is not proof that model bytes exist on the restored computer. Restore clears its local path and marks it `missing-files`; the permanent catalog remains available. Only `whisperActiveModel` is portable as a model preference. No machine path is exported. The active preference is not silently changed after restore.

## Recording analysis and script review

Audio upload continues to preserve its original bytes. FFmpeg-derived waveform peaks, silence intervals, clipping and level analysis remain the measurement source. The recording card reports measured analysis and compares the recorded file duration with the selected plan's cue span. Extra duration is described as a span comparison, not automatically treated as an error or permission to trim.

Script matching compares the approved cue text with the recognized timed words. It presents the original recognition evidence separately from the approved script and flags likely missing words, possible spelling differences and extra words for listening review. It does not rewrite the approved script or claim that recognition uncertainty is a confirmed generation defect.

A listener may save a text-only correction after explicitly confirming that they checked it against the recording. Corrections must have the same word count as the original recognition result; corrected text is mapped one-to-one onto the original timestamps. The original recognition words and times are preserved in `audio_source_words`. A stale correction submission is rejected if the recognition evidence changed. Text corrections are separate records in `audio_source_transcript_corrections` and travel with the matching project data.

Cue alignment still uses recognition to locate words and measured silence to classify cut boundaries. A manual or automatic cut through speech remains unverified until listened to and confirmed. Recognition timestamps are not described as forced alignment.

## Deferred and unsupported

* A managed persistent whisper.cpp server is not exposed. The server response/timestamp contract is not yet validated for WanderHub's exact timed-word output, so the existing CLI remains the only production path.
* Metal, CUDA, Vulkan, ROCm, CPU performance comparisons, RAM estimates and model quality are not validated on physical macOS or Windows machines. Model memory requirement is shown as unknown.
* Resumable downloads are not offered; cancellation removes partial bytes and the user may retry from the beginning.
* Model update/repair orchestration and safe managed storage relocation are outside this phase.
* Phase 4's complete engine manager, storage interface and backup/restore UI is not part of this delivery. This phase provides the speech-model section and the recording analysis/review surfaces needed for Phase 3.

## Validation commands

Focused suite: `node --test tests/speech-recognition-models.test.mjs tests/recognizer.test.mjs tests/audio-align.test.mjs`. These tests use small synthetic artifacts and a stand-in recognizer. They do not download model weights or validate real inference.
