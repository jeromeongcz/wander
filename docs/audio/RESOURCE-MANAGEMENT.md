# Resource management

Phase 1 adds a single-heavy-operation resource manager backed by WanderHub's existing heavy lock. Zonos inference/install and generic verified model installation acquire and release leases; active local leases prevent concurrent managed work in the same process and the existing file/SQLite lock coordinates supported cross-process jobs.

There is no fabricated memory budget: `maxEstimatedMemoryBytes` remains unset until physical measurements establish safe values. The current Whisper CLI keeps its existing execution path. An independently started VoiceStudio server can use its own model/runtime resources; WanderHub cannot unload or reliably account for those external allocations. This foundation does not claim full coordination with every renderer or external process.
