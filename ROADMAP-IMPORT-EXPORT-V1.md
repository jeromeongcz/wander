# WanderHub Unified Import & Export V1

Status: **Phase 0 baseline prepared; design gate blocked.** No application import/export implementation is complete.
Baseline: `main` / `origin/main` at `affe6add4754f71273159e70af7a9816399ff90e`, fetched December 17, 2026 (Asia/Manila).
Branch: `feature/import-export-v1-phase-0`.

## Authorization and phase gates

Implementation is authorized by the December 17 request. Work remains one phase at a time, single agent, dedicated branch, PR to main, no merge without explicit approval. Stop at the Phase 0 boundary. Wander Studio, installed software and models remain untouched.

The original approved Phases 0–9 text and interactive design references are not present in the supplied conversation or repository. Retrieval did not recover them. The phase mapping below is a **proposed mapping of the visible requirements**, not a recovered or approved copy. Reconcile it with the original before Phase 1; do not silently replace the approved roadmap.

## Fixed requirements from the current request

- Settings → Import & Export owns this feature.
- Exactly three sections: Video Projects; Story Discovery; Complete WanderHub Backup & Restore.
- Exactly two primary buttons per section, six total. The earlier excerpt explicitly specifies Export Projects / Import Projects and Export Everything / Import Everything. Exact Story Discovery labels and final backup labels must be checked against the authoritative design.
- One reusable All / Select Specific popup system for all six entry points.
- Project and Discovery exports support all records or specific records. Complete backup supports all persistent modules or selected modules/records, including required dependencies.
- Preserve media, version histories, settings, valid approvals and production progress. All does not mean only Projects and Discovery.
- Support macOS and Windows.
- Approved illustrations govern spacing, typography, icons, alignment, layout and interactions. Do not replace them with independently designed artwork or layouts.

## Phases 0–9 (proposed mapping; original source required)

| Phase | Deliverables | Exit evidence | Current status |
| --- | --- | --- | --- |
| 0 | Baseline storage map, source provenance, complete scope contract, roadmap, approved-source interactive prototype, visual acceptance and screenshot comparisons | Source-linked scope; approved illustrations inspected; responsive interaction checks; source/candidate screenshots reviewed | Baseline and criteria prepared; visual sources blocked |
| 1 | Versioned package and module registry, dependency closure, path/ID/approval policies, universal progress job foundation | Every initialized table and persistent file classified; unknown module blocks complete backup; no live writes in validation | Not started |
| 2 | Video Project export, all/specific, media and history collection, manifest/checksums | Independent package verification, full and partial exports, shared-asset closure, progress/cancel/interruption checks | Not started |
| 3 | Video Project import, preview, conflict decisions, staged atomic commit and recovery | Empty and populated workspace round trips; approval and production-fingerprint preservation; failure leaves destination unchanged | Not started |
| 4 | Story Discovery export/import with saved stories, conversations, revisions, research, Story DNA and linked media | Full and selected round trips; saved stories survive missing/deleted conversations; no duplication or broken links | Not started |
| 5 | Complete workspace backup covering every registered persistent application module | Coverage manifest reconciles actual schema/files/browser state; all and selected backup validated | Not started |
| 6 | Complete restore and selective module import with dependency/conflict preview and recovery | Quiesced restore, automatic safety snapshot, injected failures, restart recovery, settings and approvals validated | Not started |
| 7 | Settings integration using approved design and the shared popup; existing Jobs/notifications/progress integration | Exactly three sections/six primary buttons; all six paths use one dialog; keyboard/mobile/theme checks and approved visual comparisons | Not started |
| 8 | Integrity and macOS/Windows portability acceptance | Cross-OS package round trips; malformed/oversized/traversal packages rejected; changed-file/low-disk/cancel cases; no unwanted execution | Not started |
| 9 | End-to-end production continuation, actual video acceptance, documentation and release review | Restored approved project continues production and renders native HyperFrames output; measured file/hash/link/approval comparison; platform evidence | Not started |

Every row is its own review boundary. Implement no later row before the required phase review.

## Scope and preservation contract

See [storage baseline](docs/design/import-export-v1/BASELINE.md) and [source table candidates](docs/design/import-export-v1/persistence-sources.json). The source candidate list is evidence, not a runtime exporter.

