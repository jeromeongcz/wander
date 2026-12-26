# WanderHub

> Based on the Wanderer application, imported from [jeromeongcz/Wanderer](https://github.com/jeromeongcz/Wanderer) at commit 852f1ab for the scene-first production enhancement. Typecheck, build and the unit and browser suites run in [CI](.github/workflows/ci.yml).

AI Cinematic Video Studio — a separate, video-first project focused on high-quality storytelling, simple production and efficient AI usage.

Create → Creative Studio → Scene Production → Video Production → Export.

Support original short stories and series, magic and superpowers, folklore, mysteries, facts, history, science and custom videos. Every picture is drawn and animated by the app with Three.js in three artwork styles, with living characters, dialogue, effects and reusable designs. HyperFrames renders the video. No pictures to upload and no paid external API is required. Codex, Claude Code and OpenRouter Free are proposed creative providers through supported integrations.

## Planning documents
- [Roadmap](ROADMAP.md)
- [Creative Studio V2](ROADMAP-CREATIVE-STUDIO-V2.md)
- [AI Provider Switcher](AI-PROVIDERS.md)
- [Architecture](ARCHITECTURE.md)
- [Workflow](WORKFLOW.md)
- [UI/UX](UI-UX.md)
- [Universal progress system](PROGRESS-SYSTEM.md)
- [Benchmarks](BENCHMARKS.md)
- [Agent instructions](AGENTS.md)
- [Progress](PROGRESS.md)
- [Story Discovery](ROADMAP-STORY-DISCOVERY.md) and its [import format](docs/STORY-DISCOVERY-FORMAT.md)

## Run the local studio

Requires Node.js 24 or newer (CI runs Node 24). Check with `node -v`: on the Mac mini a new shell can find an older `node` first, such as Node 22, which does not match the declared requirement. Use Node 24 or newer, for example Homebrew `node@25` at `/opt/homebrew/opt/node@25/bin`. Install and start from this repository:

```sh
npm ci
npm run start
```

On Windows 10 or 11, install Node.js 24, FFmpeg (it must be on `PATH`) and Chrome, then run the same two commands in PowerShell. Windows support is being added in stages: starting, stopping and opening the app are covered; local English speech (Flite) and Codex or Claude launched from WanderHub are not verified there yet, so upload recordings and use the other supported providers. The Windows check in CI reports what passes.

`npm run start` rebuilds the app, restarts this checkout's running server if needed, and opens `http://127.0.0.1:4318` in the browser. Leave the terminal open while using WanderHub; press Ctrl+C to stop it. When the older `WanderHub-super-simple` service owns the port and shared workspace, the launcher stops that verified service first. Other unknown servers are left running and reported. In this multi-checkout layout, the launcher uses the existing `WanderHub/workspace` data folder by default; set `WANDERER_DATA_DIR` to choose another folder. For local UI development run `npm run server -- --dev` and, in another terminal, `npm run dev`, then open `http://127.0.0.1:5173`. Run one server per workspace. Projects, scenes, jobs, notifications, and original preview bytes live in the ignored workspace directory. Browser appearance and provider display defaults are stored on the current browser.

**Story Discovery** is an optional place to work out an idea before there is a project: a saved conversation that returns story cards, which you can refine, save and turn into a new video. It uses your configured AI only after you confirm, or works by copying a prompt to another assistant and importing the answer. Web research needs Claude Code.

Create a video project, save Creative Studio notes, add a scene in Scene Production, and import a local JPG, PNG, WebP, MP4 or WebM (up to 128 MB). A supported video plays and seeks without regeneration. You can also use local raster plates, the approved asset library, scene motion and sound, the timeline, and native MP4 export.

Narration and dialogue use voices already on the computer (Flite, macOS or Windows system voices); nothing is downloaded or paid. Choose the narrator voice, pace and pauses in Audio & Effects.

The prototype is loopback-only. Remote service management and Tailscale are not part of this phase. Wander Studio is independent. Native MP4 needs FFmpeg/FFprobe and working Chromium (set `HYPERFRAMES_BROWSER_PATH` if needed). English local voice is optional and uses Flite SLT; importing your own finished voice needs no TTS engine. AI planning is optional and never required for these local paths.

## Verified benchmarks and rollout

- [Phase 10 benchmark and acceptance report](docs/PHASE-10.md)
- [Native B01–B04 benchmark source and report](benchmarks/phase0)
- [Provider configuration and pending authenticated checks](docs/PHASE-2.md)
- [Phase status](PROGRESS.md)

The final feature branch includes the preceding app phases and the exact original Phase 0 benchmark fixtures. Running benchmarks only calls local tooling. No developer or personal credentials are included.

### Private remote access with Tailscale

WanderHub listens on `127.0.0.1` only. By default it accepts localhost requests and has no enabled remote hostname. If you want to access it from another device on your tailnet:

1. Copy `.env.example` to `.env` in the repository root. Set `WANDERER_PORT=4318`, `WANDERER_ALLOWED_HOSTS=studio.example-tailnet.ts.net` and `WANDERER_ALLOWED_ORIGINS=https://studio.example-tailnet.ts.net`. Replace the placeholders with the exact hostname shown by Tailscale Serve. Do not include a path, trailing slash or wildcard. Multiple host/origin pairs can be separated by commas.
2. Build the app with `npm run build`, then start or restart `npm run server`. The server reads the root `.env` at startup even when launched directly with Node; existing process environment values take precedence. Keep `.env` private and out of Git.
3. On the WanderHub computer, use [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve): `tailscale serve --bg http://127.0.0.1:4318`. Use the matching port if you changed it. Check `tailscale serve status`, then open the printed HTTPS URL from an allowed device on the tailnet. Serve can keep its proxy running in the background, but WanderHub must also be running.
4. Restrict Serve access with your tailnet policy to devices and people you trust with your entire WanderHub workspace. To also require a sign-in, set `WANDERER_REMOTE_TOKEN` in `.env` to a long random value (at least 16 characters, for example from `openssl rand -base64 24`) and restart WanderHub. Each remote browser is asked for it once and stays signed in for 30 days; changing the token signs every device out. Without it, anyone who can reach the Serve address has full access. Do **not** use Tailscale Funnel, a public proxy, or router port forwarding.

Remote write requests must use the same configured HTTPS origin and the usual X-Wanderer request marker. This is not cross-origin API access: open the app at its configured HTTPS URL, not from a different site. Use the built app rather than exposing the Vite dev server.

## Limits

- **Heavy-job lock across apps.** WanderHub's video rendering and export use a lock file in `~/Library/Application Support/WanderHub/locks`, so two WanderHub workspaces on the same Mac do not run heavy jobs together. The original WanderHub application does not read this file, so it can still start a heavy job while a WanderHub job runs. Until it participates, run one of the two apps at a time.
- **Shot approval.** A shot with no background is a warning in the plan, and it blocks that shot's approval and export until a background or full-frame sequence covers the whole shot.

### Local engine authorization

Engine folders are executable code. Connect or authorize an engine only from the WanderHub computer using its `http://127.0.0.1:4318` or `http://localhost:4318` address (adjust the port if configured). Remote browsers, including signed-in Tailscale browsers, cannot change executable folders, discover a replacement engine or install one. They can use an engine after it has been authorized locally.

Discovered folders, older saved folders and `WANDERHUB_ZONOS3_DIR` paths need a one-time **Authorize this folder** action before execution. Existing artwork, voices and approvals are retained. Disconnecting or asking to find the engine again removes that authorization; a new folder needs authorization. Engine paths and authorizations are machine-local settings: exports omit them, imports cannot grant them, and complete restore retains this computer’s existing values. Authorization binds the resolved folder, not a cryptographic checksum of every installed executable; keep that folder accessible only to trusted local users.

Remote sign-in sessions have a server-enforced 30-day expiry and are bound to their HTTPS host. Changing `WANDERER_REMOTE_TOKEN` invalidates them. Sessions from older versions must sign in again.
