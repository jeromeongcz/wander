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
- [ ] 1: tab, workspace, conversation list, saving, responsive layout (implemented, awaiting review).
- [ ] 2: AI replies, story cards, follow-ups, status, retry and cancel, Copy Prompt and Import.
- [ ] 3: refinement, versions, saved stories library.
- [ ] 4: research, sources, fact and fiction classification.
- [ ] 5: Create Project.
- [ ] 6: end-to-end, migration, failure, recovery, accessibility and performance checks; documentation.

## Data and API
Discovery tables are prefixed `discovery_` and hold no foreign key to projects, scenes or assets, because deleting a project removes every row that references it. They are created by `app/server/discovery/` without changing `user_version` (the image-generation cleanup runs only below version 6). An existing database is backed up to `db-backups/` before they are first added. Conversations are served by `/api/discovery/…` and are not part of `/api/state`.

Jobs and notices require a project or scene, so Phase 2 needs Discovery's own job and notice tables.
