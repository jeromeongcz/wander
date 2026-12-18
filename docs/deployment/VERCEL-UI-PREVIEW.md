# Vercel UI Preview

The dedicated preview bundle uses the existing WanderHub React application and its production styling. Build it with `npm run build:preview`; it writes static files to `dist-preview/` and does not load `vite.config.ts`, the local `.env`, or the local API proxy. The standard local build and server scripts are unchanged.

In preview builds, the browser uses synthetic sample projects and an in-memory/persisted demo API. Project creation, editing and deletion affect only that demo state. Reset Demo Data clears the preview state and WanderHub UI preferences. API operations outside the small demo surface return a clear unavailable response. Upload XHRs and external fetches are blocked; EventSource is replaced with a browser-only stub. No Vercel Function, local WanderHub service, AI provider, inference engine, model download, or renderer is part of the preview build.

The persistent banner identifies the environment as a preview and displays safe public build metadata (branch, abbreviated commit, and PR number when supplied). The build accepts only these metadata variables: `VERCEL_GIT_COMMIT_REF`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_GIT_PULL_REQUEST_ID`, `GITHUB_HEAD_REF`, `GITHUB_SHA`, and `GITHUB_PR_NUMBER`. They are syntax-checked and compiled as display strings. Do not add secrets or private workspace values to this allowlist.

Phase 1 is local implementation and validation only. Phase 2 must create/configure the Vercel project and enable Authentication for All Deployments before connecting Git or publishing any deployment. Confirm the account entitlement first; do not enable paid services or alter billing. The deployment root/output configuration must serve `dist-preview/` as static content only.
