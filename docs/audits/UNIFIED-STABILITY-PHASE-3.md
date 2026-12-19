# Unified Stability & Integration V1 — Phase 3

## Delivered

- The static Vercel preview includes a populated synthetic project with scene shots and artwork bindings. Demo data remains browser-local. External requests and runtime operations are unavailable in the preview.
- The preview build does not load local environment files. Vercel serves bundled synthetic artwork for asset requests and applies a restrictive content security policy.
- Shared resource leases maintain their heartbeat during long operations. Host settings display the per-process active count, concurrency limit and memory planning ceiling.
- SAM worker timeout and excess output handling wait for process closure before returning the resource lease.
- Interrupted managed Zonos deletion attempts to restore remaining staged files. If some files were already removed, the error identifies the need to reinstall.
- Scene production, discovery, series, audio production and transfer panels load on demand.
- A selected-project export/import fixture verifies mask provenance, effect settings and media bytes survive the round trip.

## Validation

Typecheck, production and preview builds, targeted resource, SAM, effect, engine, transfer and interrupted-removal tests passed. The preview API was exercised with a Vite SSR fixture. No real model or runtime was installed, removed or executed.

## Limits

- The memory ceiling is a planning policy of half the host's physical RAM, capped at 8 GiB. It is enforced when a job provides an estimate. Current inference workloads do not have measured peak estimates, and compatibility remains benchmark-required.
- The environment's Chromium launcher has no installed browser binary. Interactive browser acceptance, deployed Vercel behavior, native mask export and physical macOS/Windows inference remain unverified.
- A partial filesystem deletion cannot restore bytes already removed. The user must reinstall missing managed weights. Existing recordings and projects remain untouched.
- The build still reports a large entry chunk. Additional splitting can be evaluated after measuring actual navigation performance.

Phase 4 hardware validation and final acceptance are pending. No merge is authorized.
