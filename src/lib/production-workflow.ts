import type { ProductionAdapterId, ProductionJobStatus } from "@/lib/database.types";

export type ProductionShot = {
  id: string;
  description: string;
  seconds: number;
  approved: boolean;
  referenceId: string | null;
};

export type ProductionReference = {
  id: string;
  category: "character" | "location" | "prop" | "media";
  name: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
};

export type TimelineClip = {
  id: string;
  shotId: string;
  startSeconds: number;
  durationSeconds: number;
  referenceId: string | null;
};

export type ProductionProjectDocument = {
  version: 1;
  aspectRatio: "16:9" | "9:16" | "1:1";
  frameRate: 24 | 25 | 30;
  budgetLimitUsd: number;
  shots: ProductionShot[];
  references: ProductionReference[];
  timeline: TimelineClip[];
};

export type ProductionAdapterRequest = { approvedShots: ProductionShot[] };
export type ProductionAdapterResult = { timeline: TimelineClip[]; durationSeconds: number };

/** Shared execution seam for browser, local Mac, remote GPU, and API workers. */
export interface ProductionAdapter {
  id: ProductionAdapterId;
  enabled: boolean;
  estimateCostUsd(request: ProductionAdapterRequest): number | null;
  run(request: ProductionAdapterRequest, signal: AbortSignal): Promise<ProductionAdapterResult>;
}

export const DEFAULT_PROJECT_DOCUMENT: ProductionProjectDocument = {
  version: 1,
  aspectRatio: "16:9",
  frameRate: 24,
  budgetLimitUsd: 0,
  shots: [],
  references: [],
  timeline: [],
};

export const MAX_PRODUCTION_ASSET_BYTES = 50 * 1024 * 1024;
export const MAX_PRODUCTION_SCRIPT_CHARACTERS = 100_000;
export const MAX_PRODUCTION_SHOTS = 200;
export const MIN_TIMELINE_CLIP_SECONDS = 0.25;
export const MAX_TIMELINE_CLIPS = MAX_PRODUCTION_SHOTS;
export const PRODUCTION_ASSET_MIME_TYPES = [
  "image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm",
  "audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg", "application/pdf",
];

export const PRODUCTION_ADAPTERS: Array<{
  id: ProductionAdapterId;
  label: string;
  enabled: boolean;
  description: string;
}> = [
  { id: "browser-local", label: "Browser local", enabled: true, description: "Deterministic planning and timeline assembly. No external request." },
  { id: "local-mac", label: "Local Mac", enabled: false, description: "Adapter interface reserved; no local worker is configured." },
  { id: "remote-gpu", label: "Remote GPU", enabled: false, description: "Adapter interface reserved; no remote worker is configured." },
  { id: "api", label: "Generation API", enabled: false, description: "Adapter interface reserved; paid generation is disabled." },
];

export function validateProductionAsset(file: { type: string; size: number }): string | null {
  if (!PRODUCTION_ASSET_MIME_TYPES.includes(file.type)) {
    return "Choose a JPEG, PNG, WebP, AVIF, MP4, WebM, MP3, M4A, WAV, OGG, or PDF reference.";
  }
  if (!Number.isSafeInteger(file.size) || file.size <= 0 || file.size > MAX_PRODUCTION_ASSET_BYTES) {
    return "Choose a non-empty reference file up to 50 MB.";
  }
  return null;
}

export function parseProductionDocument(value: unknown): ProductionProjectDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_PROJECT_DOCUMENT;
  const candidate = value as Partial<ProductionProjectDocument>;
  if (candidate.version !== 1 || !Array.isArray(candidate.shots) || !Array.isArray(candidate.references) || !Array.isArray(candidate.timeline)) {
    return DEFAULT_PROJECT_DOCUMENT;
  }
  const shots = candidate.shots.filter((shot): shot is ProductionShot => Boolean(
    shot && typeof shot.id === "string" && typeof shot.description === "string" &&
    Number.isFinite(shot.seconds) && shot.seconds >= 1 && shot.seconds <= 600 &&
    typeof shot.approved === "boolean" && (shot.referenceId === null || typeof shot.referenceId === "string"),
  )).slice(0, MAX_PRODUCTION_SHOTS);
  const references = candidate.references.filter((reference): reference is ProductionReference => Boolean(
    reference && typeof reference.id === "string" && typeof reference.storagePath === "string" &&
    typeof reference.name === "string" && typeof reference.mimeType === "string" &&
    Number.isSafeInteger(reference.sizeBytes) && reference.sizeBytes > 0 &&
    ["character", "location", "prop", "media"].includes(reference.category),
  )).slice(0, 250);
  const shotIds = new Set(shots.map((shot) => shot.id));
  const referenceIds = new Set(references.map((reference) => reference.id));
  const timeline = candidate.timeline.filter((clip): clip is TimelineClip => Boolean(
    clip && typeof clip.id === "string" && typeof clip.shotId === "string" && shotIds.has(clip.shotId) &&
    Number.isFinite(clip.startSeconds) && clip.startSeconds >= 0 &&
    Number.isFinite(clip.durationSeconds) && clip.durationSeconds >= MIN_TIMELINE_CLIP_SECONDS && clip.durationSeconds <= 600 &&
    (clip.referenceId === null || (typeof clip.referenceId === "string" && referenceIds.has(clip.referenceId))),
  ));
  const aspectRatio = candidate.aspectRatio === "9:16" || candidate.aspectRatio === "1:1" ? candidate.aspectRatio : "16:9";
  const frameRate = candidate.frameRate === 25 || candidate.frameRate === 30 ? candidate.frameRate : 24;
  const budgetLimitUsd = Number.isFinite(candidate.budgetLimitUsd) ? Math.max(0, Math.min(500, candidate.budgetLimitUsd!)) : 0;
  return { version: 1, aspectRatio, frameRate, budgetLimitUsd, shots, references, timeline };
}

