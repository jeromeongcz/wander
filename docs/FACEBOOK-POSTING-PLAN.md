# Facebook Page Linking and Video Posting: Plan

Status: **plan only, nothing implemented.** Needs approval before any code (AGENTS.md).

## Goal
Link a Facebook Page once, then post an exported project video to it from the Publish tab, using the title and text already written in the publishing kit.

## What exists today
- `app/server/publish.mjs` + `app/shared/publish.ts`: a per-project publishing kit with Facebook title/text (limit 5000). "No platform is contacted."
- Exported videos: `exports/<job>.mp4` served by `/api/.../exports`; export list is in `bootstrap().exports`.
- `app/client/publish.tsx`: the Publish screen.
- Providers sign in through the provider's own flow; WanderHub never sees credentials (`creative/providers.mjs`). Same rule here.

## Decisions to confirm (recommendation first)
1. **Auth: Facebook Login (Graph API) with a Page access token.** Alternative: user pastes a long-lived token by hand (simpler, no Meta app review, but fragile). Recommend pasted-token first (Phase 1) because a real OAuth flow needs a Meta app, a public HTTPS redirect and, for posting to Pages you do not own, App Review. The server only listens on 127.0.0.1.
2. **Free.** The Graph API costs nothing. No paid service.
3. **Video, not Reels, first.** `POST /{page-id}/videos` (resumable upload for large files). Reels API is a later option.
4. **Post visibility:** default **unpublished/draft** (`published=false`), so a mistake is never public; a second explicit "Publish now" confirm makes it live.
5. **One Page per install** at first; list of Pages later.

## Safety rules
- Token stored server-side only, never sent to the browser, never logged, never in the project export/import (check `transfers/`). Stored encrypted-at-rest is out of scope; file permission 0600 under the data dir, said plainly in the UI.
- Posting is always an explicit click with a confirm showing: Page name, video, title, text, visibility. No auto-post, no autopilot hook.
- No silent retry that could double-post: each post has a local idempotency record (project, export job, page) and a "already posted" warning.
- Meta calls only to `graph.facebook.com`; nothing else contacted.
- Respect Meta limits (rate errors surfaced, not retried blindly; video size/length limits checked before upload).

## Phases (one at a time, stop for review after each)
**Phase 1: Link a Page.**
- Table `social_links(platform, page_id, page_name, token, scopes, expires, created)`; token never returned by any `GET`.
- `POST /api/social/facebook/link` (page id + token): validates via `GET /me?fields=id,name` and `/{page-id}?fields=name`, checks scope `pages_manage_posts`, `pages_read_engagement`; stores; returns name only.
- `DELETE .../link` unlinks (removes token; posted history kept).
- UI: "Facebook Page" card in Publish: Link / Linked as <name> / Unlink. Universal progress on validation. Expired/invalid token says what to do next.
- Tests: validation failures, token never in any response, unlink.

**Phase 2: Post a video (draft).**
- Pick an export (mp4) of the project; uses kit `platforms.facebook.title/text`.
- Server streams the file to Graph resumable upload (start / transfer chunks / finish); progress by bytes via the existing job + `<Progress>` pattern; cancellable.
- Result stored in `social_posts(project_id, export_job, page_id, video_id, state, created)`, link shown ("Open on Facebook").
- Pre-checks: file exists, size/duration limits, text length, not already posted (override with confirm).
- Tests with a fake Graph server (no network): success, chunk failure, token expired mid-upload, cancel, duplicate guard.

**Phase 3: Go live + status.**
- "Publish now" (`published=true`) on a draft; poll `video_status` until processed; show failure reason.
- Optional: thumbnail from kit `thumbnailAssetId`, captions `.srt` upload.

**Later (not planned now):** OAuth login flow, multiple Pages, Reels, scheduling, Instagram/YouTube reuse of the same `social_*` tables.

## Acceptance
- Link, post as draft, and go live verified once against a real test Page by you (I cannot create accounts or enter your credentials). Until then the feature is marked unverified in PROGRESS.md.
- `npm run typecheck`, targeted node tests green.

## Risks / what you need to provide
- A Meta developer app and a Page token with the scopes above (you create it; I never handle your Facebook password).
- Meta can change Graph API versions; pin the version in one constant.
- Pasted tokens expire (user tokens ~60 days, Page tokens derived from a long-lived user token don't). Say so in the UI.
