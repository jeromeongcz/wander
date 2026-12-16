# Import & Export V1 — Phase 1 foundation

Date: December 17, 2026 (Asia/Manila). Review boundary: Phase 1 only.

The user's “proceed” authorizes this phase's source-independent foundation. The subsequent supplied UI/UX screenshots were incorporated separately into the Phase 0 prototype. This branch includes that design baseline but introduces no runtime UI or real import/export action. Neither phase has been merged to main.

## Implemented

- `app/server/transfers/registry.mjs`: explicit ownership of 110 current/historical source-defined table names plus `transfer_reports`, across ten persistent modules. The two migration-temporary table names are deliberately not registered. Runtime unknown tables are reported, not silently exported. `heavy_lock` is classified for rebuilding rather than restoring a live lease.
- Filesystem policy accounts for SQLite/WAL/SHM, media, exports, Story DNA media, working renders, recovery databases, credentials and model/engine installations. Credentials/installations/recovery are explicit unresolved review items rather than implicit archive contents. Symlinks, unsupported files, unknown roots and non-portable names are blockers. This metadata inspection does not read content, secrets or model bytes and is not a coherent export snapshot.
- Browser-key ownership covers appearance, presets, new-video/plan drafts, titles, view choices and external prompt choices. The endpoint accepts only names, never values. Capture and restoration of values remain future work.
- `package.mjs`: bounded version-1 manifest validation, complete-workspace module accounting, safe relative portable paths, case collisions/file-directory conflicts, Windows reserved names, byte limits, declared SHA-256 syntax, dependency graph integrity and approval-evidence references. This validates manifest structure only; it does **not** prove actual file hashes, record content validity, semantic dependency completeness or approval validity.
- Pure dependency closure handles shared assets, cycles and mandatory inclusion reasons, without unrelated records. Module-specific record selection, nested JSON references and fingerprint-preserving remapping are **not** implemented yet; later exporters/importers must supply and verify those semantic links. No generic foreign-key walk is advertised as a complete solution.
- `inspection.mjs`: existing global Jobs/notices/SSE, duplicate-start prevention, cancellation, failure redaction, shutdown waiting and persisted reports. Existing startup marks left-running jobs interrupted; no automatic retry, provider request or generation is added. A finished inspection always returns `inspectionOnly: true` and `backupReady: false`, with unresolved requirements.

## API and persistence

| Action | Endpoint | Result |
| --- | --- | --- |
| Inspect coverage | POST /api/transfers/inspect | 202 with jobId; optional browserKeys array, no values |
| Read saved report | GET /api/transfers/:jobId/report | Classification/report, or 404 until saved |
| Cancel active inspection | POST /api/jobs/:jobId/cancel | Existing cancellation route, 202 |

Existing host/origin and X-Wanderer write checks apply. Reports are stored in additive `transfer_reports(job_id, report, created)` rows linked to the existing global job; no existing project, media, approval, preference or script is modified. Reports capture metadata at a point in time and can become stale after workspace changes. They are not authorization to export later without rechecking.

## Format and preservation policy

Manifest fields: format (`wanderhub`), version/registryVersion (1), kind (projects/discovery/workspace), selection (all/specific), ISO createdAt, module IDs, files (portable path, byte count, declared sha256, owner module), records (stable logical key, module, dependency keys), approvals (record key, basisSha256, required file paths). Unknown manifest fields and versions are refused. The format is executable-data-free. Archive framing, payload serialization, streaming checksum verification and bounded decompression are later phases, not implemented here.

Keep logical IDs and fingerprints intact whenever possible. If import must remap IDs, compare semantic fingerprints and linked bytes before retaining current approval; never approve an imported candidate automatically. Pinned voice versions, immutable scene versions, pending/held/history takes and production progress must travel with consumers. Imported running jobs become interrupted history. None of this preservation is claimed tested by structural manifest validation alone.

## Verification

- **9 targeted tests passed**: malformed/incomplete manifests, date/byte/entry/dependency bounds, traversal/Windows devices/Unicode/case/path collisions, missing approval evidence, dependency cycles/shared records, unknown tables, metadata policy/browser scope, secret non-disclosure, unchanged source files, symlink refusal, entry limit, cancel, duplicate-start rejection, persisted reports, failed-job redaction and existing origin guards.
- The initialized-schema/API test runs actual app initialization and dispatch using a stand-in Node HTTP transport. Every initialized application table is recognized. It verifies the common state/jobs/notices path and report retrieval with real temporary SQLite persistence. **It is not live-network or browser acceptance.**
- TypeScript typecheck, server syntax check and diff whitespace passed. No new dependency was installed; the existing dependency directory was reused.
- A live socket-based test attempt was blocked by the session (`listen EPERM 127.0.0.1`). The stand-in transport test provides dispatch coverage without claiming to remove that environment restriction. No Windows runtime transfer or rendered UI acceptance has been performed.

Run targeted checks with a working Node >=24: `node --test tests/transfers-foundation.test.mjs tests/transfers-api.test.mjs`; `npm run typecheck`.

## Remaining work and review boundary

Phase 2 begins actual project export, streaming and checksum verification, coherent snapshot collection and project-specific semantic graph resolution. Import, recovery/restore, browser-value capture, archive extraction, UI integration and restored native HyperFrames video acceptance remain later phases. Full V1, approval preservation, cross-platform round trips and pixel-matched UI are not complete. No real package or video was produced. Stop here for review; no merge is authorized.