export function createStoryboardShots(script: string, makeId: () => string): ProductionShot[] {
  return script
    .split(/\n\s*\n/)
    .map((description) => description.trim())
    .filter(Boolean)
    .slice(0, MAX_PRODUCTION_SHOTS)
    .map((description) => ({ id: makeId(), description, seconds: 5, approved: false, referenceId: null }));
}

export function buildTimelineFromApprovedShots(shots: ProductionShot[]): TimelineClip[] {
  let startSeconds = 0;
  return shots.filter((shot) => shot.approved && shot.description.trim()).map((shot) => {
    const clip: TimelineClip = {
      id: `clip-${shot.id}`,
      shotId: shot.id,
      startSeconds,
      durationSeconds: shot.seconds,
      referenceId: shot.referenceId,
    };
    startSeconds += shot.seconds;
    return clip;
  });
}

const browserLocalAdapter: ProductionAdapter = {
  id: "browser-local",
  enabled: true,
  estimateCostUsd: () => 0,
  async run(request, signal) {
    if (signal.aborted) throw new DOMException("Workflow cancelled.", "AbortError");
    const timeline = buildTimelineFromApprovedShots(request.approvedShots);
    if (signal.aborted) throw new DOMException("Workflow cancelled.", "AbortError");
    const durationSeconds = timeline.reduce((end, clip) => Math.max(end, clip.startSeconds + clip.durationSeconds), 0);
    return { timeline, durationSeconds };
  },
};

const adapterImplementations: Partial<Record<ProductionAdapterId, ProductionAdapter>> = {
  "browser-local": browserLocalAdapter,
};

export function getProductionAdapter(id: ProductionAdapterId): ProductionAdapter | null {
  const adapter = adapterImplementations[id];
  return adapter?.enabled ? adapter : null;
}

export function runProductionAdapter(
  id: ProductionAdapterId,
  request: ProductionAdapterRequest,
  signal: AbortSignal,
): Promise<ProductionAdapterResult> {
  const adapter = getProductionAdapter(id);
  if (!adapter) throw new Error("This production adapter is disabled or not configured.");
  return adapter.run(request, signal);
}

export function evaluateProductionCostGuard(input: {
  adapterId: ProductionAdapterId;
  estimatedCostUsd: number | null;
  budgetLimitUsd: number;
}): { allowed: boolean; reason?: string } {
  const adapter = PRODUCTION_ADAPTERS.find((candidate) => candidate.id === input.adapterId);
  if (!adapter?.enabled) return { allowed: false, reason: "This adapter is disabled." };
  if (input.estimatedCostUsd === null || !Number.isFinite(input.estimatedCostUsd) || input.estimatedCostUsd < 0) {
    return { allowed: false, reason: "A verified cost estimate is required before a job can run." };
  }
  if (input.adapterId === "browser-local" && input.estimatedCostUsd !== 0) {
    return { allowed: false, reason: "The browser-local adapter must remain zero-cost." };
  }
  if (!Number.isFinite(input.budgetLimitUsd) || input.budgetLimitUsd < 0 || input.estimatedCostUsd > input.budgetLimitUsd) {
    return { allowed: false, reason: "The job exceeds this project's approved budget." };
  }
  return { allowed: true };
}

export function canCancelProductionJob(status: ProductionJobStatus): boolean {
  return status === "awaiting_approval" || status === "queued" || status === "running";
}

export function isProductionJobTransitionAllowed(from: ProductionJobStatus, to: ProductionJobStatus): boolean {
  const transitions: Record<ProductionJobStatus, ProductionJobStatus[]> = {
    awaiting_approval: ["queued", "cancelled", "blocked_by_budget"],
    queued: ["running", "cancelled", "blocked_by_budget"],
    running: ["completed", "cancelled", "failed"],
    completed: [],
    cancelled: [],
    failed: [],
    blocked_by_budget: [],
  };
  return transitions[from].includes(to);
}

/** Preserve existing oversized timelines; prevent new splits beyond the editing limit. */
export function splitTimelineClip(timeline: TimelineClip[], id: string, at: number, newId: string): TimelineClip[] | null {
  const clip = timeline.find(item => item.id === id);
  if (!clip || timeline.length >= MAX_TIMELINE_CLIPS || !Number.isFinite(at)) return null;
  const left = at - clip.startSeconds;
  const right = clip.durationSeconds - left;
  if (left < MIN_TIMELINE_CLIP_SECONDS || right < MIN_TIMELINE_CLIP_SECONDS) return null;
  return timeline.flatMap(item => item.id === id
    ? [{ ...item, durationSeconds: left }, { ...item, id: newId, startSeconds: at, durationSeconds: right }]
    : [item]);
}
