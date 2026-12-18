# Unified Audio V1 design references

These responsive HTML pages are interactive design references for the Phase 4 studio navigation and model-management states. They are based on the written requirements and the mobile screenshots supplied in the conversation. They are not pixel-matched reproductions: the screenshots include the ChatGPT mobile shell, and do not provide clean app assets or a complete set of approved screens.

## Layout intent

- Keep the six studio destinations directly reachable: Overview, My Voices, Voice Cloning, Narration, Audio Intelligence, and Engines.
- Keep the four Engine Manager destinations visible and horizontally scrollable on narrow screens: Voice Generation, Speech Recognition, Dependencies, and Storage.
- Keep model name, installed state, compatibility explanation, and the next action grouped. Compatibility is communicated in text as well as color.
- Keep confirmation and installation progress distinct. Confirmation describes the artifact before download; progress reports a running host job.
- Show measured or reported storage only. Unknown amounts remain “Unknown”; no relocation or cache-cleanup action is drawn as live until a verified backend operation exists.
- Audio analysis examples preserve the original recording and transcription evidence. Potential word mismatches ask for human review.

## Interaction reference

The desktop and mobile prototypes include working catalog filters, a confirmation dialog, license acknowledgment gating, and a local visual queued state. These interactions illustrate UI behavior only: they do not call WanderHub APIs or install anything. The tablet page focuses on the report and script-review layout.

## Current implementation relationship

The application implementation uses its existing API, job and approval workflows. Engine and recognition model installation retain their server-issued confirmation plans and SHA-256 checks. VoiceStudio lifecycle actions remain optional and delegated to its supported local API. Persistent Whisper server inference, actual acceleration validation, and physical performance measurements remain deferred.
