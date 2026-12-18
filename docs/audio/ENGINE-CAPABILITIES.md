# Engine capabilities

Adapters expose only capabilities known for the integration. `zonos3-adapter.mjs` declares current Zonos behavior and forwards to the existing engine. VoiceStudio's adapter reports that the service can expose generation, voice/model discovery and model-management endpoints, but it explicitly warns that generation controls must be confirmed for the selected model. API acceptance is not proof that a model honors a parameter.

The VoiceStudio adapter is optional. Connection errors become a disconnected status; they do not disable Zonos or the existing whisper.cpp recognizer. Phase 2 adds VoiceStudio clone-test and narration generation through the local API. These paths require the exact model to remain installed and selected and require the same external reference profile (ID, name and transcript) to still exist. WanderHub does not switch VoiceStudio's engine/model settings or substitute another profile. API parameter acceptance is not quality validation. English remains the tested narration path; Filipino and Taglish support remain unvalidated.

Catalog compatibility and adapter capability are separate: a capability flag does not mean the host has a usable model or that inference has passed quality tests.
