# Publish & Export: new layout, thumbnails, watermark and posting to Facebook: plan

Status: **built, not tried on the real Facebook yet.** Posts, numbers and comments are kept in a file of their own (`facebook.sqlite`) instead of the main database, so they stay out of backups. No font was added.

## Goal
In the Publish tab, click **Connect Facebook**, sign in on Facebook's own page, choose which Page to use, then post the finished video there. No tokens to copy or paste.

## What you will see
1. **Connect Facebook** opens a Facebook window. You sign in and allow access there. WanderHub never sees the password.
2. The window closes and WanderHub lists the Pages you can post to. Pick one. If there is only one, it is still shown for confirmation.
3. The card says **Connected: <Page name>**, with **Change Page** and **Disconnect**.
4. On the Facebook tab, write or generate the description, check the title, hashtags and thumbnail, and see a preview of the post.
5. **Post to Facebook** opens a final check with the Page and everything that will be sent, and two choices: **Save as draft** (preselected) or **Publish now**.
6. Upload progress, then "Facebook is processing", then **Open on Facebook**.

## One-time setup (done by the owner, on Meta's site)
Facebook only allows a login button for a registered app, so this cannot be skipped. It is done once.
1. Create an app at developers.facebook.com (logged in, or Meta says the page does not exist) with the use case **Manage everything on your Page**. It uses Facebook Login for Business, which needs a **Configuration ID** instead of a list of permissions; WanderHub asks for it.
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

### New layout of step 4, Publish & Export
**Today:** one long column. Nine export fields come first, then the finished video, then the publishing kit, then the thumbnail maker. The result is below the settings, it is not clear what is still missing, and this is the only production step without the bottom action bar.

**New order: the video first, settings last.**

```
[ Video ready ] [ Thumbnail chosen ] [ Description needed ] [ Page connected ]
+-------------------------------+  +--------------------------------------+
| Finished video (large)        |  | Thumbnail: suggestions, chosen marked|
| size, length, up to date?     |  +--------------------------------------+
| Download   Render again       |  | Post text: Facebook YouTube TikTok   |
+-------------------------------+  |  Instagram; title, description, tags |
| Video settings: one-line      |  +--------------------------------------+
| summary, Change               |  | Facebook: Page name, Change Page     |
+-------------------------------+  +--------------------------------------+
[ Back ]      what is needed next               [ one main button ]
```

- **Progress row:** four short statuses, each with an icon and words, never colour alone. Click one to go to its card.
- **Finished video:** the largest thing on the page. It stays in view on wide screens while the right side scrolls. A tall 9:16 video is limited in height so the Download button stays visible. Older renders are in a small **Versions** menu.
- **No video yet:** the same place shows a drawn frame of the project and one large **Render video** button. While rendering, it shows the progress and Cancel there.
- **Out of date:** a clear band on the video, "You made changes after this render", with **Render again**.
- **Video settings:** a one-line summary such as "Best quality, captions on, watermark on, no intro". **Change** opens the fields in groups: Quality, Titles, Watermark, Advanced (scope, frame rate, scene cuts). Every current option is kept.
- **Post text:** platform tabs, then title, description, hashtags and **Write with AI**. A preview of the post opens on demand.
- **Facebook card:** connect, or the connected Page. Until that phase is built the card is not shown, and neither is its status.
- **Bottom bar:** the existing `StepBar`, with one main button that is always the next useful thing: **Render video**, then **Download video**, and **Post to Facebook** once a Page is connected. The text beside it says what is missing.
- Technical output checks, render history and the "Native HyperFrames" label move into one folded **Details**.
- **Saving:** post text saves by itself after a short pause and shows "Saved". The existing version check still protects against two windows overwriting each other. This replaces the separate Save button, so posting always uses what is on screen.

**Look:** the app's own colours, cards, 12px corners and Lucide icons, in dark and light. No new style, font or library. Calm motion only, and none with reduced motion.

**Phone (375px):** one column in the order progress, video, thumbnail, post text, Facebook, settings, with the bar at the bottom and no sideways scrolling. Buttons are at least 44px high.

