/** Deterministic contracts for prompts copied to an external image or video generator. */
export type ExternalAssetType =
  | 'character-reference'
  | 'face-reference'
  | 'environment-reference'
  | 'object-reference'
  | 'opening-frame'
  | 'keyframe'
  | 'video';

export const externalGeneratorProfiles=['universal','chatgpt-images','gemini','midjourney','flux','stable-diffusion','universal-video','sora','veo','kling','runway'] as const;
export type ExternalGeneratorProfile = typeof externalGeneratorProfiles[number];
export type ExternalWarningLevel = 'blocking' | 'review' | 'info';

export type ExternalPromptWarning = {
  code: string;
  level: ExternalWarningLevel;
  message: string;
  action?: string;
};

/** An attachment must refer to a real, available project asset. Formatting never invents one. */
export type ExternalPromptAttachment = {
  assetId: string;
  versionId: string;
  filename: string;
  label: string;
  subject?: string;
  role: string;
  approvalStatus: string;
  purpose: string;
};

export type ExternalPromptResult = {
  /** Complete, paste-ready positive instructions. `positive` is retained for API compatibility. */
  prompt: string;
  positive: string;
  negativeInstructions: string;
  /** `negative` is retained for API compatibility and generator profiles with a separate field. */
  negative: string;
  assetType: ExternalAssetType;
  generatorProfile: ExternalGeneratorProfile;
  renderingStyle: string;
  styleDirection: ExternalStyleDirection;
  /** Null means the caller has no authoritative format value. */
  aspectRatio: string | null;
  /** Present only when an existing timing resolver supplied a duration. */
  durationSeconds?: number;
  attachments: ExternalPromptAttachment[];
  warnings: ExternalPromptWarning[];
  compilerVersion: string;
  manualOverride: boolean;
};

export type ExternalPromptSection = {
  heading: string;
  text: string;
};

export type ExternalStyleDirection = {
  styleName: string;
  registryGuidance: string;
  registryExclusions: string[];
  approvedDirection: string | null;
  registryVersion: number | null;
  source: 'style-registry-default' | 'project-approved-direction' | 'unresolved-style';
};

export type ExternalPromptDraft = {
  assetType: ExternalAssetType;
  generatorProfile?: ExternalGeneratorProfile;
  renderingStyle: string;
  /** Only pass when this direction is already explicitly approved in project data. */
  approvedStyleDirection?: string;
  /** False for an isolated environment or object reference. */
  subjectHasPeople?: boolean;
  aspectRatio?: string | null;
  objective: string;
  sections: ExternalPromptSection[];
  exclusions?: string[];
  negativeInstructions?: string;
  manualNegativeOverride?: boolean;
  /** Exact saved/manual text; when set, templates and exclusions are bypassed. */
  manualText?: string;
  warnings?: ExternalPromptWarning[];
  attachments?: ExternalPromptAttachment[];
  manualOverride?: boolean;
};
