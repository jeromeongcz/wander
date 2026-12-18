# Vercel UI Preview

The dedicated preview bundle uses the existing WanderHub React application and its production styling. Build it with `npm run build:preview`; it writes static files to `dist-preview/` and does not load `vite.config.ts`, the local `.env`, or the local API proxy. The standard local build and server scripts are unchanged.

In preview builds, the browser uses synthetic sample projects and an in-memory/persisted demo API. Project creation, editing and deletion affect only that demo state. Reset Demo Data clears the preview state and WanderHub UI preferences. API operations outside the small demo surface return a clear unavailable response. Upload XHRs and external fetches are blocked; EventSource is replaced with a browser-only stub. No Vercel Function, local WanderHub service, AI provider, inference engine, model download, or renderer is part of the preview build.

The persistent banner identifies the environment as a preview and displays safe public build metadata (branch, abbreviated commit, and PR number when supplied). The build accepts only these metadata variables: `VERCEL_GIT_COMMIT_REF`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_GIT_PULL_REQUEST_ID`, `GITHUB_HEAD_REF`, `GITHUB_SHA`, and `GITHUB_PR_NUMBER`. They are syntax-checked and compiled as display strings. Do not add secrets or private workspace values to this allowlist.

## Protected Vercel project status

Phase 2 created the `wanderhub-preview` project in the **Wanderer** team and linked it to `jeromeongcz/wanderhub`. Project settings use Node 24, `npm ci`, `npm run build:preview`, and `dist-preview/` as the static output. Vercel Authentication is confirmed enabled for **all** deployments (`ssoProtection.deploymentType: all`). The project is on the Hobby plan; no paid service or billing setting was changed.

The GitHub repository is linked and PR #310 remains a draft. Production already tracks `main` under **Settings → Environments → Production → Branch Tracking**. The earlier diagnosis that this setting needed changing was incorrect; the cause of the initial Production classification is unconfirmed. That initial build was canceled.

Automatic previews are enabled. Pushing commit `25b8a9a` triggered Git deployment `dpl_9gD7g65Bb3UkT86rRbkQV8YUEhT8`, which reached READY with the normal Preview target (`null` in the deployment API) and the feature-branch alias. An unauthenticated request returned HTTP 302 to Vercel sign-in. Authenticated fetches returned the app HTML and JavaScript; the deployed bundle contains branch `feature/vercel-ui-preview`, commit `25b8a9a`, PR `310`, and the simulation banner. The stable branch URL is https://wanderhub-preview-git-feature-vercel-ui-preview-wanderer19.vercel.app.

Local browser interaction tests passed during Phase 1. Deployed browser interaction and visual acceptance have not been repeated against Vercel; authenticated HTTP checks verify delivery and protection, not every user interaction. PR #310 is unmerged.

Keep the project static and do not add Vercel Functions, local backend URLs, production workspace data, credentials, or secrets.
