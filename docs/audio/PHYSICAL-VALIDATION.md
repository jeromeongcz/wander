# Physical audio validation checklist

Physical validation is deferred to Phase 5B and has not been performed. Source changes, CI, fixtures and simulated host data cannot establish real inference, quality, performance, GPU acceleration, or platform compatibility.

On available supported hardware, separately record:

- Exact machine, OS build, architecture, RAM and accelerator/runtime.
- Exact engine and model revisions, artifact digest and license review.
- Installation, cancellation, repair, removal and reinstall behavior.
- Cold startup, warm inference, peak memory and idle resource release.
- English and, only after validation, Filipino/Taglish voice quality.
- Recognition errors and word timestamp accuracy against reviewed reference audio.
- Recording analysis and exported caption synchronization.
- Resource contention with audio generation, recognition and rendering.
- Recovery after app/server interruption and storage disconnection.

Keep a configuration experimental or benchmark-required when any mandatory evidence is absent. This document records procedure only, not completed hardware results.