A complete backup must account for: projects/scenes/creative plans and drafts; reference requirements and uploaded artwork; artwork/media candidates and previous versions; motion and timing edits; scene and composition approvals and immutable versions; source recordings/windows/word timing; narration takes/pending/held/history; voice profiles, versions, clones and consent; audio library, generation provenance, enhancement and mixes; captions; project music; timelines/undo/redo; exports and publishing kits; reusable assets; Series and episode canon; Story Discovery conversations/messages/revisions/saved stories/research/routes; Story DNA profiles/references/revisions/analyses/transcripts/media; settings/presets; browser-held titles/drafts/view choices; jobs/notices/usage/receipts; retained/global assets and recovery records.

No category disappears merely because its navigation is not visible. Runtime schema and persistence reconciliation must fail closed on an unclassified table/file/key. Document caches, temp files, software/model installations and credentials separately; do not recursively archive arbitrary machine directories or embed secrets in an ordinary portable package. Preserve provider/engine settings without copying authentication tokens. Any requirement to transfer secrets or engine/model bytes needs an explicit reviewed format and handling policy; it is unresolved, not silently excluded from a claim of “everything.” Never delete or uninstall them.

An export takes a coherent snapshot of SQLite, media and browser state. Reuse the existing SQLite backup API; copying a live SQLite file alone misses WAL content. Files must be immutable or locked/version-checked during collection. Browser state may be unavailable from another browser/device; disclose exact capture scope and fail a complete-content claim if required local state is missing.

Selective exports include dependency closure with reasons and counts before confirmation. Shared assets and pinned voices accompany their consumers without exporting unrelated private records. Exact import conflict modes must be checked against the approved interaction reference. Default to preserving the destination until the user reviews a concrete change preview.

Use stable portable logical IDs and relative package paths, a versioned manifest, byte counts and per-file SHA-256. Validate schema compatibility, references, hashes, available disk and bounded decompression before commit. Reject absolute paths, traversal, drive/UNC paths, symlinks, case collisions, Windows reserved names and duplicate archive entries. A manifest is data, never executable instructions. Rebase machine paths and report unavailable voices/engines without substitution.

Approval preservation requires unchanged content, linked bytes, fingerprints, scene versions, voice version bindings and receipts. Never auto-approve an imported candidate. ID remapping must preserve semantic fingerprint inputs or explicitly report which dependent approval cannot remain valid. Historical approvals remain historical; invalid current approvals need a correction report. Preserve completed production progress; imported running jobs become interrupted/history, never restart AI or generation automatically.

Restore requires exclusive workspace coordination, a recoverable safety snapshot, staging outside active data, transactional DB changes and a filesystem journal/atomic promotion. Validate the promoted workspace before final success. Cancel before commit leaves data unchanged; commit must finish or roll back safely. Test crash recovery at the DB/files boundary.

## Progress, compatibility and validation

Use existing Jobs, SSE changes, header progress and notices from the first runtime phase. Show actual stages (collecting, packaging, receiving, inspecting, awaiting choice, restoring, validating), real units/bytes when available, Local routing, targeted errors and supported cancellation. Persist IDs and outcomes across refresh/restart. Do not fabricate time estimates, usage or resumability.

Cross-platform checks cover Windows/macOS path semantics, case sensitivity, Unicode filenames, long paths, locked files, native save/open flows, non-admin operation and packages exchanged both directions. System voice or engine absence must be visible without altering an approved recording.

Final acceptance includes independent round-trip comparison of records, file hashes, dependency links, valid approvals and production progress; realistic large streamed packages; cancellation/failure recovery; exact visual comparison; and a restored approved project rendered through native HyperFrames with playable MP4 verified. Phase 0 changes no renderer and produces no video.

## Design evidence and blockers

[Design review entry](docs/design/import-export-v1/index.html) is a responsive **source/evidence viewer**, not an approved product prototype. It intentionally contains no invented product layout.

Known source: `image(20261216-222640).webp`, Library ID `libfile_fde3_f-a807ffc299008191b338f95ee4b1e1a9_8148f499d4b481918f1f01589260f4ad`, 12,456 bytes, version 0. Its metadata was retrieved, but Library could not return pixels and the authorized download failed with DNS. No local source image was obtained. No original interactive design reference or full roadmap was recovered. Source/candidate comparisons remain blocked; do not mark the design gate complete.

See [design acceptance](docs/design/import-export-v1/ACCEPTANCE.md). Resume with the exact approved source files/links, complete visual prototypes and comparisons, then stop for Phase 0 review.

