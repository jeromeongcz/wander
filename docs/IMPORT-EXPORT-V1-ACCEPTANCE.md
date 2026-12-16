# Unified Import & Export V1 — implementation and acceptance

All implementation phases are prepared on sequential feature branches. No merge is authorized until the user reviews the finished set and explicitly approves merging in order. Original checkout/user files are unchanged; work is isolated in `/tmp/wanderhub-import-export-v1` and the Phase 0 design worktree.

## Delivered behavior

Settings → Import & Export contains the approved Video Projects, Story Discovery and Complete WanderHub Backup & Restore sections, six exact entry buttons and History disclosure. One shared popup supports All/Select Specific, live search, filtered Select All, counts, dependencies, Reset and real import/export progress. Packages are inspected before import selection and reviewed before writes. Source-based interactive design references remain under `docs/design/import-export-v1/`.

Projects carry original IDs, plan/artwork/audio/caption/motion histories, source recordings, reference media, approved versions, pinned voices and production progress with their dependencies. Discovery carries conversations/research, saved stories, Story DNA/revisions/caches/media, including stories that outlive deleted conversations. Complete Backup accounts for all ten persistent module groups plus global/retained/unlinked media and this browser's saved preferences/drafts. Selected module exports include required record dependencies.

A differing existing ID or media file blocks an ordinary merge; choose other items or keep the destination. Identical items are reused. Import All from a complete workspace backup offers explicit replacement, safety copies and a required server restart. Import All from a selected-module package merges its contents instead. No candidate is auto-approved, no IDs/fingerprints are rewritten and imported running jobs become interrupted history.

Credentials, installed software/model binaries, temporary renders, emergency database copies and nested prior transfer packages are disclosed exclusions; they stay on their device. Historical transfer records remain, but an old package not copied to the new device cannot be downloaded there. No software/model deletion, paid API, generation provider or new dependency was added.

## Checked locally

23 targeted checks pass, covering real SQLite/filesystem round trips, initialized module ownership, actual dispatch via a stand-in transport, selection isolation, checksums/framing, conflict preservation, exact stable IDs, orphan stories, Story DNA media, full/selected workspace behavior, browser merge/full restoration, quota rollback, file/database failure and journal recovery. Typecheck, syntax, whitespace and production build pass (the existing large-bundle advisory remains).

The production-continuation fixture verifies exact equality of creative plan approval, frame versions/approvals, shot approvals, immutable scene versions/heads and composition approval. It also preserves a pinned retired voice version alongside its successor, consent/source reference metadata, pending/held/historical narration rows. The restored project prepares the same reviewed preview versions. These are persistence/technical checks, not artistic or cloned-speech quality claims.

## Actual output and limits

Portable packages were created, verified and imported in isolated fixtures. No production workspace was exported or restored. No live AI, text provider, model install or image generation ran.

The native restored MP4 attempt locally reached HyperFrames but failed with: **“HyperFrames could not use Chromium. Check HYPERFRAMES_BROWSER_PATH on the server.”** No local MP4 is claimed. Shell Chrome launch/local-file browser preview were also blocked, so source/candidate screenshot and responsive interaction acceptance remain unverified here. Real Windows execution is not available in this session.

Dedicated Linux/Windows portable-test CI steps, Linux browser tests/screenshot artifacts and a gated native restored-video/ffprobe acceptance step are added. Their results must be read before treating them as passes. The native test can run locally with `WANDERHUB_TRANSFER_NATIVE_ACCEPTANCE=1` and a usable installed browser; `TRANSFER_NATIVE_OUTPUT` retains MP4/probe evidence.

Remaining acceptance gates: CI browser interaction/screenshots, manual source visual comparison, real cross-OS exchange, locked-file/low-disk behavior on Windows and successful native restored MP4. Do not call the full V1 plan verified until these gates have evidence.

## Operation and recovery

Packages use `.wanderhub` V1 framed uncompressed data, SHA-256 per file and bounded metadata. Current limits: 50 GiB package/upload, 20,000 files, 100,000 records, 128 MiB record/browser payload, 8 MiB captured browser values, 32 MiB header and bounded dependency edges/depth. Invalid/unknown schema, unsupported MIME, missing media, source mutation, unsafe paths and unavailable disk fail explicitly. Package staging can require approximately twice package size; full replacement also retains destination content.

The transfers folder holds downloadable packages, verified uploads, pre-import SQLite copies, original media safety folders and any pending recovery journal. A durable commit marker distinguishes completed restoration from uncommitted file promotion. Keep the safety copy until restored production has been reviewed. Browser replacement retains the previous values in `wanderhub.restore.browserSafety` and recovers existing values after a storage error. A browser quota failure is reported even when server content import has already committed.
