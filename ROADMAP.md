# Master Development Roadmap V1

## Scene Production V3

Four workspaces, three editor tabs, shared preview, captions and final review are implemented on the Phase 4–8 pull requests (Phases 1–3 are merged). See `PROGRESS.md` for what was checked and what was not.

## Visual Production V4
See [composition-first roadmap](ROADMAP-VISUAL-PRODUCTION-V4.md) and [baseline evidence](docs/VISUAL-PRODUCTION-V4-EVIDENCE.md). V4 continues unfinished V3 prompt/reference work without replacing the existing full-frame workflow or HyperFrames. Phase 1 source investigation and read-only diagnostic added; CI and real project evidence pending.
This is the original master scope; its checkboxes are not a complete statement of current implementation status. See `PROGRESS.md` and the linked specialized roadmaps for recorded implementation and verification evidence. Output first; no mandatory SVG or paid API.

## Adaptive Motion & Visual State Planning V3

[Roadmap and phase gates](ROADMAP-ADAPTIVE-MOTION-V3.md). Phase 0 audit and Phase 1 optional settings are complete for review, based on main `05aa796`; see [Phase 1 evidence](docs/ADAPTIVE-MOTION-V3-SETTINGS.md). [Phase 2 shared advisory policy](docs/ADAPTIVE-MOTION-V3-POLICY.md) is implemented for review; [Phase 3 configured planning integration](docs/ADAPTIVE-MOTION-V3-SCENE-PLANNING.md) is also implemented for review; [Phase 4 coverage diagnostics](docs/ADAPTIVE-MOTION-V3-COVERAGE.md) are implemented for review; targeted expansion controls remain Phase 5. [Confirmed baseline and proposed settings](docs/ADAPTIVE-MOTION-V3-BASELINE.md). Subsequent phases and live generation require explicit approval.

## Production Simplification V6 — Full-Frame Only
See [ROADMAP-PRODUCTION-SIMPLIFICATION.md](ROADMAP-PRODUCTION-SIMPLIFICATION.md). V6 supersedes conflicting V5/V5.1 requirements. The source baseline is archived at `backup/legacy-production`. Phase 2 is in progress: new projects use full-frame shots and legacy-format projects display an archive notice, while legacy-only server paths remain. The user authorized cleanup of project records and project-bound media; global settings and credentials are to be retained. No production database or default workspace is mounted in this Cloud checkout, so none has been cleaned. Current implementation and phase evidence are summarized in `PROGRESS.md`.

## Phases
- [ ] 0 — feature/quality-validation: native HyperFrames, deterministic procedural scene, cinematic raster artwork, visible character movement, talking character/lip sync, render performance and measured AI/image usage. Gate: actual playable short samples.
- [ ] 1 — feature/app-foundation: application shell, workflow stepper (now four steps, see below), simplified UI, universal themes, project saving, notifications, centralized universal progress and basic job state and AI provider header shell. Integrate progress into every subsequent action.
- [ ] 2 — feature/creative-studio: Codex/Claude Code/OpenRouter Free supported integrations, per-process provider/model/reasoning routing and live header indicator, content/genre selection, original stories, factual research with sources, unified script/storyboard, characters/environments, structured scene specifications.
- [ ] 3 — feature/artwork-engine: raster import, ChatGPT prompt/import workflow, procedural art, optional image provider, reference/expression/action sheets, reusable library, budgets.
- [ ] 4 — feature/animation-engine: layered raster preparation, breathing/blinking, head/face/hand motion, hair/clothing, framing/parallax, reusable presets, smooth transitions, walking/running, spellcasting, transformations, multiple-character interaction, intro/outro, intensity/speed, environmental interaction and motion inspection.
- [ ] 5 — feature/effects-audio: magic/elemental effects, environment motion, cinematic lighting, local narration/dialogue, lip sync, music/SFX, captions and audio mixing.
- [ ] 6 — feature/video-production: native HyperFrames compositions, multi-scene assembly, transitions, synchronization, automatic/guided/manual modes, individual scene renders, 1080p MP4.
- [ ] 7 — feature/scene-editor: full/scene playback, drag/drop ordering, trimming, artwork/motion/dialogue/effects/camera corrections, add/duplicate/delete, natural-language refinement, selective regeneration, undo/redo and versions.
- [ ] 8 — feature/production-management: complete notifications, persistent queue, accurate progress, pause/resume/cancel where supported, priority, targeted retry, usage, interrupted-job recovery. Basic progress starts in phase 1.
- [ ] 9 — feature/series-studio: editable Series Bible, universe, season/episode plans, recurring identities/voices, powers and progression, world rules, continuity conflicts, approved canon updates, relevant context retrieval, cross-episode assets and usage.
- [ ] 10 — feature/production-optimization: complete benchmarks, compare Wander Studio at equivalent quality, improve motion/art consistency, optimize AI/image usage and rendering, validate full workflow.

