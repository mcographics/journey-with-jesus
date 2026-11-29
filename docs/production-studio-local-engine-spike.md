# Production Studio — Local AI Engine Spike

## Goal
Make local processing the default for Eric's M4 MacBook (16 GB unified memory) while keeping the entire workflow in the Upper Room browser. Paid cloud generation is opt-in with a USD price estimate before submission. Target: $3 USD per equivalent 30 seconds, not a guarantee.

## Included in this branch
- Side-effect-free browser capability detector: secure context, WebGPU adapter, WebCodecs, WebAssembly, CPU threads and optional reported device memory.
- Explicit local-generation feature flag **disabled** until a verified browser-compatible model and inference runtime are integrated.
- No automatic model downloads, API calls, cloud spending or site deployment.

## Acceptance gates
1. Test Safari and Chrome on Eric's M4. Record WebGPU adapter availability, browser version, peak memory and failures.
2. Choose a legally usable small video model with an actual browser-compatible inference runtime. Do not equate open weights with WebGPU compatibility.
3. Run a 2–4-second low-resolution test clip; measure model download, cold start, runtime, memory and visual results. Abort safely on memory pressure.
4. Test audio separately. Do not advertise synchronized speech/audio unless independently verified.
5. Add progress, cancel, downloadable result, opt-in persistence and project media-library integration.
6. Compare a 30-second equivalent with Eric's $12 USD CapCut baseline, including failed generations and retries.
7. Only then add a cloud provider adapter with server-side credentials, explicit approval and cost ceiling.

## Privacy and security
Never put cloud API secrets in client code. Do not upload prompts or media to providers when local mode is selected. Cache model files only with clear user consent and a way to clear them. Avoid claiming GPU access implies a model will fit in 16 GB memory.

## Next integration step
Wire inspectLocalCapabilities() to a private Upper Room diagnostics panel, and add automated tests with mocked browser capabilities. Keep the production Generate button disabled until the inference adapter passes acceptance tests.
