"use client";

import { useState } from "react";
import { inspectLocalCapabilities, type LocalCapability } from "@/lib/production-studio/local-engine";

/** Explicitly opt-in diagnostics: no model downloads, no uploads, no paid calls. */
export function ProductionLocalDiagnostics() {
  const [result, setResult] = useState<LocalCapability | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  async function runCheck() {
    setRunning(true);
    setError("");
    try { setResult(await inspectLocalCapabilities()); }
    catch { setError("Unable to inspect browser capabilities. Try a current browser over HTTPS."); }
    finally { setRunning(false); }
  }
  return (
    <section className="mt-5 grid gap-3 rounded-lg border border-[var(--line)] p-4" aria-labelledby="production-local-diagnostics-title">
      <div>
        <h3 id="production-local-diagnostics-title" className="text-lg">Local AI Engine · diagnostics</h3>
        <p className="text-sm text-[var(--muted)]">Check whether this browser can access local processing features. No AI video model is installed or running yet.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="button button-gold" disabled={running} onClick={() => void runCheck()}>
          {running ? "Checking browser…" : "Check this device"}
        </button>
        <span className="text-xs text-[var(--muted)]">Free · no media uploaded · no API requests</span>
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {result && <div role="status" aria-live="polite" className="grid gap-2 rounded border border-[var(--line)] p-3 text-sm">
        <strong>Browser readiness: {result.status === "ready" ? "WebGPU detected (model compatibility unverified)" : result.status === "partial" ? "Limited local processing" : "Unsupported configuration"}</strong>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div><dt className="text-[var(--muted)]">Secure context</dt><dd>{result.secureContext ? "Yes" : "No"}</dd></div>
          <div><dt className="text-[var(--muted)]">WebGPU adapter</dt><dd>{result.webgpu ? "Detected" : "Unavailable"}</dd></div>
          <div><dt className="text-[var(--muted)]">WebCodecs</dt><dd>{result.webcodecs ? "Available" : "Unavailable"}</dd></div>
          <div><dt className="text-[var(--muted)]">WebAssembly</dt><dd>{result.wasm ? "Available" : "Unavailable"}</dd></div>
          <div><dt className="text-[var(--muted)]">Logical CPU threads</dt><dd>{result.hardwareConcurrency ?? "Not reported"}</dd></div>
          <div><dt className="text-[var(--muted)]">Reported device memory</dt><dd>{result.deviceMemoryGB === null ? "Not reported" : `${result.deviceMemoryGB} GB (approximate)`}</dd></div>
        </dl>
        {result.notes.map((note) => <p key={note} className="text-xs text-[var(--muted)]">{note}</p>)}
        <p className="text-xs text-[var(--muted)]">Detection does not mean video generation will work or match Seedance quality. Actual model, memory, speed, and audio tests are still required.</p>
      </div>}
    </section>
  );
}