### Description and post details
Built on the existing publishing kit (`publish_kits`, `platformText`, `follow`). The Facebook tab already has a title and a description of up to 5,000 characters. Today the description is only the story's one-line summary plus hashtags.

| Field | Where it comes from | Needed to post? |
|---|---|---|
| Description | Written by you, from the plan, or **Write with AI** | Yes |
| Title | Kit title, up to 100 characters | Yes for a video |
| Hashtags | Kit hashtags, placed at the end; 3 to 5 suggested, up to 12 kept as today | No |
| Thumbnail | The improved Thumbnail maker, see below | No, Facebook picks one |
| Subtitles | The SRT file, only when captions are not already drawn in the video | No |
| AI-made content | Your choice, see below | You must answer |
| Credits | One line you can edit, for music or voices that need one | No |

**Write with AI**
- Uses the existing "Publishing metadata" AI setting, which has a provider choice but no feature behind it yet. Same rules as every other AI step: your chosen provider, no paid OpenRouter request, no silent switch.
- Runs only on a click. Input is the approved plan's title, summary and scenes, the language and the video length. Nothing from Facebook is sent.
- Returns an opening line, a short body, one question or call to action, and hashtags, as validated structured text. Language follows the project (English, Filipino, Cebuano, Taglish) and can be changed.
- Three tones: **Storytelling**, **Short and punchy**, **Friendly**.
- Shown as a suggestion with **Use this**, **Try again** and **Keep mine**. It never replaces your words by itself, and must not invent facts, names or links that are not in the plan.
- The opening line is put first, because Facebook shortens long descriptions. The preview marks roughly where "See more" may appear and calls it an estimate.

**Page defaults** (saved once per Page, editable on each post): a footer such as "Follow for more stories" with your links, usual hashtags, and tone.

**AI-made content**
- Meta requires a label for photorealistic video or realistic-sounding audio made with AI, and its help page gives a cartoon-style video as an example that needs none. The stickman pictures look like that second case, but **a cloned or realistic AI voice may need the label**.
- WanderHub asks, says which kind of voice the video uses, and preselects **Yes** when there is an AI voice. You decide.
- Facebook's posting service has this setting for Reels (`is_ai_generated`) but not for normal videos. For a normal video WanderHub offers to add "Made with AI" to the description, and says that you may still need to turn on the label on Facebook.

**Rights reminder**
- `docs/audio/MODEL-LICENSES.md` records that OmniVoice, used by VoiceStudio, is listed as noncommercial. If a video uses such a voice, the final check warns before posting, since a monetized or business Page may count as commercial use. It is a warning, not legal advice or a block.

### Catchy thumbnails
Improves `app/client/thumbnail-maker.tsx`; it is not a second tool. Every picture is still drawn by the app from the project's own shots: no image generation and no picture uploads.

**Today:** you find a moment by hand, the text starts as the full video title, white with a dark outline, in a plain system font, over the shot's own framing. It can only be downloaded, and nothing is remembered.

**Suggestions first.** Opening the maker shows **six ready thumbnails** side by side, made from different moments, layouts and texts. Click one to use or adjust it. They are drawn locally and free, without AI.
- Moments come from the saved plan: somebody with a strong expression, speaking, or in the middle of an action; the teaser shot when there is one. Moments inside a transition, with nobody in view, or nearly black are skipped.
- The last scene is left out of the suggestions so the ending is not given away. You can still choose it.

**Hook text instead of the title.** Two to five large words, such as "SINO ANG KUMATOK?".
- **Suggest text** uses the same "Publishing metadata" AI setting as the description and gives five choices in the project's language. The description and thumbnail text are written to go together, not repeat each other.
- It must be true to the story and must not reveal the ending. Without AI, the title is used, and you can always type your own.
- One word can be highlighted in the accent colour.

**Layouts** (four, each made for 16:9, 9:16 and 1:1):
1. **Big face:** close-up of one character, text beside or below.
2. **Face-off:** two characters, text between or above.
3. **Mystery:** darkened scene with a spotlight on one person or object.
4. **Scene title:** the whole scene with a strong text band.

