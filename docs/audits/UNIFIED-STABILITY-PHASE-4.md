# Unified Stability & Integration V1 — Phase 4

## Automated acceptance

Run from the repository root with Node 24 or later.

```sh
node scripts/validate-unified-stability.mjs
```

The command runs synthetic integration tests and reports host platform, architecture and RAM. It attempts native video export tests only when a working browser is detected. Set `HYPERFRAMES_BROWSER_PATH` to the installed browser executable if needed. FFmpeg and the project's dependencies must already be available. No model installation or inference is performed.

To save a new report, pass `--output <new-file>`. Existing files are never overwritten. A successful exit with a `not-run` check means the automated subset passed, and the missing check still needs review.

## Target hardware acceptance

| Check | Apple Silicon 16 GB | Windows laptop |
| --- | --- | --- |
| Host detection and explicit compatibility labels | Pending | Pending |
| Native masked artwork and uploaded-video export | Pending | Pending |
| Preview/export frame and caption timing comparison | Pending | Pending |
| Approved voice version routing and pending-take review | Pending | Pending |
| Backup/restore of effects, masks and approved recordings | Pending | Pending |
| Resource contention and peak memory under load | Pending | Pending |
| SAM segmentation/tracking quality and device support | Pending | Pending |

On each available host, record OS, architecture, RAM, selected device, model version, elapsed time, peak memory and output observations. Use an isolated test workspace and synthetic or explicitly authorized media. Review the actual exported video, audio and word captions against the preview. Test rejection and approval without modifying existing approved assets.

SAM on native Windows remains unsupported by the pinned setup. WSL requires separate validation. Only run model inference after the operator explicitly approves the installed model and runtime. Do not infer compatibility from hardware detection alone.

## Release gate

Record each result as passed, failed or not run with evidence. Keep unsupported devices labelled accurately. Physical quality, resource measurements and native export parity require target-host evidence before release acceptance. The PR remains unmerged pending explicit approval.
