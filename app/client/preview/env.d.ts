declare const __WANDERHUB_PREVIEW__: boolean;
declare const __WANDERHUB_BUILD_INFO__: {
  branch: string;
  commit: string;
  pullRequest: string;
};
interface Window {
  __wanderhubPreviewGuardInstalled?:boolean;
  __wanderhubPreviewOriginalFetch?:typeof fetch;
}
