# Audio benchmark status

No physical inference benchmark is recorded for this feature branch. The model catalog marks untested whisper.cpp configurations “Benchmark required”; VoiceStudio-reported support is not treated as successful inference on the WanderHub host. Hardware detection reports only OS, CPU, architecture, memory, workspace disk availability and unknown accelerator facts exposed by Node.

## Deferred measurements

When the host hardware is available, record the machine/OS/runtime/model revision, cold load, warm generation or transcription speed, peak and available memory, stability, audio quality review, recognition accuracy, and word timestamp accuracy. Compare Whisper Small, Turbo Q5 and Large V3 Q5 only after approved artifact installation and verify each on the actual host. Persistent server inference stays disabled until its timestamp contract is validated against the existing CLI output.

Do not populate benchmark results from mock APIs, fixture audio, simulated hardware profiles, or configuration-only tests.
