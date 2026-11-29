import { describe, expect, it } from "vitest";
import { inspectLocalCapabilities, LOCAL_GENERATION_ENABLED } from "./local-engine";

describe("local engine safety", () => {
  it("keeps actual video generation disabled until a compatible runtime is tested", () => {
    expect(LOCAL_GENERATION_ENABLED).toBe(false);
  });

  it("returns unsupported safely in a non-browser environment", async () => {
    // Vitest's default environment is Node; no browser globals are required.
    const result = await inspectLocalCapabilities();
    expect(result.status).toBe("unsupported");
    expect(result.webgpu).toBe(false);
    expect(result.notes).toContain("Browser environment required.");
  });
});