## Cross-cutting scope
Creative plan: research, story structure, script/narration/dialogue, storyboard, character and environment design, art/motion/camera/audio direction, editing, selective regeneration and approval.
Artwork: PNG/JPEG/WebP, transparent assets, background/foreground layers, reference/expression/action sheets, local extraction and optional background removal, prompt generation, optional provider, selective regeneration, consistency, approval/versioning and usage budgets.
Assets: shared library of characters, environments, expressions, motion, effects, 3D models, voices, music, SFX, camera, transitions and templates; search/tags, previews, versions, cross-project reuse, license metadata, duplicate detection, import/export.
Audio: local TTS, narrator and multiple persistent character voices, dialogue timing, lip sync, emotional speech where supported, music/SFX/ambience, ducking, normalization, captions, manual import and selective regeneration.
AI: see [AI-PROVIDERS.md](AI-PROVIDERS.md); capability detection, model/reasoning selection, per-process switcher, token/image budgets, usage where available, structured output, caching, single agent, no silent fallback, provider-limit handling.
Video: deterministic timing, scene composition, assembly, transitions, audio/caption sync, preview/render consistency, cached scene rendering, progress/cancel, MP4 and integrity validation.
MVP: native render, four-step UI/themes/progress/notifications, all three creative providers, unified planning, raster import and viable art source, reusable assets, natural movement, effects, dialogue/lip sync, preview/edit/selective regeneration, complete 60-second benchmark.
Deferred: remote access/Tailscale, server management/startup/monitoring, advanced authentication/security audits/backups, native mobile, cloud rendering, collaboration, automatic publishing, full multitrack editor, advanced 3D combat, GPU-heavy image generation, 4K/60fps optimization. Basic safe execution, credential protection, saving and recovery remain mandatory.

## Four-step workflow restructure (feature/four-step-workflow)
- [x] Four steps: Creative Studio, Visuals & Animation, Compose and Refine, Export & Publish; Create is a separate screen; versioned idempotent migration; real completion status.
- [x] Creative Studio tabs; Visuals & Animation workspaces; motion undo/redo/duplicate; composition strip and local quality review; publishing kit (manual).
- [ ] Motion editor: keyframes, drag-and-drop clips, rotation/opacity, easing, per-animation show/hide, facial/body character animation.
- [ ] Compose: multitrack, split, per-cut transitions, timeline zoom, composition-level audio mixing, natural-language edits.
- [ ] Export & Publish: AI metadata generation, rendered thumbnails, authenticated platform publishing.
- [ ] Server-enforced approval gates in Guided mode.

## Local image generation (removed)
Optional ComfyUI generation was added here and later removed; see [COMFYUI-REMOVAL-PLAN.md](COMFYUI-REMOVAL-PLAN.md). The history is in PROGRESS.md and ROADMAP-IMAGE-GENERATION-V2.md.

## Scene Editor V5 (2026-12-15)

Phases 0–6 are merged: audit, recording reliability, Windows startup and export, editor layout and camera demos, voices and narration, sound levels, caption modes and word timing. Phase 7 is final verification and these documents. Later, not authorized: extra caption animations, performance profiles, manual per-word timing, alignment for recordings without engine timing, and any new speech engine (Piper needs a download approval).
