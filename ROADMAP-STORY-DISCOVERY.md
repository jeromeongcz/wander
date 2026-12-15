# Story Discovery

A top-level workspace to brainstorm, research, refine and save story ideas before creating a project. It never requires a project and is never a step of production. No new provider and no paid API. Nothing is generated or approved without the user.

## Decisions (approved 2026-12-15)
1. Research uses Claude Code's web search first. Codex only if its sources can be checked against real search results. OpenRouter search costs money, so it shows that live research is unavailable and offers Copy Discovery Prompt. Never accept a link the search did not return.
2. Confirm AI use once per conversation, and again when provider, model or Research mode changes. This is an exception to the confirm-every-time rule in UI-UX.md.
3. Provider and model come from Settings through a Discovery AI route. No picker in the chat.
4. One Discovery request at a time, independent of the one planning job.
5. Deleting a conversation is permanent after a confirmation. Saved stories keep their own copy.
6. Copy Prompt and Import come with story cards in Phase 2.
7. Create Project prefills the normal creation screen. Sources arrive unchecked. Ask before replacing an unsaved draft.
8. The tab is "Story Discovery", shortened to "Discover" on narrow screens, after Projects.
9. One branch and draft pull request; stop after each phase; merge only on the user's word, planned after Phase 6.

## Phases
- [x] 0: architecture review.
- [x] 1: tab, workspace, conversation list, saving, responsive layout (approved).
- [x] 2: AI replies, story cards, follow-ups, status, retry and cancel, Copy Prompt and Import (approved; checked with a fake provider only).
- [x] 3: refinement, versions, saved stories library (approved).
- [x] 4: research, sources, fact and fiction classification (approved; no real search has run).
- [x] 5: Create Project (approved).
- [ ] 6 (implemented, awaiting review): end-to-end, upgrade, recovery, duplicate, accessibility, performance and regression checks.

## Data and API
Discovery tables are prefixed `discovery_` and hold no foreign key to projects, scenes or assets, because deleting a project removes every row that references it. They are created by `app/server/discovery/` without changing `user_version` (the image-generation cleanup runs only below version 6). An existing database is backed up to `db-backups/` before they are first added. Conversations are served by `/api/discovery/…` and are not part of `/api/state`.

Jobs and notices require a project or scene, so Discovery has its own job and notice tables, shown in the shared Jobs and Notifications lists.

## Replies
- The AI route is the "Story Discovery" override in Settings, otherwise the default. The server refuses a request until that exact provider, model and reasoning has been confirmed for the conversation.
- One request per reply, with no automatic retry or fallback, stopped after five minutes. The raw answer is saved before it is read.
- Sent: the latest story cards and any the message names by number, older card titles, the last six messages (shortened) and the new message. Never projects or files.
- Cards are numbered through the conversation. A changed card is a new version of the same idea; the old one is kept.
- Outside Research mode the assistant cannot browse, any link it writes is removed, and Fact-based and Folklore cards are marked "not checked".
- Outside assistants: [the import format](docs/STORY-DISCOVERY-FORMAT.md).

## Research
- Claude Code only, with its web search and no other tool: pages are not fetched and nothing on this computer can be read. At most ten minutes. Codex and OpenRouter Free do not return what they searched, so they are refused and Copy Discovery Prompt is offered. Nothing is switched automatically.
- A link is kept only if the search returned it, compared with the search tool's own result, never with the model's words. Other links are removed and counted.
- Findings are Fact, Folklore or Speculation; a Fact with no accepted link becomes Unverified. Invented material stays in story cards.
- A link shows that the search found a page, not that the page says what is claimed. The screen says so.
- An imported answer keeps its web links, marked "not checked".
- Searching the web is confirmed separately, and leaving Research is confirmed again.

## Create Project
- On every story card and saved story. It fills the normal Create Video screen and creates nothing: saving, generating and approving are the usual steps.
- Title, production notes (premise, hook, details), content type from the story type, a listed genre and the length are filled in. Everything else keeps the usual defaults.
- HTTPS sources arrive unchecked, at most 8, with a note to paste the supporting passage. Unchecked sources are not sent for the script.
- An unfinished Create Video draft is replaced only after asking. The project keeps no link back to the story.

## Refining and Saved Stories
- Refining one card always gives a new version of it; "Similar stories" gives new ideas instead. The earlier card stays.
- A saved story keeps its own copy, so editing it does not change the conversation, and deleting the conversation does not delete it.
- **Keep refining** reopens the source conversation. If the story was edited, or the conversation was deleted, the saved copy is added there (or in a new conversation) as a new version. No AI request is made.
