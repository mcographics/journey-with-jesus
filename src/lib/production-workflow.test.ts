import { describe, expect, it } from "vitest";
import {
  buildTimelineFromApprovedShots,
  canCancelProductionJob,
  createStoryboardShots,
  evaluateProductionCostGuard,
  getProductionAdapter,
  isProductionJobTransitionAllowed,
  parseProductionDocument,
  PRODUCTION_ADAPTERS,
  runProductionAdapter,
  validateProductionAsset,
} from "@/lib/production-workflow";

describe("production workflow safeguards", () => {
  it("plans one editable shot for each non-empty script paragraph", () => {
    expect(createStoryboardShots("First scene.\n\n\nSecond scene.", () => "shot-id")).toEqual([
      { id: "shot-id", description: "First scene.", seconds: 5, approved: false, referenceId: null },
      { id: "shot-id", description: "Second scene.", seconds: 5, approved: false, referenceId: null },
    ]);
  });

  it("assembles an ordered preview only from approved shots", () => {
    const timeline = buildTimelineFromApprovedShots([
      { id: "one", description: "Opening", seconds: 4, approved: true, referenceId: "ref-1" },
      { id: "two", description: "Unapproved", seconds: 8, approved: false, referenceId: null },
      { id: "three", description: "End", seconds: 3, approved: true, referenceId: null },
    ]);
    expect(timeline).toEqual([
      { id: "clip-one", shotId: "one", startSeconds: 0, durationSeconds: 4, referenceId: "ref-1" },
      { id: "clip-three", shotId: "three", startSeconds: 4, durationSeconds: 3, referenceId: null },
    ]);
  });

  it("allows zero-cost local work under a zero budget and blocks paid or unknown work", () => {
    expect(evaluateProductionCostGuard({ adapterId: "browser-local", estimatedCostUsd: 0, budgetLimitUsd: 0 })).toEqual({ allowed: true });
    expect(evaluateProductionCostGuard({ adapterId: "browser-local", estimatedCostUsd: 0.01, budgetLimitUsd: 5 }).allowed).toBe(false);
    expect(evaluateProductionCostGuard({ adapterId: "api", estimatedCostUsd: 0, budgetLimitUsd: 100 }).allowed).toBe(false);
    expect(evaluateProductionCostGuard({ adapterId: "remote-gpu", estimatedCostUsd: null, budgetLimitUsd: 100 }).allowed).toBe(false);
    expect(PRODUCTION_ADAPTERS.filter((adapter) => adapter.enabled).map((adapter) => adapter.id)).toEqual(["browser-local"]);
    expect(getProductionAdapter("local-mac")).toBeNull();
    expect(getProductionAdapter("remote-gpu")).toBeNull();
    expect(getProductionAdapter("api")).toBeNull();
  });

  it("validates uploaded reference types and the 50 MB limit", () => {
    expect(validateProductionAsset({ type: "image/webp", size: 1 })).toBeNull();
    expect(validateProductionAsset({ type: "video/mp4", size: 50 * 1024 * 1024 })).toBeNull();
    expect(validateProductionAsset({ type: "model/gltf-binary", size: 10 })).toContain("Choose a JPEG");
    expect(validateProductionAsset({ type: "image/png", size: 0 })).toContain("non-empty");
    expect(validateProductionAsset({ type: "application/pdf", size: 50 * 1024 * 1024 + 1 })).toContain("50 MB");
  });

  it("runs only the explicitly enabled local adapter and honors cancellation", async () => {
    const controller = new AbortController();
    const result = await runProductionAdapter("browser-local", {
      approvedShots: [{ id: "one", description: "A scene", seconds: 4, approved: true, referenceId: null }],
    }, controller.signal);
    expect(result.durationSeconds).toBe(4);
    expect(result.timeline).toHaveLength(1);
    controller.abort();
    await expect(runProductionAdapter("browser-local", { approvedShots: [] }, controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(() => runProductionAdapter("api", { approvedShots: [] }, new AbortController().signal)).toThrow("disabled");
  });

  it("enforces job approval, execution, cancellation and terminal states", () => {
    expect(isProductionJobTransitionAllowed("awaiting_approval", "queued")).toBe(true);
    expect(isProductionJobTransitionAllowed("awaiting_approval", "running")).toBe(false);
    expect(isProductionJobTransitionAllowed("running", "cancelled")).toBe(true);
    expect(isProductionJobTransitionAllowed("completed", "cancelled")).toBe(false);
    expect(canCancelProductionJob("awaiting_approval")).toBe(true);
    expect(canCancelProductionJob("completed")).toBe(false);
  });

  it("drops invalid timeline links while parsing persisted documents", () => {
    const parsed = parseProductionDocument({
      version: 1,
      shots: [{ id: "shot-1", description: "A scene", seconds: 5, approved: true, referenceId: null }],
      references: [],
      timeline: [{ id: "clip-1", shotId: "missing", startSeconds: 0, durationSeconds: 5, referenceId: null }],
    });
    expect(parsed.shots).toHaveLength(1);
    expect(parsed.timeline).toEqual([]);
  });
});
