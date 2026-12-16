# WanderHub Unified Import & Export V1

Status: **Phases 0–9 implementation prepared; final environment acceptance remains open.** Project, Discovery and workspace transfers, restore, Settings UI and targeted validation are implemented. See [final acceptance](docs/IMPORT-EXPORT-V1-ACCEPTANCE.md). Native MP4, rendered visual comparison and real Windows acceptance are not claimed.
Baseline: `main` / `origin/main` at `affe6add4754f71273159e70af7a9816399ff90e`, fetched December 17, 2026 (Asia/Manila).
Branches: `feature/import-export-v1-phase-0` through `feature/import-export-v1-phase-9`, merged only after explicit final approval.

## Authorization and phase gates

Implementation is authorized by the December 17 request. Work remains one phase at a time, single agent, dedicated branch, PR to main, no merge without explicit approval. The user subsequently authorized all remaining phases back to back, with explicit approval required before merging the finished phase branches in order. Wander Studio, installed software and models remain untouched.

The original approved Phases 0–9 text and interactive design references are not present in the supplied conversation or repository. Retrieval did not recover them. The phase mapping below is a **proposed mapping of the visible requirements**, not a recovered or approved copy. The user then said “proceed”; the source-independent foundation follows the visible scope below. The original roadmap is not claimed recovered.

## Fixed requirements from the current request

- Settings → Import & Export owns this feature.
- Exactly three sections: Video Projects; Story Discovery; Complete WanderHub Backup & Restore.
- Exactly two primary buttons per section, six total. The supplied December 17 design references fix the labels: Export Projects / Import Projects; Export Stories / Import Stories; Export Backup / Import Backup. These replace the earlier Export Everything / Import Everything wording.
- One reusable All / Select Specific popup system for all six entry points.
- Project and Discovery exports support all records or specific records. Complete backup supports all persistent modules or selected modules/records, including required dependencies.
- Preserve media, version histories, settings, valid approvals and production progress. All does not mean only Projects and Discovery.
- Support macOS and Windows.
- Approved illustrations govern spacing, typography, icons, alignment, layout and interactions. Do not replace them with independently designed artwork or layouts.

## Phases 0–9 (proposed mapping; original source required)

| Phase | Deliverables | Exit evidence | Current status |
| --- | --- | --- | --- |
| 0 | Baseline storage map, source provenance, complete scope contract, roadmap, approved-source interactive prototype, visual acceptance and screenshot comparisons | Source-linked scope; approved illustrations inspected; responsive interaction checks; source/candidate screenshots reviewed | Baseline and interactive prototype prepared; rendered comparison pending |
| 1 | Versioned package and module registry, dependency closure, path/ID/approval policies, universal progress job foundation | Every initialized table and persistent file classified; unknown module blocks complete backup; no live writes in validation | Foundation implemented for review; actual snapshot/semantic export resolution remains later work |
| 2 | Video Project export, all/specific, media and history collection, manifest/checksums | Independent package verification, full and partial exports, shared-asset closure, progress/cancel/interruption checks | Implemented; fixture exports/checksums passed |
| 3 | Video Project import, preview, conflict decisions, staged atomic commit and recovery | Empty and populated workspace round trips; approval and production-fingerprint preservation; failure leaves destination unchanged | Implemented; conflict/rollback/reimport checks passed |
| 4 | Story Discovery export/import with saved stories, conversations, revisions, research, Story DNA and linked media | Full and selected round trips; saved stories survive missing/deleted conversations; no duplication or broken links | Implemented; orphan-story and reference-media round trip passed |
| 5 | Complete workspace backup covering every registered persistent application module | Coverage manifest reconciles actual schema/files/browser state; all and selected backup validated | Implemented; all-module/global/retained/browser coverage checks passed |
| 6 | Complete restore and selective module import with dependency/conflict preview and recovery | Quiesced restore, automatic safety snapshot, injected failures, restart recovery, settings and approvals validated | Implemented; replacement/safety/recovery/restart checks passed |
| 7 | Settings integration using approved design and the shared popup; existing Jobs/notifications/progress integration | Exactly three sections/six primary buttons; all six paths use one dialog; keyboard/mobile/theme checks and approved visual comparisons | Implemented; typecheck/build passed, browser visual acceptance pending |
| 8 | Integrity and macOS/Windows portability acceptance | Cross-OS package round trips; malformed/oversized/traversal packages rejected; changed-file/low-disk/cancel cases; no unwanted execution | Targeted integrity checks passed; CI/real cross-OS acceptance pending |
| 9 | End-to-end production continuation, actual video acceptance, documentation and release review | Restored approved project continues production and renders native HyperFrames output; measured file/hash/link/approval comparison; platform evidence | Production approval/preview continuation passed; native Chromium rendering blocked locally |

The user subsequently authorized all phases back to back. Keep one phase per branch/commit and perform targeted checks; present the ordered merge set for explicit approval only after all phases are prepared. Never merge automatically.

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

## Design evidence and remaining acceptance

The user supplied two authoritative UI/UX screenshots on December 17: the three-section landing panel and reusable selection popup. They have been visually inspected in chat. The [responsive interactive prototype](docs/design/import-export-v1/index.html), [styles](docs/design/import-export-v1/prototype.css) and [interactions](docs/design/import-export-v1/prototype.js) follow these references, including the six exact button labels, section descriptions, outline cards, circular choices, thumbnails, count, dependency message and footer controls. Import & Export History is a disclosure row, not a fourth transfer section.

The prototype uses labelled sample data for all six contexts. It does not read a workspace, upload a file, perform a transfer or fake a completed job. Direct popup review: append `?popup=projects:export`, `?popup=projects:import`, `?popup=discovery:export`, `?popup=discovery:import`, `?popup=workspace:export` or `?popup=workspace:import` to the local HTML URL.

Source files are `image.webp` (Library ID `libfile_fde3_f-a6fcba1290288191b1d3ba23a971f6ba_8148f499d4b481918f1f01589260f4ad`) and `image(1).webp` (`libfile_fde3_f-146d1c1e19b081919c949044e39bb559_8148f499d4b481918f1f01589260f4ad`). Their local-byte reads remain unavailable, but their visible chat images resolve the design direction; no further source upload is required for these states.

The full original phase roadmap and additional unshown states are still unrecovered; the phase mapping remains explicitly proposed. Mobile reflow and import/backup content are adaptations of the two supplied desktop references and require review.

Rendered screenshots and comparisons are not claimed: Chrome could not launch under the shell restrictions, and the in-app browser blocked local-file URLs. Static structure, source labels, local links, JavaScript syntax and whitespace are checked. See [design acceptance](docs/design/import-export-v1/ACCEPTANCE.md). Final implementation evidence is in docs/IMPORT-EXPORT-V1-ACCEPTANCE.md. No merge is authorized until the user approves the ordered set.
