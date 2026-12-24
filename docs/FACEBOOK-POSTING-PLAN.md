# Connect Facebook and post a video: plan

Status: **plan only, nothing implemented.** Code needs explicit approval (AGENTS.md).

## Goal
In the Publish tab, click **Connect Facebook**, sign in on Facebook's own page, choose which Page to use, then post the finished video there. No tokens to copy or paste.

## What you will see
1. **Connect Facebook** opens a Facebook window. You sign in and allow access there. WanderHub never sees the password.
2. The window closes and WanderHub lists the Pages you can post to. Pick one. If there is only one, it is still shown for confirmation.
3. The card says **Connected: <Page name>**, with **Change Page** and **Disconnect**.
4. **Post to Facebook** opens a confirmation with the Page, video, title and description, and two choices: **Save as draft** (preselected) or **Publish now**.
5. Upload progress, then **Open on Facebook**.

## One-time setup (done by the owner, on Meta's site)
Facebook only allows a login button for a registered app, so this cannot be skipped. It is done once.
1. Create an app at developers.facebook.com and add Facebook Login and the Pages permissions.
2. Add WanderHub's return address, which the setup screen shows with a Copy button: `https://<your WanderHub address>/api/facebook/callback`.
3. Enter the App ID and App Secret in WanderHub's settings.
4. Switch the app to **Live** before posting for the public. Meta says content made in development mode is visible only to people with a role on the app.

App Review should not be needed: Meta gives Standard Access when only people with a role on the app use it. Letting other people connect their own Pages would need Advanced Access and is out of scope.

## How it works

### Return address
- Use the HTTPS origin in `WANDERER_ALLOWED_ORIGINS` (this PC has one set). Meta requires HTTPS for a Live app and matches the address exactly.
- `http://localhost:<port>` is only a development-mode fallback, always `localhost`, never `127.0.0.1`. With no HTTPS origin, the setup screen explains the limit.
- The HTTPS address must be running and reachable by the browser at sign-in.

### Sign-in
- `POST /api/facebook/connect` creates a random `state` (single use, 10 minutes) and returns the Facebook dialog address. The client opens the window directly on the click, so popup blockers allow it.
- Scopes: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`.
- `GET /api/facebook/callback` checks `state`, exchanges the code on the server using the App Secret, then exchanges for a long-lived user token (about 60 days) and reads `/me/accounts`.
- Only Pages with the `CREATE_CONTENT` task can be chosen; others are shown disabled with the reason.
- The callback page says "You can close this window". The main window learns the result from the server's existing state updates, not from the popup, because the two may be on different addresses.
- **Callback and remote sign-in:** the `wanderhub_remote` cookie is `SameSite=Strict`, so a browser does not send it when returning from Facebook. The callback route alone must be handled before `remoteLogin`, relying on `state`. It returns no private data.

### Storage
- `facebook.json` in the data folder, written like `openrouter.key` (staged write, mode 0600, rename): App ID, App Secret, user token, chosen Page id, name and token.
- **Not in SQLite**, so tokens never enter database backups or snapshots. Add the file to `workspacePolicy` as `credential-review` so it stays out of `.wanderhub` packages.
- On Windows mode 0600 does not restrict other accounts; the settings text says where the file is.
- The browser only ever receives: configured, connected, Page name and id, and expiry. Tokens and the secret are never returned or logged, and Graph error text is stripped of addresses containing tokens.
- Disconnect deletes the tokens and keeps the App ID and Secret unless "Remove app details" is chosen.

### Posting
- Only the newest completed, non-stale full-video export, the same choice the Publish tab already makes, with the saved kit's Facebook title and text.
- Upload: `POST /<APP_ID>/uploads`, send the bytes to `upload:<session>`, resume from the returned `file_offset`, then `POST /<PAGE_ID>/videos` with the file handle.
- Draft: `published=false` with `unpublished_content_type=DRAFT`.
- One constant holds the Graph version (v27.0 in Meta's docs on 2026-12-24).
- `facebook_posts` table (project, export, Page, video id, state, time; no tokens), added to `TABLE_MODULE` under `video-projects`.
- **Never post twice:** the row is written before the final `/videos` call. If the reply is lost, the state becomes **Check Facebook**, with no automatic retry. Posting the same export to the same Page again needs a second confirmation.
- Universal progress with Cancel during upload. Cancel is disabled once the final call is sent.
- Never triggered by Autopilot.

## Security point to settle first
`WANDERER_REMOTE_TOKEN` is **not set** on this PC while remote access is. Unless something else protects that address, anyone who can open it could post to the connected Page. Connect, change Page, disconnect and post will therefore refuse requests from the remote address until that token is set; the local address keeps working.

## Phases (stop for review after each)
1. **Connect and choose a Page.** Settings for App ID and Secret, sign-in window, callback, Page picker, change, disconnect. *Done when* a real Page is connected by its owner.
2. **Post a video.** Confirmation, upload, draft or publish, progress, cancel, history, link. *Done when* one draft and one public post are seen on the real Page, the public one from a signed-out browser.

Later, only if asked: Reels, scheduling, several Pages at once, thumbnail and subtitles, Instagram, YouTube.

## Files
- New: `app/server/facebook.mjs`, `app/client/facebook.tsx`, `tests/facebook.test.mjs`.
- Changed: `app/server/index.mjs` (routes, callback before `remoteLogin`), `app/server/transfers/registry.mjs`, `app/client/publish.tsx` (card, and the text saying WanderHub does not publish), comments in `publish.mjs` and `publish.ts`, `PROGRESS.md`.
- No new dependency: Node's `fetch` and `crypto` are enough.

## Tests (fake Graph server, no network)
- `state` missing, wrong, reused or expired; sign-in cancelled; permission declined; no Pages; Page without `CREATE_CONTENT`.
- No token or secret in any response, state update, log, database row or package.
- Callback works without the remote cookie; every other Facebook route is still refused.
- Upload resumes at the right offset; cancel; expired token asks to reconnect; lost final reply does not post again.

## To confirm during phase 1
- Draft mode through the current upload flow, and Meta's size and length limits: not stated on the publishing guide.
- Upload host: the guide shows `graph-video.facebook.com`, other Meta pages reportedly call it deprecated in favour of `graph.facebook.com`.
- That a new app gets these permissions without review, and the localhost rule (Meta's source is a 2018 post).
- When the Page token stops working. Meta says a Page token from a long-lived user token has no expiry date but can end under certain conditions; WanderHub shows **Reconnect** when Facebook rejects it.

## Sources (read 2026-12-24)
- https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow
- https://developers.facebook.com/docs/facebook-login/security
- https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
- https://developers.facebook.com/docs/pages-api/getting-started
- https://developers.facebook.com/docs/video-api/guides/publishing
- https://developers.facebook.com/docs/graph-api/overview/access-levels
- https://developers.facebook.com/docs/development/build-and-test/app-modes
- Search results only: https://developers.facebook.com/docs/graph-api/reference/page/videos/ and https://developers.facebook.com/blog/post/2018/06/08/enforce-https-facebook-login/
