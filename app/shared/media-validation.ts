// Shared rules for uploaded production media (Hybrid Media Production V1, Phase 1B).
// Pure functions only: no file or database access, so the server and later client dialogs use the same limits.

// Existing retiming and coverage-validation limits, shared with the upload editor.
export const mediaTiming={minSpeed:0.5,maxSpeed:2,toleranceSeconds:1/24} as const;

export type MediaKind = 'image' | 'video';

export const mediaLimits = {
  minBytes: 16,
  imageBytes: 32 * 1024 * 1024,
  videoBytes: 128 * 1024 * 1024,
  imagePixels: 40_000_000,
  maxSide: 8192,
  maxAspect: 4,
  minVideoSeconds: 0.2,
  maxVideoSeconds: 600,
  minFps: 1,
  maxFps: 120,
} as const;

// Declared MIME type -> kind, the only media types this infrastructure accepts.
export const mediaKinds: Readonly<Record<string, MediaKind>> = {
  'image/png': 'image',
  'image/jpeg': 'image',
  'image/webp': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
};

// Codecs the playback and export path can read for each video container. Anything else is refused with a clear message.
export const videoCodecs: Readonly<Record<string, readonly string[]>> = {
  'video/mp4': ['h264'],
  'video/webm': ['vp8', 'vp9'],
};

export const imageCodecs: Readonly<Record<string, readonly string[]>> = {
  'image/png': ['png'],
  'image/jpeg': ['mjpeg', 'jpeg'],
  'image/webp': ['webp'],
};

export function maxBytesFor(kind: MediaKind): number {
  return kind === 'image' ? mediaLimits.imageBytes : mediaLimits.videoBytes;
}

/** Facts read from the file itself by ffprobe. Missing values are null, never guessed. */
export interface ProbedMedia {
  mime: string;
  bytes: number;
  codec: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  fps: number | null;
  variableFrameRate: boolean;
  hasAudio: boolean;
  rotation: number;
}

export interface MediaProblem {
  status: number;
  message: string;
}

/** Returns the first blocking problem, or null. Warnings are returned separately and never block. */
export function mediaProblem(info: ProbedMedia): MediaProblem | null {
  const kind = mediaKinds[info.mime];
  if (!kind) return { status: 415, message: 'Use a PNG, JPEG, WebP, MP4 or WebM file.' };
  if (!Number.isSafeInteger(info.bytes) || info.bytes < mediaLimits.minBytes || info.bytes > maxBytesFor(kind))
    return { status: 413, message: kind === 'image' ? 'Choose an image from 16 bytes to 32 MB.' : 'Choose a video from 16 bytes to 128 MB.' };
  if (!info.width || !info.height || !Number.isInteger(info.width) || !Number.isInteger(info.height) || info.width < 1 || info.height < 1)
    return { status: 422, message: 'The file has no readable picture size.' };
  const codecs = (kind === 'image' ? imageCodecs[info.mime] : videoCodecs[info.mime]) ?? [];
  if (!info.codec || !codecs.includes(info.codec))
    return { status: 415, message: kind === 'image' ? 'This image format cannot be read.' : `This ${info.mime === 'video/webm' ? 'WebM' : 'MP4'} uses an unsupported codec. Export it as ${info.mime === 'video/webm' ? 'VP8 or VP9' : 'H.264'} and upload again.` };
  if (Math.max(info.width, info.height) > mediaLimits.maxSide) return { status: 422, message: `Keep the longest side at or below ${mediaLimits.maxSide} pixels.` };
  if (info.width / info.height > mediaLimits.maxAspect || info.height / info.width > mediaLimits.maxAspect)
    return { status: 422, message: `The aspect ratio is more extreme than ${mediaLimits.maxAspect}:1. Crop the picture first.` };
  if (kind === 'image' && info.width * info.height > mediaLimits.imagePixels)
    return { status: 422, message: 'This picture has too many pixels to prepare on this computer.' };
  if (kind === 'video') {
    if (info.duration === null || !Number.isFinite(info.duration) || info.duration < mediaLimits.minVideoSeconds)
      return { status: 422, message: `The clip must be at least ${mediaLimits.minVideoSeconds} seconds long.` };
    if (info.duration > mediaLimits.maxVideoSeconds) return { status: 422, message: `The clip must be ${mediaLimits.maxVideoSeconds / 60} minutes or shorter.` };
    if (info.fps === null || info.fps < mediaLimits.minFps || info.fps > mediaLimits.maxFps)
      return { status: 422, message: `The frame rate must be from ${mediaLimits.minFps} to ${mediaLimits.maxFps} frames per second.` };
  }
  return null;
}

/** Non-blocking notes the user should see before using the file. Nothing here changes the media. */
export function mediaWarnings(info: ProbedMedia): string[] {
  const out: string[] = [];
  if (info.mime.startsWith('video/')) {
    if (info.variableFrameRate) out.push('The frame timing varies. Playback uses each frame’s own timestamp, so check the boundaries before approval.');
    if (info.hasAudio) out.push('The clip has its own audio. It stays muted until you choose to keep it.');
  }
  if (info.rotation % 360 !== 0) out.push(`The clip has a ${info.rotation % 360} degree rotation flag. WanderHub keeps the stored orientation and does not rotate it.`);
  return out;
}

/** Target keys name what a candidate is for. Resolution of the target happens in the production phases that use it. */
export const mediaTargetKinds = ['reference', 'opening', 'keyframe', 'shot'] as const;
export type MediaTargetKind = (typeof mediaTargetKinds)[number];
const targetPattern = /^(reference|opening|keyframe|shot):([A-Za-z0-9_.:-]{1,160})$/;

export function parseMediaTarget(value: unknown): { kind: MediaTargetKind; key: string } | null {
  if (typeof value !== 'string') return null;
  const match = targetPattern.exec(value);
  return match ? { kind: match[1] as MediaTargetKind, key: match[2] ?? '' } : null;
}

/** Parses an ffprobe rational such as "30000/1001". Returns null when it is absent or zero. */
export function parseRate(text: unknown): number | null {
  if (typeof text !== 'string') return null;
  const [top, bottom = '1'] = text.split('/');
  const value = Number(top) / Number(bottom);
  return Number.isFinite(value) && value > 0 ? value : null;
}
