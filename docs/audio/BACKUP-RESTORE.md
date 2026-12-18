# Audio engine backup and restore

The installation registry is a separate persistent table classified under audio production, and engine operation history is classified under activity. Managed model files use the existing installation-review file policy; model weights are not silently included in portable workspace data. On restore to another machine, imported installation metadata is preserved as historical information but its file path, integrity, runtime readiness and ready state are invalidated. The restored entry becomes `missing-files` and must be verified locally.

Voice profiles, approved recordings, references and production histories continue to use the existing audio tables and transfer rules. Phase 1 does not change those ownership or approval semantics. Backup round-trip regression coverage is part of later acceptance; only schema classification and path invalidation are covered in this phase.
