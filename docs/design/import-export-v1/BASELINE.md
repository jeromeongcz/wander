# Phase 0 storage baseline

Date: December 17, 2026 (Asia/Manila). Baseline: `affe6ad`.
Method: read source only. No production database opened, no application started, no AI/provider call, no model/download installation or live media generation. No full build or runtime feature tests are appropriate for these documentation-only changes.

## Repository and existing transfer support

The supplied checkout is on main with four modified documentation screenshots and one untracked user image. They were left untouched. Its .git is read-only under this session's filesystem permissions; a separate writable checkout was created at `/tmp/wanderhub-import-export-v1` from the fetched main and given the dedicated Phase 0 branch.

Settings currently provides appearance in `app/client/settings.tsx`; settings navigation is mounted in `app/client/studio.tsx`. No unified workspace/package import/export module or import/export roadmap was found. Existing “export” is video delivery; existing “import” handlers accept media and outside Discovery content. They do not implement portable workspace restore.

## Persistence map

| Module | Source owners | Persistent content and implications |
| --- | --- | --- |
| Core | app/server/store.mjs; app/server/index.mjs | workspace/wanderer.sqlite (WAL), projects, scenes, linked/global/retained assets, jobs, notices, project music, voice profiles/versions. store.backup wraps node:sqlite backup. |
| Creative Studio and AI routing | app/server/creative/engine.mjs; staged.mjs | Current plans/config, links, scene keys, history, routes, caches, jobs/inputs, repairs, usage/response receipts, rejected results, timing notices. JSON contains nested IDs/fingerprints requiring a semantic dependency mapper. |
| References and artwork | app/server/references/; app/server/creative/artwork-review.mjs; app/server/artwork/library.mjs; app/server/media-candidates.mjs | Requirements, reference versions, uploaded pictures (legacy imagegen table names), reviews, candidate lifecycle, reusable entries/layers/renders, source assets. Retired names do not imply active image generation. |
| Scene Production | app/server/sequence/production.mjs | Frames/versions, attachment links, video coverage, timing/motion adjustments, landmarks/reviews, approved shot and scene snapshots/heads, composition settings/approvals; all audio and caption data below. |
| Audio | app/server/audio-sources.mjs; app/server/audio/engine.mjs; app/server/audio-production/ | Recordings, windows/words, profiles/versions and consent, voice clones, narration/segments/takes, generated audio/provenance, extraction/analysis, enhancements/mixes, audio settings. Preserve pending/held/history and pinned voice versions. |
| Captions and speech | app/server/sequence/production.mjs | Caption styles/edits, narration words/drafts, voices/overrides/delivery/direction/levels, current/pending/held/historical takes and mix. |
| Assembly and delivery | app/server/motion.mjs; timeline.mjs; publish.mjs; export/engine.mjs | Motion config, timeline cursor/history/managed state, publishing kits, export plans/jobs/notices; workspace/exports holds deliverables, native-render holds working data requiring classification. |
| Asset Library | app/server/artwork/library.mjs; audio-production/library.mjs | Global/retained and project assets, metadata, source relationships, approvals, consent/rights; cannot be inferred from project linkage alone. |
| Series | app/server/series.mjs | Series Bibles (nested asset IDs), episode project links, canon, versions/approval. Selected project transfer must define how linked Series context travels. |
| Story Discovery | app/server/discovery/conversations.mjs; library.mjs; outside.mjs | Conversations, messages, revisions, saved stories, jobs/notices, embedded research, sources/route/usage and Intelligent Discovery settings. Saved stories intentionally outlive conversations and projects; do not reject all missing historical links as corrupt. |
| Story DNA | app/server/story-dna/index.mjs; media.mjs | Profiles, references, analyses/revisions/jobs/notices, media/transcripts; workspace/story-dna media is outside workspace/media. |
| Recovery and environment | app/server/index.mjs; story-dna/index.mjs; discovery/conversations.mjs; audio/recognizer.mjs; audio-production/engines/ | plan-repair-backups, db-backups, voice-safeguard safety copy; engine/model paths and caches; openrouter.key is a secret. Classify these explicitly before backup scope is called complete. |

[Static table candidates](persistence-sources.json) records literal CREATE TABLE names and source locations, including migration-only/retired definitions. It is not an exact initialized schema, FK graph, JSON reference schema or complete file allowlist. Phase 1 must verify those without mutating the user's workspace.

## Browser-held persistent state

| Data | Keys / owner |
| --- | --- |
| Appearance | wanderer.appearance — app/client/settings.tsx |
| Reusable brief presets | wanderer.creative-brief-presets — creative-brief-v2.tsx |
| Unsaved new video and configuration | wanderer.newVideo; wanderer.newVideo.config — studio.tsx |
| Unsaved plan working copies | wanderer.planEdits.<project> — plan-stash.ts (some at-risk copies exist only in memory) |
| Intro/outro cards | wanderer.titles.<project> — title-settings.ts |
| Page/settings and editor navigation | wanderer.view; wanderer.view.<name> — studio.tsx / remember.ts |
| External prompt profile choices | wanderer.external-profile.<kind> — external-prompt-workspace.tsx |

A server-only backup misses these. Export must capture validated known keys from the initiating browser with a revision/capture receipt. Selective project import must remap project-key suffixes. Do not blindly enumerate and restore all origin storage; unrelated keys or credentials must never be injected. Memory-only unsaved edits need a save/capture decision before an export claims completeness. Other devices' browser state cannot be recovered from this server.

## Findings for the first runtime phase

1. SQLite backup exists; coherent media/browser snapshot orchestration does not.
2. Global audio/voices, Story DNA media, retained assets, Series and browser drafts require independent registry ownership.
3. Universal progress already spans several job tables; integrate transfer work into that mechanism instead of creating a disconnected spinner.
4. Approval fingerprints, JSON links, immutable scene versions and pinned voices make naive copy/remap unsafe.
5. Model installations and credentials cannot be silently included in a normal portable content package or silently dropped from an “everything” claim. Scope and disclosure must be reviewed.
6. Actual cross-platform package and restored-video acceptance remains unverified.

## Open source dependencies

The original full roadmap is unrecovered. The user subsequently supplied two visible UI/UX screenshots; those govern the implemented sample prototype. Local source bytes and rendered screenshot comparison remain unavailable. See ACCEPTANCE.md for source provenance and remaining checks. Phase 0 is not signed off.

