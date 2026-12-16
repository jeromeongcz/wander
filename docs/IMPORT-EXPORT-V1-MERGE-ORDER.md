# Ordered merge review — Unified Import & Export V1

The user authorized implementing the phases back to back and requested approval **before** merging the finished set. No PR in this set has been merged. Merge only after explicit user approval and review of the final acceptance gates.

| Order / phase | Pull request | Scope |
| --- | --- | --- |
| 0 | https://github.com/jeromeongcz/wanderhub/pull/280 | Design source prototype and persistence baseline |
| 1 | https://github.com/jeromeongcz/wanderhub/pull/281 | Manifest/registry/coverage progress foundation |
| 2 | https://github.com/jeromeongcz/wanderhub/pull/282 | Portable project export |
| 3 | https://github.com/jeromeongcz/wanderhub/pull/283 | Verified project import and recovery |
| 4 | https://github.com/jeromeongcz/wanderhub/pull/284 | Discovery and Story DNA |
| 5 | https://github.com/jeromeongcz/wanderhub/pull/285 | Complete workspace backup |
| 6 | https://github.com/jeromeongcz/wanderhub/pull/286 | Restore, review, safety copies and restart |
| 7 | https://github.com/jeromeongcz/wanderhub/pull/287 | Approved Settings UI and shared popup |
| 8 | https://github.com/jeromeongcz/wanderhub/pull/288 | Integrity, portability and rollback hardening |
| 9 | https://github.com/jeromeongcz/wanderhub/pull/289 | Final fixes, production continuation and acceptance |

Each later branch contains its predecessors because no earlier PR was merged during implementation. The final tree includes all fixes; intermediate phases are not independent release candidates. Merge in this exact order and deploy/sync only after the complete chain. Recheck the current main/head SHAs, conflicts and required CI at action time. Do not enable auto-merge.

Local evidence: 23 targeted checks pass; typecheck/build pass; original creative/frame/shot/scene/composition approval fingerprints and reviewed preview versions survive import, along with pinned voice versions and narration history. At publication, final CI run 49932231082 was queued. A queued run is not a pass.

Open gates: successful native restored MP4 (local Chromium unavailable), browser/keyboard/responsive execution and candidate screenshot comparison, real Windows/cross-OS validation. Dedicated CI steps exist; read their actual results before marking them complete. See [final acceptance](IMPORT-EXPORT-V1-ACCEPTANCE.md) and [platform checklist](IMPORT-EXPORT-V1-PLATFORMS.md).
