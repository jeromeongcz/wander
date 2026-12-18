# Audio engine security

VoiceStudio's configured URL is restricted to literal loopback addresses, defaults to `127.0.0.1:3900`, rejects URL credentials/paths/query/fragments and disallows redirects. Optional authorization is injected by the caller and is never read from browser cookies or logged. JSON and audio responses are size-limited and content-type checked. API paths and model IDs are allowlisted; installation/removal require explicit confirmation at the adapter boundary.

Generic downloads accept only code-pinned artifacts from allowlisted HTTPS hosts, reject redirects, bound the transfer and verify exact bytes and SHA-256. Paths are constrained to the managed directory; generic removal refuses externally owned files and checks real paths. A partial/corrupted artifact is not registered as installed. Imported host-specific paths, integrity claims and readiness states are invalidated.

The new catalog/host/installations routes are read-only. No remote engine-management write route was added in Phase 1. Remote authorization and local administrator confirmation for future operations remain requirements before state-changing management routes are exposed.
