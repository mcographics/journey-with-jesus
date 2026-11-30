import { describe, expect, it, vi } from "vitest";
import { inspectLocalCapabilities, LOCAL_GENERATION_ENABLED } from "./local-engine";

describe("local engine safety", () => {
  it("keeps actual video generation disabled until a compatible runtime is tested", () => {
    expect(LOCAL_GENERATION_ENABLED).toBe(false);
  });

  it("returns unsupported safely without browser globals", async () => {
    // Vitest runs this suite in jsdom, so remove the browser globals to exercise the server-side path.
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("navigator", undefined);

    try {
      const result = await inspectLocalCapabilities();
      expect(result.status).toBe("unsupported");
      expect(result.webgpu).toBe(false);
      expect(result.notes).toContain("Browser environment required.");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
