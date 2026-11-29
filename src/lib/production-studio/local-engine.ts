export type LocalCapability = {
  secureContext: boolean;
  webgpu: boolean;
  webcodecs: boolean;
  wasm: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGB: number | null;
  status: "unsupported" | "partial" | "ready";
  notes: string[];
};

export async function inspectLocalCapabilities(): Promise<LocalCapability> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { secureContext: false, webgpu: false, webcodecs: false, wasm: false, hardwareConcurrency: null, deviceMemoryGB: null, status: "unsupported", notes: ["Browser environment required."] };
  }
  const secureContext = window.isSecureContext;
  const wasm = typeof WebAssembly !== "undefined";
  const webcodecs = typeof VideoEncoder !== "undefined" && typeof VideoDecoder !== "undefined";
  let webgpu = false;
  const notes: string[] = [];
  if ("gpu" in navigator && secureContext) {
    try {
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } }).gpu;
      webgpu = Boolean(await gpu?.requestAdapter());
    } catch {
      notes.push("GPU adapter initialization failed.");
    }
  }
  if (!secureContext) notes.push("HTTPS or localhost is required for WebGPU.");
  if (!webgpu) notes.push("No usable WebGPU adapter detected.");
  if (!webcodecs) notes.push("WebCodecs unavailable; video export may require a fallback.");
  const deviceMemoryGB = "deviceMemory" in navigator ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 0) || null : null;
  const hardwareConcurrency = navigator.hardwareConcurrency || null;
  return {
    secureContext, webgpu, webcodecs, wasm, hardwareConcurrency, deviceMemoryGB,
    status: !secureContext || !wasm ? "unsupported" : webgpu ? "ready" : "partial",
    notes
  };
}

// Deliberately no model download or paid provider call here.
// A model must pass browser-runtime, licensing, memory and quality tests before activation.
export const LOCAL_GENERATION_ENABLED = false;