**Controls,** kept few: moment, layout, who to focus on, zoom and position, text, highlighted word, text colour, text position.
- **Expression for the thumbnail:** as in the shot, or stronger (surprised, scared, angry, sad, happy). It changes only this picture, never the video.
- **Pop:** brighter character, darker edges and background. In the 2D styles the character can also get an outline; in 3D worlds only the spotlight and darkening are promised until an outline is tested there.
- One bold font that looks the same on every computer. The app has no bundled font now, so this adds one openly licensed font file with ñ and accents. Adding it needs your approval, with its name, source and licence.

**Readable when small.** A preview at phone size sits beside the large one. The maker warns when the text is too small, covers a face, has weak contrast, or sits near an edge that may be cropped (edges are an estimate).

**Saving**
- The choices are kept with the publishing kit, so the thumbnail can be reopened and changed. If the shot is edited later it is marked **Out of date**, never silently redrawn.
- **Use for this post** saves the finished picture; Download stays for manual uploads. The server accepts only a picture made by this maker's page, checked with the existing `validatePng`, at the video's exact size and under 10 MB.
- YouTube, TikTok and Instagram can use the same picture by download.

### Watermark with your own text
A faint word or short name of your choice, drawn into the video at a different place in each scene.

**Text**
- Type anything up to 24 characters, for example WANDER, your Page name or a series name. Quick picks fill in the project title and, once connected, the Facebook Page name.
- Kept per project. A new project starts with the last text used; the very first one starts with WANDER. Changing the text changes only later renders, and an empty text means no watermark.
- Longer text is drawn smaller so it always fits inside the margins. The place search uses the real width of the text, so a long name is kept off faces too. ñ and accents are supported; line breaks and emoji are refused with a plain message.

**Look**
- Soft white letters at about 20% strength with an even fainter dark edge, so it can be found on both light and dark pictures without standing out. Letter height about 3.5% of the frame's shorter side. These are starting values, to be settled by looking at real videos.
- No box, no movement and no blinking. It uses the same bundled font as the thumbnails if that is approved.

**Place**
- One place per scene, held still through all shots of that scene. The next scene always gets a clearly different place.
- Random, but remembered: the place is worked out from the project, the scene and a saved shuffle number. Preview and export therefore match, and rendering again does not move it. **Shuffle places** picks new ones.
- **Away from the edges:** the whole word stays at least 12% of the width and height inside the frame.
- **Never on a face:** each shot is sampled several times a second, and every visible face, with a margin around it, is kept clear, including while people or the camera move.
- Also kept clear: captions, and any paper, phone or sign shown in the picture.
- If no place is clear for a whole scene, it may change place when the shot changes, never in the middle of a shot. If a shot has no clear place at all, such as a face filling the frame, that shot has no watermark and the maker is told which one. Keeping faces clear always wins.

**Where it appears**
- Every story scene and the teaser. Not on the intro and outro cards, and not on thumbnails.
- Drawn after the picture and before the captions, so captions stay on top and it fades with the scene.

**Setting:** on or off in the export options, on by default for new exports, with Shuffle beside it. Turning it on or off does not undo any shot approval. Videos already exported do not change; render again to add it.

**How**
- One shared function draws it for both the player (`sequence-player.tsx`) and the export (`export/native.mjs`), the way `drawCaptionAt` does.
- 2D styles: `buildStage` already reports face positions, and `shot-quality.ts` already turns them into places on screen. That part is moved into shared code and reused, not written twice.
- 3D worlds: the current face check skips them, so face positions must be worked out through the 3D camera. This is the main new work.
- Older projects made of pictures or clips have no face positions. They get no watermark, with a note, because clear faces cannot be promised.

**Facebook:** Meta's creator guidance advises against watermarks from *other* apps and says that adding your own does not make reused content original. Nothing found says a faint mark of your own on your own video is penalised.

