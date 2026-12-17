# Import & Export V1 review fixes

Base: main `b8faa67377eb3bd5097a4360f437e0e365124901`. These fixes are prepared for review, not merged.

| Finding | Result |
| --- | --- |
| Restored unlinked media deleted on startup | Import commits a retained-file registry with the content transaction. Startup recovers journals first and preserves registered files. The registry travels in later backups. |
| Full replacement accepts missing required files | Inspection and each preview/import revalidation reject missing assets, music, candidates, audio sources, Story DNA files and retained media. Full restore checks again before copying or replacing files. |
| Earlier requests commit during/after restore | The server holds a write lease across request body reads, uploads and awaited mutations. Transfers reject until existing writes finish; new writes are blocked during transfers and after a restore awaiting restart. |
| Shared references include unrelated speech | Reverse dependency traversal names the owning parent table. A generated clip consumes its source reference and is not automatically owned by that reference. |
| Browser rollback exceeds quota | Changed values are removed before original values are restored. Recovery is checked; an incomplete recovery is reported without a success claim. Complete-restore browser safety values remain available. |
| Imported drafts leave stale planner cache | Changed draft keys invalidate memory without deleting imported storage. The popup offers Reload app for other saved preferences. Unsaved edits that could not be stored block import. |
| Browser-only Settings cannot export | Selected workspace modules may contain zero database roots. Requested module identities remain in the package, and browser-only selection round trips. |
| Verification cannot be cancelled | The popup reserves a job before sending bytes. It can cancel receiving or verification by the known ID; abort handling remains attached until verification ends. Abandoned reservations expire after two minutes and shutdown cancels them. |

The additive `transfer_retained_files` table is explicitly registered for persistence. Full V1 backups created before this table existed are accepted without it; imported unlinked files receive registry entries during restoration. No existing IDs, approvals or asset ownership are rewritten. Direct `/api/transfers/upload` callers remain supported, while the popup uses `/api/transfers/upload/start` followed by `/api/transfers/upload?jobId=...`.

Validation: 40 focused checks passed, including 12 added regression cases, actual initialized-app request dispatch, real SQLite/filesystem package round trips, server restart, missing-file refusal, old-format compatibility, shared-voice isolation, browser quota failure and reserved-job cancellation. Typecheck and build passed with the existing bundle-size advisory. No dependency was added.

The desktop/mobile Playwright acceptance attempt failed at Chrome launch (SIGABRT), before either page could run. It is not a visual pass. Native restored MP4 and real Windows/cross-OS acceptance remain open from the original acceptance report. The regression suite is included in both Linux and Windows portable-transfer CI steps. Tests used isolated workspaces and no live provider, installed model or production data.