### Checks before posting
- **Stops posting:** no finished full video, or the video is older than the latest edits; text still being saved or in conflict; empty description; text over the limit; thumbnail over 10 MB (Meta's limit); AI question unanswered; Facebook not connected.
- **Warns only:** already posted to this Page; draft-quality or 720p export; no sound; captions off; voice with a noncommercial licence.
- The final check shows exactly the text to be sent. That text is saved with the post, so later kit edits do not change the record.

### After posting
- Read the video's `status` until it is ready or failed, with the reason in plain words. Stop checking after a time limit and offer **Check again**.
- History per project: date, Page, draft or public, description sent, link.
- Editing or deleting a post is done on Facebook; the link opens it.

### Video or Reel
- Meta documents Reels as 9:16, 3 to 90 seconds, 24 to 60 fps, at least 540x960, through its own `/video_reels` route with `DRAFT` or `PUBLISHED`. WanderHub's 9:16 exports at 24 or 30 fps fit when the length does.
- A project that fits preselects **Reel**; everything else is **Video**. You can switch when both are possible, and the reason is shown when they are not.

### Posting
- Only the newest completed, non-stale full-video export, the same choice the Publish tab already makes, with the saved kit's Facebook title and text.
- Upload: `POST /<APP_ID>/uploads`, send the bytes to `upload:<session>`, resume from the returned `file_offset`, then `POST /<PAGE_ID>/videos` with the file handle.
- Draft: `published=false` with `unpublished_content_type=DRAFT`.
- Thumbnail goes as `thumb` in the same request. Setting it afterwards needs two more permissions, so that is avoided.
- Subtitles go to `/<VIDEO_ID>/captions` after the video exists, named `<name>.<locale>.srt`, at most 200 KB. If this fails the post stays and only the subtitles are reported as failed.
- One constant holds the Graph version (v27.0 in Meta's docs on 2026-12-24).
- `facebook_posts` table (project, export, Page, video id, state, time; no tokens), added to `TABLE_MODULE` under `video-projects`.
- **Never post twice:** the row is written before the final `/videos` call. If the reply is lost, the state becomes **Check Facebook**, with no automatic retry. Posting the same export to the same Page again needs a second confirmation.
- Universal progress with Cancel during upload. Cancel is disabled once the final call is sent.
- Never triggered by Autopilot.

## Security point to settle first
`WANDERER_REMOTE_TOKEN` is **not set** on this PC while remote access is. Unless something else protects that address, anyone who can open it could post to the connected Page. Connect, change Page, disconnect and post will therefore refuse requests from the remote address until that token is set; the local address keeps working.

## Phases (stop for review after each)
1. **New layout.** Progress row, video first, grouped settings, post text, bottom bar, automatic saving, using today's features only. *Done when* you approve it on a computer and a phone, in dark and light, with a 16:9 and a 9:16 project, and every current export option still works.
2. **Watermark.** Your own text, shared drawing, places per scene, faces kept clear in 2D and 3D, on/off, Shuffle. *Done when* three real exports (one 9:16, one with a 3D world, one with close-ups) are watched from start to end: it is faint, differs per scene, stays off the edges and never touches a face.
3. **Catchy thumbnails.** Six suggestions, hook text, four layouts, expression, pop, small preview, warnings, saving. Nothing is sent to Facebook. *Done when* thumbnails from three real projects, one of them 9:16 and one with a 3D world, are clear at phone size and you would use them.
4. **Description and post details.** Write with AI, tones, Page defaults, AI question, credits, preview, checks. Nothing is sent to Facebook, so it is useful for manual uploads too. *Done when* a real project has a description you would post, in English and Filipino.
5. **Connect and choose a Page.** Settings for App ID and Secret, sign-in window, callback, Page picker, change, disconnect. *Done when* a real Page is connected by its owner.
6. **Post a video.** Final check, upload, draft or publish, subtitles, processing status, history, link. *Done when* one draft and one public post are seen on the real Page, the public one from a signed-out browser, with the right text and thumbnail.
7. **Post as a Reel.** The Reels route, automatic choice, and the AI setting. *Done when* one 9:16 project is a Reel on the real Page.

Phases 1 to 4 need nothing from Facebook and also help with manual uploads, so the Meta app can be set up meanwhile. The layout comes first because every later phase puts its controls into it.

Statistics, comments, auto-reply, scheduled comments and sharing to your other Pages are planned separately in [SOCIALS-PLAN.md](SOCIALS-PLAN.md) and come after phase 6.

Left out, only if asked: scheduling the posts themselves, audience limits, tagging people, places, Instagram, YouTube.

## Files
- New: `app/server/facebook.mjs`, `app/client/facebook.tsx`, `tests/facebook.test.mjs`, and a small prompt and reply check for the description beside the other AI steps in `app/server/creative/`.
- Also changed: `app/client/thumbnail-maker.tsx` (suggestions, layouts, saving), a small shared file for the layouts and moment choice, one font file, `tests/browser-stick-thumbnail.mjs`, kit fields in `app/shared/publish.ts` with older kits still loading, `tests/publish-kit.test.mjs`.
- Changed: `app/server/index.mjs` (routes, callback before `remoteLogin`), `app/server/transfers/registry.mjs`, `app/client/publish.tsx` (card, and the text saying WanderHub does not publish), comments in `publish.mjs` and `publish.ts`, `PROGRESS.md`.
- No new dependency: Node's `fetch` and `crypto` are enough.

- Layout: `app/client/export.tsx`, `app/client/publish.tsx`, `app/client/studio.tsx` (step 4 and its `StepBar`), `app/client/studio.css`. `ExportPanel` is also the preview in Video Production, which must look the same as now. Tests that find the current labels are updated with it.
- Watermark: new `app/shared/watermark.ts` and `tests/watermark.test.mjs`; changed `app/shared/export.ts`, `app/server/export/engine.mjs` (option), `app/server/export/native.mjs`, `sequence-player.tsx`, `shot-quality.ts` (face positions moved to shared code), and the export form.

## Tests (fake Graph server, no network)
- `state` missing, wrong, reused or expired; sign-in cancelled; permission declined; no Pages; Page without `CREATE_CONTENT`.
- No token or secret in any response, state update, log, database row or package.
- Callback works without the remote cookie; every other Facebook route is still refused.
- Description: a bad AI reply is refused and your text is untouched; the length limit counts footer, credits and hashtags together; old kits load; each check above stops or warns as listed.
- Thumbnail: same choices give the same picture; suggestions skip the last scene, transitions and empty moments; text stays inside the frame in all three shapes and in long Filipino words; changing the expression leaves the shot and the export unchanged; an edited shot marks it out of date; a wrong size or non-PNG is refused.
- Layout: no video, rendering, ready, out of date and failed states; every current option is sent as before; typing then leaving at once still saves; a conflict is shown and nothing is lost; no sideways scrolling at 375px; keyboard order follows the page.
- Watermark text: 1, 24 and 25 characters, ñ, only spaces, emoji; a long text still fits and avoids faces in all three shapes; a new project starts with the last text.
- Watermark: same project gives the same places in preview and export; neighbouring scenes differ; always inside the 12% margin in all three shapes; never overlaps a face, caption or insert at any sampled time, including walking and camera moves; a full-frame face leaves it out and reports the shot; off gives exactly today's picture.
- Subtitles are not sent when captions are drawn in the video; a failed subtitle upload keeps the post.
- Upload resumes at the right offset; cancel; expired token asks to reconnect; lost final reply does not post again.

## To confirm on the real Page (phases 5 to 7)
- Draft mode through the current upload flow, and Meta's size and length limits: not stated on the publishing guide.
- That `thumb` works together with the file handle, and whether a thumbnail can be set for a Reel: not stated.
- Whether a normal vertical video turns into a Reel by itself, how to get the post's link, and publishing a draft later: not stated. Until confirmed, drafts are published on Facebook.
- Meta's text limits: not stated, so the 5,000 and 100 already in the app stay as our own limits.
- Subtitle language codes for Filipino and Cebuano; Taglish has none.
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
- Search results only: https://developers.facebook.com/blog/post/2018/06/08/enforce-https-facebook-login/
- https://developers.facebook.com/docs/graph-api/reference/page/videos/
- https://developers.facebook.com/docs/video-api/guides/reels-publishing
- https://developers.facebook.com/docs/graph-api/reference/video/captions/
- https://developers.facebook.com/docs/graph-api/reference/video/thumbnails/
- Search results only: https://www.meta.com/help/artificial-intelligence/1783222608822690/ and https://about.fb.com/news/2024/04/metas-approach-to-labeling-ai-generated-content-and-manipulated-media/
- Search results only, watermark guidance: https://creators.facebook.com/blog/combating-unoriginal-content
