"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Check, Clapperboard, Download, Film, ImagePlus, LoaderCircle, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import Image from "next/image";
import { ProductionLocalDiagnostics } from "@/components/ProductionLocalDiagnostics";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json, ProductionJobStatus } from "@/lib/database.types";
import { formatStudioError } from "@/lib/supabase/studio-upload";
import { uploadResumableStorageObject } from "@/lib/supabase/resumable-upload";
import {
  canCancelProductionJob,
  createStoryboardShots,
  DEFAULT_PROJECT_DOCUMENT,
  evaluateProductionCostGuard,
  isProductionJobTransitionAllowed,
  MAX_PRODUCTION_SCRIPT_CHARACTERS,
  MAX_PRODUCTION_SHOTS,
  parseProductionDocument,
  PRODUCTION_ADAPTERS,
  PRODUCTION_ASSET_MIME_TYPES,
  runProductionAdapter,
  validateProductionAsset,
  type ProductionProjectDocument,
  type ProductionReference,
  type ProductionShot,
  type TimelineClip,
} from "@/lib/production-workflow";

const ASSET_BUCKET = "production-studio-private";
const SIGNED_URL_SECONDS = 3600;
const RESUMABLE_UPLOAD_THRESHOLD_BYTES = 6 * 1024 * 1024;
const ASSET_MIME_TYPES = PRODUCTION_ASSET_MIME_TYPES;
const ASSET_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
  "video/mp4": "mp4", "video/webm": "webm", "audio/mpeg": "mp3", "audio/mp4": "m4a",
  "audio/wav": "wav", "audio/ogg": "ogg", "application/pdf": "pdf",
};

type ProjectRow = Database["public"]["Tables"]["production_projects"]["Row"];
type JobRow = Database["public"]["Tables"]["production_jobs"]["Row"];
type Draft = { id: string; title: string; script: string; document: ProductionProjectDocument; revision: number };
type SaveState = "saved" | "unsaved" | "saving" | "error";
type StudioProductionProps = { client: SupabaseClient<Database> | null; ownerId: string | null };

function createId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `ps-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function makeDraft(row: ProjectRow): Draft {
  return {
    id: row.id,
    title: row.title,
    script: row.script,
    document: parseProductionDocument(row.document),
    revision: 0,
  };
}

function safeJobShots(payload: Json): ProductionShot[] | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const value = payload as { approvedShots?: unknown };
  if (!Array.isArray(value.approvedShots) || value.approvedShots.length === 0 || value.approvedShots.length > MAX_PRODUCTION_SHOTS) return null;
  const shots = value.approvedShots.filter((shot): shot is ProductionShot => Boolean(
    shot && typeof shot === "object" && typeof (shot as ProductionShot).id === "string" &&
    typeof (shot as ProductionShot).description === "string" && Number.isFinite((shot as ProductionShot).seconds) &&
    (shot as ProductionShot).approved === true &&
    ((shot as ProductionShot).referenceId === null || typeof (shot as ProductionShot).referenceId === "string"),
  ));
  return shots.length === value.approvedShots.length ? shots : null;
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function imageOrVideo(reference: ProductionReference | undefined): boolean {
  return Boolean(reference && (reference.mimeType.startsWith("image/") || reference.mimeType.startsWith("video/")));
}

export function StudioProduction({ client, ownerId }: StudioProductionProps) {
  const [projects, setProjects] = useState<Array<Pick<ProjectRow, "id" | "title" | "updated_at">>>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [projectDirty, setProjectDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(Boolean(client && ownerId));
  const [busy, setBusy] = useState(false);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [referenceUploadProgress, setReferenceUploadProgress] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [referenceCategory, setReferenceCategory] = useState<ProductionReference["category"]>("media");
  const [playheadSeconds, setPlayheadSeconds] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const draftRef = useRef<Draft | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const saveQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const jobAbortControllersRef = useRef(new Map<string, AbortController>());

  const approvedShotCount = draft?.document.shots.filter((shot) => shot.approved && shot.description.trim()).length ?? 0;
  const timelineDuration = draft?.document.timeline.reduce((end, clip) => Math.max(end, clip.startSeconds + clip.durationSeconds), 0) ?? 0;
  const sortedClips = useMemo(
    () => [...(draft?.document.timeline ?? [])].sort((a, b) => a.startSeconds - b.startSeconds),
    [draft?.document.timeline],
  );
  const activeClip = sortedClips.find((clip) => playheadSeconds >= clip.startSeconds && playheadSeconds < clip.startSeconds + clip.durationSeconds)
    ?? (playheadSeconds >= timelineDuration && timelineDuration > 0 ? sortedClips.at(-1) : undefined);
  const activeShot = activeClip ? draft?.document.shots.find((shot) => shot.id === activeClip.shotId) : undefined;
  const activeReference = activeClip?.referenceId ? draft?.document.references.find((reference) => reference.id === activeClip.referenceId) : undefined;

  const updateDraft = useCallback((change: (current: Draft) => Draft) => {
    const current = draftRef.current;
    if (!current) return;
    const next = { ...change(current), revision: current.revision + 1 };
    draftRef.current = next;
    setDraft(next);
    setProjectDirty(true);
    setSaveState("unsaved");
  }, []);

  const persistDraft = useCallback((snapshot: Draft): Promise<boolean> => {
    if (!client) return Promise.resolve(false);
    const operation = saveQueueRef.current.catch(() => false).then(async () => {
      setSaveState("saving");
      const title = snapshot.title.trim().slice(0, 160) || "Untitled production";
      const { data, error } = await client
        .from("production_projects")
        .update({
          title,
          script: snapshot.script.slice(0, MAX_PRODUCTION_SCRIPT_CHARACTERS),
          document: snapshot.document as unknown as Json,
          updated_at: new Date().toISOString(),
        })
        .eq("id", snapshot.id)
        .select("id,title,updated_at")
        .maybeSingle();
      if (error || !data) {
        if (draftRef.current?.id === snapshot.id && draftRef.current.revision === snapshot.revision) {
          setSaveState("error");
          setNotice(formatStudioError(error, "Project could not be saved. Check that the private Production Studio migration has been applied."));
        }
        return false;
      }
      setProjects((current) => [data, ...current.filter((item) => item.id !== data.id)]);
      if (draftRef.current?.id === snapshot.id && draftRef.current.revision === snapshot.revision) {
        if (draftRef.current.title !== title) {
          const normalized = { ...draftRef.current, title };
          draftRef.current = normalized;
          setDraft(normalized);
        }
        setProjectDirty(false);
        setSaveState("saved");
      }
      return true;
    });
    saveQueueRef.current = operation;
    return operation;
  }, [client]);

  const flushSave = useCallback(async (): Promise<boolean> => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const current = draftRef.current;
    if (!current || !projectDirty) return true;
    return persistDraft(current);
  }, [persistDraft, projectDirty]);

  const loadProject = useCallback(async (id: string, isActive: () => boolean = () => true) => {
    if (!client || !ownerId) return false;
    const { data, error } = await client.from("production_projects").select("*").eq("id", id).maybeSingle();
    if (!isActive()) return false;
    if (error || !data) {
      setNotice(formatStudioError(error, "That private project could not be loaded."));
      return false;
    }
    const loaded = makeDraft(data);
    draftRef.current = loaded;
    setDraft(loaded);
    setProjectDirty(false);
    setSaveState("saved");
    setSelectedProjectId(id);
    setSignedUrls({});
    setPlayheadSeconds(0);
    const { data: jobRows, error: jobsError } = await client
      .from("production_jobs")
      .select("*")
      .eq("project_id", id)
      .order("created_at", { ascending: false })
      .limit(30);
    if (!isActive()) return false;
    if (jobsError) {
      setJobs([]);
      setNotice(formatStudioError(jobsError, "The project loaded, but its workflow history could not be read."));
    } else {
      setJobs(jobRows ?? []);
      setNotice("");
    }
    return true;
  }, [client, ownerId]);

  useEffect(() => {
    if (!draft || !projectDirty) return;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void persistDraft(draft);
    }, 800);
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    };
  }, [draft, persistDraft, projectDirty]);

  useEffect(() => {
    if (!client || !ownerId) {
      return;
    }
    let active = true;
    const stillActive = () => active;
    void (async () => {
      const { data, error } = await client
        .from("production_projects")
        .select("id,title,updated_at")
        .order("updated_at", { ascending: false })
        .limit(100);
      if (!active) return;
      if (error) {
        setProjects([]);
        setNotice(formatStudioError(error, "Private projects are unavailable. Apply the Production Studio migration before using cloud saves."));
      } else {
        const rows = data ?? [];
        setProjects(rows);
        if (rows.length) await loadProject(rows[0].id, stillActive);
        else {
          setDraft(null);
          draftRef.current = null;
          setSelectedProjectId("");
          setJobs([]);
        }
      }
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, [client, loadProject, ownerId]);

  useEffect(() => {
    const references = draft?.document.references ?? [];
    if (!client || !references.length) return;
    let active = true;
    void Promise.all(references.map(async (reference) => {
      const { data, error } = await client.storage.from(ASSET_BUCKET).createSignedUrl(reference.storagePath, SIGNED_URL_SECONDS);
      return !error && data?.signedUrl ? [reference.id, data.signedUrl] as const : null;
    })).then((entries) => {
      if (active) setSignedUrls(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry))));
    });
    return () => { active = false; };
  }, [client, draft?.id, draft?.document.references]);

  useEffect(() => {
    if (!previewPlaying || timelineDuration <= 0) return;
    const timer = window.setInterval(() => {
      setPlayheadSeconds((current) => {
        const next = current + 0.25;
        if (next >= timelineDuration) {
          window.setTimeout(() => setPreviewPlaying(false), 0);
          return timelineDuration;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [previewPlaying, timelineDuration]);

  async function createProject() {
    if (!client || !ownerId) return;
    if (!await flushSave()) return;
    setBusy(true);
    const { data, error } = await client.from("production_projects").insert({
      owner_id: ownerId,
      title: "Untitled production",
      script: "",
      document: DEFAULT_PROJECT_DOCUMENT as unknown as Json,
    }).select("*").single();
    setBusy(false);
    if (error || !data) {
      setNotice(formatStudioError(error, "A private project could not be created. Check the database migration and try again."));
      return;
    }
    setProjects((current) => [data, ...current]);
    await loadProject(data.id);
  }

  async function selectProject(id: string) {
    if (id === selectedProjectId) return;
    if (!await flushSave()) return;
    setLoading(true);
    await loadProject(id);
    setLoading(false);
  }

  async function deleteProject() {
    if (!client || !draft || !window.confirm(`Permanently delete “${draft.title || "Untitled production"}” and its private references?`)) return;
    setBusy(true);
    const paths = draft.document.references.map((reference) => reference.storagePath);
    if (paths.length) {
      const { error: storageError } = await client.storage.from(ASSET_BUCKET).remove(paths);
      if (storageError) {
        setBusy(false);
        setNotice(formatStudioError(storageError, "The project files could not be removed, so the project was kept."));
        return;
      }
    }
    const { error } = await client.from("production_projects").delete().eq("id", draft.id);
    setBusy(false);
    if (error) {
      setNotice(formatStudioError(error, "The project could not be deleted."));
      return;
    }
    const remaining = projects.filter((project) => project.id !== draft.id);
    setProjects(remaining);
    draftRef.current = null;
    setDraft(null);
    setJobs([]);
    setSignedUrls({});
    setSelectedProjectId("");
    setNotice("Project and its private media references deleted.");
    if (remaining[0]) await loadProject(remaining[0].id);
  }

  function editShot(id: string, patch: Partial<Omit<ProductionShot, "id">>) {
    updateDraft((current) => ({
      ...current,
      document: {
        ...current.document,
        shots: current.document.shots.map((shot) => shot.id === id ? { ...shot, ...patch } : shot),
      },
    }));
  }

  function planShots() {
    if (!draft) return;
    if (draft.document.shots.length && !window.confirm("Replace the current shot list? Existing shot approvals and timeline clips will be removed.")) return;
    const shots = createStoryboardShots(draft.script, createId);
    if (!shots.length) {
      setNotice("Add at least one paragraph to the script first.");
      return;
    }
    updateDraft((current) => ({ ...current, document: { ...current.document, shots, timeline: [] } }));
    setNotice(`Created ${shots.length} editable shot${shots.length === 1 ? "" : "s"} from the script. Review and approve each shot before building a timeline.`);
  }

  async function uploadReference(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !client || !ownerId || !draft) return;
    const validationError = validateProductionAsset(file);
    if (validationError) {
      setNotice(validationError);
      return;
    }
    if (draft.document.references.length >= 250) {
      setNotice("This project already has the maximum of 250 reference files.");
      return;
    }
    setBusy(true);
    const id = createId();
    const storagePath = `${ownerId}/${draft.id}/${id}.${ASSET_EXTENSIONS[file.type]}`;
    try {
      if (file.size > RESUMABLE_UPLOAD_THRESHOLD_BYTES) {
        setReferenceUploadProgress(0);
        await uploadResumableStorageObject(client, ASSET_BUCKET, file, storagePath, setReferenceUploadProgress);
      } else {
        const { error } = await client.storage.from(ASSET_BUCKET).upload(storagePath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });
        if (error) throw error;
      }
    } catch (error) {
      setNotice(formatStudioError(error, "The reference could not be uploaded to private storage."));
      return;
    } finally {
      setBusy(false);
      setReferenceUploadProgress(null);
    }
    const reference: ProductionReference = {
      id,
      category: referenceCategory,
      name: file.name.slice(0, 200) || "Untitled reference",
      mimeType: file.type,
      sizeBytes: file.size,
      storagePath,
    };
    updateDraft((current) => ({ ...current, document: { ...current.document, references: [...current.document.references, reference] } }));
    setNotice("Private reference uploaded. The project saves its reference list automatically.");
  }

  async function removeReference(reference: ProductionReference) {
    if (!client || !draft) return;
    setBusy(true);
    const { error } = await client.storage.from(ASSET_BUCKET).remove([reference.storagePath]);
    setBusy(false);
    if (error) {
      setNotice(formatStudioError(error, "The private reference could not be deleted."));
      return;
    }
    updateDraft((current) => ({
      ...current,
      document: {
        ...current.document,
        references: current.document.references.filter((item) => item.id !== reference.id),
        shots: current.document.shots.map((shot) => shot.referenceId === reference.id ? { ...shot, referenceId: null, approved: false } : shot),
        timeline: current.document.timeline.map((clip) => clip.referenceId === reference.id ? { ...clip, referenceId: null } : clip),
      },
    }));
    setSignedUrls((current) => { const next = { ...current }; delete next[reference.id]; return next; });
    setNotice("Private reference removed from storage and the project.");
  }

  function exportProject() {
    if (!draft) return;
    const content = JSON.stringify({ version: 1, title: draft.title, script: draft.script, document: draft.document }, null, 2);
    const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(draft.title || "production-project").trim().replace(/[^a-z0-9_-]+/gi, "-").slice(0, 80) || "production-project"}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Project metadata exported as a JSON backup. Uploaded media remains in private storage.");
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !draft) return;
    if (file.size > 5_000_000) {
      setNotice("Project backup is larger than 5 MB.");
      return;
    }
    try {
      const raw: unknown = JSON.parse(await file.text());
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid project backup.");
      const candidate = raw as { title?: unknown; script?: unknown; document?: unknown; shots?: unknown };
      if (typeof candidate.title !== "string" || typeof candidate.script !== "string" || candidate.script.length > MAX_PRODUCTION_SCRIPT_CHARACTERS) {
        throw new Error("Invalid project backup.");
      }
      const importedTitle = candidate.title.slice(0, 160);
      const importedScript = candidate.script;
      if (candidate.document !== undefined) {
        if (!candidate.document || typeof candidate.document !== "object" || Array.isArray(candidate.document) || (candidate.document as { version?: unknown }).version !== 1) {
          throw new Error("Invalid project backup.");
        }
      } else if (!Array.isArray(candidate.shots)) {
        throw new Error("Invalid project backup.");
      }
      let document = parseProductionDocument(candidate.document);
      // Read project JSON exported by the original scaffold as a compatibility path.
      if (!candidate.document && Array.isArray(candidate.shots)) {
        const shots = candidate.shots.slice(0, MAX_PRODUCTION_SHOTS).flatMap((item): ProductionShot[] => {
          if (!item || typeof item !== "object") return [];
          const shot = item as { id?: unknown; description?: unknown; seconds?: unknown; approved?: unknown };
          if (typeof shot.description !== "string" || !Number.isFinite(shot.seconds)) return [];
          return [{ id: String(shot.id ?? createId()), description: shot.description, seconds: Math.max(1, Math.min(600, Number(shot.seconds))), approved: Boolean(shot.approved), referenceId: null }];
        });
        document = { ...DEFAULT_PROJECT_DOCUMENT, shots };
      }
      if (!window.confirm("Replace this project's script and storyboard with the imported backup? Private media files are not included.")) return;
      updateDraft((current) => ({ ...current, title: importedTitle, script: importedScript, document }));
      setNotice("Project backup imported. Save completes automatically; uploaded reference files are not part of the backup.");
    } catch {
      setNotice("Could not import the backup: the project file is invalid.");
    }
  }

  async function createTimelineJob() {
    if (!client || !ownerId || !draft) return;
    if (!await flushSave()) return;
    const approvedShots = draft.document.shots.filter((shot) => shot.approved && shot.description.trim());
    if (!approvedShots.length) {
      setNotice("Approve at least one storyboard shot before requesting a timeline preview.");
      return;
    }
    const cost = evaluateProductionCostGuard({ adapterId: "browser-local", estimatedCostUsd: 0, budgetLimitUsd: draft.document.budgetLimitUsd });
    const status: ProductionJobStatus = cost.allowed ? "awaiting_approval" : "blocked_by_budget";
    setBusy(true);
    const { data, error } = await client.from("production_jobs").insert({
      project_id: draft.id,
      owner_id: ownerId,
      job_type: "assemble-timeline-preview",
      provider: "browser-local",
      status,
      approval_required: true,
      estimated_cost_usd: 0,
      budget_limit_usd: draft.document.budgetLimitUsd,
      payload: { approvedShots } as unknown as Json,
      error_message: cost.allowed ? null : cost.reason ?? "Blocked by project budget.",
    }).select("*").single();
    setBusy(false);
    if (error || !data) {
      setNotice(formatStudioError(error, "A workflow job could not be created."));
      return;
    }
    setJobs((current) => [data, ...current]);
    setNotice(cost.allowed
      ? "Workflow job is waiting for your approval. It will assemble a local preview only; no external service is called."
      : cost.reason ?? "The workflow job was blocked by the budget guard.");
  }

  async function updateJob(job: JobRow, patch: Database["public"]["Tables"]["production_jobs"]["Update"]) {
    if (!client) throw new Error("Studio session is not available.");
    const { data, error } = await client.from("production_jobs").update(patch).eq("id", job.id).select("*").single();
    if (error || !data) throw error ?? new Error("Workflow job could not be updated.");
    setJobs((current) => current.map((item) => item.id === job.id ? data : item));
    return data;
  }

  async function approveAndRunJob(job: JobRow) {
    if (!draft || job.status !== "awaiting_approval" || !job.approval_required || busyJobId) return;
    const approvedShots = safeJobShots(job.payload);
    if (!approvedShots) {
      setNotice("This job has no valid storyboard snapshot. Cancel it and request a new timeline preview.");
      return;
    }
    const currentShots = draft.document.shots;
    const snapshotIsCurrent = approvedShots.every((snapshot) => {
      const current = currentShots.find((shot) => shot.id === snapshot.id);
      return current?.approved && current.description === snapshot.description && current.seconds === snapshot.seconds && current.referenceId === snapshot.referenceId;
    });
    if (!snapshotIsCurrent) {
      setNotice("The approved shot plan has changed since this job was requested. Cancel this job and request a fresh preview.");
      return;
    }
    const cost = evaluateProductionCostGuard({
      adapterId: job.provider,
      estimatedCostUsd: job.estimated_cost_usd,
      budgetLimitUsd: job.budget_limit_usd,
    });
    if (!cost.allowed) {
      try { await updateJob(job, { status: "blocked_by_budget", error_message: cost.reason ?? "Blocked by cost guard.", completed_at: new Date().toISOString() }); }
      catch (error) { setNotice(formatStudioError(error, "The job could not be marked as blocked.")); return; }
      setNotice(cost.reason ?? "The workflow is blocked by its cost guard.");
      return;
    }
    if (!isProductionJobTransitionAllowed(job.status, "queued")) return;
    const controller = new AbortController();
    jobAbortControllersRef.current.set(job.id, controller);
    setBusyJobId(job.id);
    let latestJob = job;
    try {
      const queued = await updateJob(job, { status: "queued", approved_at: new Date().toISOString(), error_message: null });
      latestJob = queued;
      if (!isProductionJobTransitionAllowed(queued.status, "running")) throw new Error("The workflow job is no longer queued.");
      const running = await updateJob(queued, { status: "running", started_at: new Date().toISOString() });
      latestJob = running;
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (controller.signal.aborted) return;
      const result = await runProductionAdapter(job.provider, { approvedShots }, controller.signal);
      if (controller.signal.aborted) return;
      const current = draftRef.current;
      if (!current || current.id !== job.project_id) throw new Error("The selected project changed before the preview finished.");
      const nextDraft: Draft = {
        ...current,
        document: { ...current.document, timeline: result.timeline },
        revision: current.revision + 1,
      };
      draftRef.current = nextDraft;
      setDraft(nextDraft);
      setProjectDirty(true);
      const saved = await persistDraft(nextDraft);
      if (!saved) throw new Error("The timeline preview was built but could not be saved to the private project.");
      if (controller.signal.aborted) return;
      latestJob = await updateJob(running, {
        status: "completed",
        result: { clipCount: result.timeline.length, durationSeconds: result.durationSeconds } as unknown as Json,
        completed_at: new Date().toISOString(),
      });
      setProjectDirty(false);
      setPlayheadSeconds(0);
      setNotice("Offline timeline preview assembled and saved. No media was generated or sent to a provider.");
    } catch (error) {
      if (controller.signal.aborted) return;
      try {
        if (isProductionJobTransitionAllowed(latestJob.status, "failed")) {
          await updateJob(latestJob, { status: "failed", error_message: formatStudioError(error, "Offline workflow failed."), completed_at: new Date().toISOString() });
        }
      } catch { /* Keep the original error visible if the status write also fails. */ }
      setNotice(formatStudioError(error, "The offline workflow could not be completed."));
    } finally {
      jobAbortControllersRef.current.delete(job.id);
      setBusyJobId(null);
    }
  }

  async function cancelJob(job: JobRow) {
    if (!canCancelProductionJob(job.status) || busyJobId && busyJobId !== job.id) return;
    jobAbortControllersRef.current.get(job.id)?.abort();
    try {
      await updateJob(job, {
        status: "cancelled",
        cancel_requested_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      });
      setNotice("Workflow job cancelled. No provider request was sent.");
    } catch (error) {
      setNotice(formatStudioError(error, "The workflow job could not be cancelled."));
    }
  }

  function moveClip(clip: TimelineClip, direction: -1 | 1) {
    if (!draft) return;
    const clips = [...sortedClips];
    const index = clips.findIndex((item) => item.id === clip.id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= clips.length) return;
    [clips[index], clips[nextIndex]] = [clips[nextIndex], clips[index]];
    let nextStart = 0;
    const reordered = clips.map((item) => {
      const result = { ...item, startSeconds: nextStart };
      nextStart += item.durationSeconds;
      return result;
    });
    updateDraft((current) => ({ ...current, document: { ...current.document, timeline: reordered } }));
  }

  function editTimelineClip(id: string, patch: Partial<Omit<TimelineClip, "id" | "shotId">>) {
    updateDraft((current) => ({
      ...current,
      document: { ...current.document, timeline: current.document.timeline.map((clip) => clip.id === id ? { ...clip, ...patch } : clip) },
    }));
  }

  function renderReferencePreview(reference: ProductionReference | undefined, url: string | undefined, className = "h-full w-full object-contain") {
    if (!reference || !url) return <div className="grid h-full min-h-40 place-items-center text-center text-sm text-[var(--muted)]">Select a private image, video, or audio reference for this clip.</div>;
    if (reference.mimeType.startsWith("image/")) return <Image className={className} src={url} alt={reference.name} width={1280} height={720} unoptimized />;
    if (reference.mimeType.startsWith("video/")) return <video className={className} src={url} controls preload="metadata" />;
    if (reference.mimeType.startsWith("audio/")) return <audio className="w-full" src={url} controls preload="metadata" />;
    return <a className="underline" href={url} target="_blank" rel="noreferrer">Open {reference.name}</a>;
  }

  return (
    <section className="studio-panel" aria-labelledby="production-studio-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--gold)]">Upper Room / Creative tools</p>
          <h2 id="production-studio-title" className="mt-2 flex items-center gap-2 text-2xl"><Clapperboard size={24} />Production Studio</h2>
          <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">Private 2D film planning: write a script, build and approve storyboards, organize references, and assemble a local timeline preview.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="button button-gold" onClick={() => void createProject()} disabled={busy || loading}><Plus size={16} />New project</button>
          <button type="button" className="button border border-[var(--line)]" onClick={exportProject} disabled={!draft}><Download size={16} />Export backup</button>
          <label className={`button border border-[var(--line)] ${!draft ? "pointer-events-none opacity-50" : "cursor-pointer"}`}>Import backup<input aria-label="Import project JSON" className="visually-hidden" type="file" accept=".json,application/json" disabled={!draft} onChange={(event) => void importProject(event)} /></label>
        </div>
      </div>

      <p className="my-4 rounded border border-[var(--line)] p-3 text-sm text-[var(--muted)]"><ShieldCheck className="mr-2 inline" size={16} />Projects and references use private Supabase storage scoped to your signed-in admin account. No AI provider, paid generation, or GPU job is enabled.</p>

      {notice && <p className="mb-4 text-sm text-[var(--gold)]" role="status">{notice}</p>}
      {loading && <p className="mb-4 flex items-center gap-2 text-sm" role="status"><LoaderCircle className="animate-spin" size={16} />Loading private production data…</p>}
      {!ownerId && <p className="text-sm text-[var(--muted)]">An authenticated Upper Room admin session is required.</p>}

      {ownerId && <>
        <div className="mb-5 flex flex-wrap items-end gap-3 rounded border border-[var(--line)] p-4">
          <label className="grid min-w-64 flex-1 gap-1 text-sm">Private project
            <select className="rounded border border-[var(--line)] bg-[var(--night)] p-3" value={selectedProjectId} onChange={(event) => void selectProject(event.target.value)} disabled={!projects.length || busy || loading}>
              {!projects.length && <option value="">No projects yet</option>}
              {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
            </select>
          </label>
          {draft && <><span className="pb-3 text-xs text-[var(--muted)]" role="status">{saveState === "saved" ? "Saved privately" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Unsaved changes"}</span><button type="button" className="button border border-[var(--line)]" onClick={() => void deleteProject()} disabled={busy}><Trash2 size={15} />Delete project</button></>}
        </div>

        {!loading && !draft && <div className="rounded border border-dashed border-[var(--line)] p-8 text-center"><p className="mb-3 text-sm text-[var(--muted)]">Create a private project to begin. Nothing is generated or uploaded until you choose to add a reference file.</p><button type="button" className="button button-gold" onClick={() => void createProject()} disabled={busy}><Plus size={16} />Create project</button></div>}

        {draft && <>
          <div className="my-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[var(--line)] p-4"><p className="text-2xl text-[var(--gold)]">{draft.document.shots.length}</p><p className="text-sm text-[var(--muted)]">Storyboard shots</p></div>
            <div className="rounded-lg border border-[var(--line)] p-4"><p className="text-2xl text-[var(--gold)]">{draft.document.references.length}</p><p className="text-sm text-[var(--muted)]">Private references</p></div>
            <div className="rounded-lg border border-[var(--line)] p-4"><p className="text-2xl text-[var(--gold)]">{formatDuration(timelineDuration)}</p><p className="text-sm text-[var(--muted)]">Timeline preview</p></div>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="grid content-start gap-3 rounded-lg border border-[var(--line)] p-4" aria-labelledby="production-script-title">
              <h3 id="production-script-title" className="text-lg">Project and script</h3>
              <label className="grid gap-1 text-sm">Project title<input maxLength={160} className="rounded border border-[var(--line)] bg-[var(--night)] p-3" value={draft.title} onChange={(event) => updateDraft((current) => ({ ...current, title: event.target.value }))} /></label>
              <label className="grid gap-1 text-sm">Script<textarea maxLength={MAX_PRODUCTION_SCRIPT_CHARACTERS} className="min-h-56 rounded border border-[var(--line)] bg-[var(--night)] p-3" value={draft.script} onChange={(event) => updateDraft((current) => ({ ...current, script: event.target.value }))} placeholder="Write scene paragraphs. Separate draft shots with a blank line." /></label>
              <p className="text-xs text-[var(--muted)]">{draft.script.length.toLocaleString()} / {MAX_PRODUCTION_SCRIPT_CHARACTERS.toLocaleString()} characters. Rule-based breakdown only; no script is sent to an AI service.</p>
              <button type="button" className="button button-gold justify-self-start" onClick={planShots}><Film size={16} />Create draft shots from script</button>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1 text-sm">Frame
                  <select className="rounded border border-[var(--line)] bg-[var(--night)] p-2" value={draft.document.aspectRatio} onChange={(event) => updateDraft((current) => ({ ...current, document: { ...current.document, aspectRatio: event.target.value as ProductionProjectDocument["aspectRatio"] } }))}>
                    <option value="16:9">16:9 landscape</option><option value="9:16">9:16 portrait</option><option value="1:1">1:1 square</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">Preview frame rate
                  <select className="rounded border border-[var(--line)] bg-[var(--night)] p-2" value={draft.document.frameRate} onChange={(event) => updateDraft((current) => ({ ...current, document: { ...current.document, frameRate: Number(event.target.value) as ProductionProjectDocument["frameRate"] } }))}>
                    <option value={24}>24 fps</option><option value={25}>25 fps</option><option value={30}>30 fps</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">Future project budget ceiling (USD)
                  <input className="rounded border border-[var(--line)] bg-[var(--night)] p-2" type="number" min={0} max={500} step={1} value={draft.document.budgetLimitUsd} onChange={(event) => updateDraft((current) => ({ ...current, document: { ...current.document, budgetLimitUsd: Math.max(0, Math.min(500, Number(event.target.value) || 0)) } }))} />
                </label>
              </div>
              <p className="text-xs text-[var(--muted)]">Changing the budget ceiling does not enable providers. Every future job must pass its own estimate and approval checks.</p>
            </section>

            <section className="grid content-start gap-3 rounded-lg border border-[var(--line)] p-4" aria-labelledby="production-references-title">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 id="production-references-title" className="text-lg">Media and character references</h3><span className="text-xs text-[var(--muted)]">Private · up to 50 MB each</span></div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="grid gap-1 text-sm">Reference type<select className="rounded border border-[var(--line)] bg-[var(--night)] p-2" value={referenceCategory} onChange={(event) => setReferenceCategory(event.target.value as ProductionReference["category"])}><option value="media">Media</option><option value="character">Character</option><option value="location">Location</option><option value="prop">Prop</option></select></label>
                <label className={`button button-gold ${busy ? "pointer-events-none opacity-50" : "cursor-pointer"}`}><ImagePlus size={16} />Add reference<input className="visually-hidden" type="file" accept={ASSET_MIME_TYPES.join(",")} onChange={(event) => void uploadReference(event)} disabled={busy} /></label>
                {referenceUploadProgress !== null && <span className="pb-3 text-sm" role="status">Uploading reference · {referenceUploadProgress}%</span>}
              </div>
              {!draft.document.references.length && <p className="text-sm text-[var(--muted)]">No references yet. Add 2D stills, video, audio, or a PDF for characters, locations, props, or source media.</p>}
              {draft.document.references.length > 0 && <ul className="grid gap-2">
                {draft.document.references.map((reference) => <li key={reference.id} className="flex min-w-0 items-center gap-3 rounded border border-[var(--line)] p-2">
                  {reference.mimeType.startsWith("image/") && signedUrls[reference.id] ? <Image className="h-14 w-14 shrink-0 rounded object-cover" src={signedUrls[reference.id]} alt="" width={56} height={56} unoptimized /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded bg-black/20"><Film size={20} /></span>}
                  <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{reference.name}</strong><small className="text-[var(--muted)]">{reference.category} · {(reference.sizeBytes / 1024 / 1024).toFixed(1)} MB</small></span>
                  {signedUrls[reference.id] && <a className="text-xs underline" href={signedUrls[reference.id]} target="_blank" rel="noreferrer">Open</a>}
                  <button aria-label={`Remove ${reference.name}`} type="button" className="button border border-[var(--line)] px-2" disabled={busy} onClick={() => void removeReference(reference)}><X size={15} /></button>
                </li>)}
              </ul>}
            </section>
          </div>

          <section className="mt-5 grid gap-3 rounded-lg border border-[var(--line)] p-4" aria-labelledby="production-storyboard-title">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 id="production-storyboard-title" className="text-lg">Storyboard and approvals</h3><p className="text-sm text-[var(--muted)]">Edit each shot, attach a reference, then approve the exact plan before requesting an automated step.</p></div><button type="button" className="button border border-[var(--line)]" disabled={draft.document.shots.length >= MAX_PRODUCTION_SHOTS} onClick={() => updateDraft((current) => ({ ...current, document: { ...current.document, shots: [...current.document.shots, { id: createId(), description: "", seconds: 5, approved: false, referenceId: null }] } }))}><Plus size={16} />Add shot</button></div>
            {!draft.document.shots.length && <p className="text-sm text-[var(--muted)]">No shots yet. Create draft shots from the script or add one manually.</p>}
            {draft.document.shots.map((shot, index) => <article key={shot.id} className="grid gap-2 rounded border border-[var(--line)] p-3 md:grid-cols-[5rem_minmax(0,1fr)_10rem_auto] md:items-start">
              <span className="pt-2 text-sm text-[var(--gold)]">Shot {index + 1}</span>
              <div className="grid gap-2">
                <label className="grid gap-1 text-xs">Description<textarea maxLength={1200} aria-label={`Description for shot ${index + 1}`} className="min-h-20 rounded border border-[var(--line)] bg-[var(--night)] p-2 text-sm" value={shot.description} onChange={(event) => editShot(shot.id, { description: event.target.value, approved: false })} /></label>
                <label className="grid max-w-sm gap-1 text-xs">Attach reference<select aria-label={`Reference for shot ${index + 1}`} className="rounded border border-[var(--line)] bg-[var(--night)] p-2 text-sm" value={shot.referenceId ?? ""} onChange={(event) => editShot(shot.id, { referenceId: event.target.value || null, approved: false })}><option value="">No reference</option>{draft.document.references.filter(imageOrVideo).map((reference) => <option key={reference.id} value={reference.id}>{reference.category}: {reference.name}</option>)}</select></label>
              </div>
              <label className="grid gap-1 text-xs">Duration (seconds)<input aria-label={`Duration for shot ${index + 1}`} className="rounded border border-[var(--line)] bg-[var(--night)] p-2 text-sm" type="number" min={1} max={600} value={shot.seconds} onChange={(event) => editShot(shot.id, { seconds: Math.max(1, Math.min(600, Number(event.target.value) || 1)), approved: false })} /></label>
              <div className="flex items-center gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={shot.approved} disabled={!shot.description.trim()} onChange={(event) => editShot(shot.id, { approved: event.target.checked })} /><span>{shot.approved ? "Approved" : "Approve"}</span></label>
                <button type="button" aria-label={`Remove shot ${index + 1}`} className="button border border-[var(--line)] px-2" onClick={() => updateDraft((current) => ({ ...current, document: { ...current.document, shots: current.document.shots.filter((item) => item.id !== shot.id), timeline: current.document.timeline.filter((clip) => clip.shotId !== shot.id) } }))}><Trash2 size={15} /></button>
              </div>
            </article>)}
          </section>

          <section className="mt-5 grid gap-4 rounded-lg border border-[var(--line)] p-4" aria-labelledby="production-timeline-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 id="production-timeline-title" className="flex items-center gap-2 text-lg"><Film size={18} />Timeline and preview</h3><p className="text-sm text-[var(--muted)]">A browser preview assembled from approved shots and attached reference media.</p></div>
              <button type="button" className="button button-gold" disabled={busy || busyJobId !== null || approvedShotCount === 0} onClick={() => void createTimelineJob()}><Check size={16} />Request approved offline timeline</button>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
              <div className="grid content-start gap-3">
                {!sortedClips.length && <p className="rounded border border-dashed border-[var(--line)] p-4 text-sm text-[var(--muted)]">The timeline is empty. Approve storyboard shots, request a preview job, and approve that job to assemble the local timeline.</p>}
                {sortedClips.map((clip, index) => {
                  const shot = draft.document.shots.find((item) => item.id === clip.shotId);
                  const reference = clip.referenceId ? draft.document.references.find((item) => item.id === clip.referenceId) : undefined;
                  return <div key={clip.id} className="grid gap-2 rounded border border-[var(--line)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-[var(--gold)]">Clip {index + 1} · {formatDuration(clip.startSeconds)}</strong><div className="flex gap-2"><button type="button" className="text-xs underline" disabled={index === 0} onClick={() => moveClip(clip, -1)}>Move earlier</button><button type="button" className="text-xs underline" disabled={index === sortedClips.length - 1} onClick={() => moveClip(clip, 1)}>Move later</button><button type="button" className="text-xs underline" onClick={() => setPlayheadSeconds(clip.startSeconds)}>Preview</button></div></div>
                    <p className="text-sm">{shot?.description || "Storyboard shot"}</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <label className="grid gap-1 text-xs">Start (seconds)<input className="rounded border border-[var(--line)] bg-[var(--night)] p-2" type="number" min={0} max={3600} step={0.25} value={clip.startSeconds} onChange={(event) => editTimelineClip(clip.id, { startSeconds: Math.max(0, Math.min(3600, Number(event.target.value) || 0)) })} /></label>
                      <label className="grid gap-1 text-xs">Duration (seconds)<input className="rounded border border-[var(--line)] bg-[var(--night)] p-2" type="number" min={1} max={600} step={0.5} value={clip.durationSeconds} onChange={(event) => editTimelineClip(clip.id, { durationSeconds: Math.max(1, Math.min(600, Number(event.target.value) || 1)) })} /></label>
                      <label className="grid gap-1 text-xs">Preview media<select className="rounded border border-[var(--line)] bg-[var(--night)] p-2" value={clip.referenceId ?? ""} onChange={(event) => editTimelineClip(clip.id, { referenceId: event.target.value || null })}><option value="">Storyboard card</option>{draft.document.references.filter((item) => item.mimeType.startsWith("image/") || item.mimeType.startsWith("video/") || item.mimeType.startsWith("audio/") || item.mimeType === "application/pdf").map((item) => <option key={item.id} value={item.id}>{item.category}: {item.name}</option>)}</select></label>
                    </div>
                    {reference && signedUrls[reference.id] && <div className="h-28 max-w-sm overflow-hidden rounded bg-black/20">{renderReferencePreview(reference, signedUrls[reference.id])}</div>}
                  </div>;
                })}
              </div>
              <div className="grid content-start gap-3 rounded border border-[var(--line)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Preview monitor</strong><button type="button" className="button border border-[var(--line)]" disabled={timelineDuration <= 0} onClick={() => { if (playheadSeconds >= timelineDuration) setPlayheadSeconds(0); setPreviewPlaying((value) => !value); }}>{previewPlaying ? "Pause" : "Play sequence"}</button></div>
                <div className="grid aspect-video min-h-40 place-items-center overflow-hidden rounded bg-black/30 p-2">{activeClip ? activeReference ? renderReferencePreview(activeReference, signedUrls[activeReference.id]) : <div className="max-w-lg text-center"><p className="mb-2 text-xs uppercase tracking-widest text-[var(--gold)]">Storyboard preview</p><p className="text-sm">{activeShot?.description}</p></div> : <p className="text-sm text-[var(--muted)]">No active clip at this playhead position.</p>}</div>
                <label className="grid gap-1 text-xs">Playhead · {formatDuration(playheadSeconds)} / {formatDuration(timelineDuration)}<input aria-label="Timeline playhead" type="range" min={0} max={Math.max(timelineDuration, 0.1)} step={0.1} value={Math.min(playheadSeconds, Math.max(timelineDuration, 0.1))} onChange={(event) => setPlayheadSeconds(Number(event.target.value))} /></label>
                <div className="flex flex-wrap gap-1" aria-label="Timeline clip blocks">{sortedClips.map((clip, index) => <button key={clip.id} type="button" className="min-w-12 flex-1 rounded border border-[var(--line)] px-2 py-3 text-xs" style={{ flexGrow: Math.max(clip.durationSeconds, 1) }} aria-label={`Seek to clip ${index + 1}`} onClick={() => setPlayheadSeconds(clip.startSeconds)}>{index + 1} · {clip.durationSeconds}s</button>)}</div>
              </div>
            </div>
          </section>

          <ProductionLocalDiagnostics />

          <section className="mt-5 grid gap-3 rounded-lg border border-[var(--line)] p-4" aria-labelledby="production-workflow-title">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 id="production-workflow-title" className="text-lg">Automation jobs and checkpoints</h3><p className="text-sm text-[var(--muted)]">Each job stores its input snapshot, approval, status, result, and cost estimate with this private project.</p></div><span className="rounded border border-[var(--line)] px-3 py-2 text-sm">Paid budget guard · ${draft.document.budgetLimitUsd.toFixed(2)} · local step estimate $0.00</span></div>
            <ol className="grid gap-2 sm:grid-cols-4">{["Script", "Storyboard review", "Job approval", "Timeline preview"].map((stage, index) => <li key={stage} className="rounded border border-[var(--line)] p-3"><span className="text-xs text-[var(--gold)]">0{index + 1}</span><p className="mt-1 text-sm">{stage}</p><p className="mt-1 text-xs text-[var(--muted)]">{index === 0 ? draft.script.trim() ? "Draft saved privately" : "Not started" : index === 1 ? `${approvedShotCount} / ${draft.document.shots.length} shots approved` : index === 2 ? "Explicit approval required" : sortedClips.length ? `${sortedClips.length} clips ready` : "No preview yet"}</p></li>)}</ol>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{PRODUCTION_ADAPTERS.map((adapter) => <div key={adapter.id} className="rounded border border-[var(--line)] p-3"><p className="text-sm">{adapter.label} <span className="text-xs text-[var(--gold)]">{adapter.enabled ? "Available" : "Disabled"}</span></p><p className="mt-1 text-xs text-[var(--muted)]">{adapter.description}</p></div>)}</div>
            {!jobs.length && <p className="text-sm text-[var(--muted)]">No jobs yet. The timeline step runs in your browser after separate approval; provider calls are disabled.</p>}
            <ul className="grid gap-2">{jobs.map((job) => <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--line)] p-3">
              <div className="min-w-48 flex-1"><p className="text-sm">Offline timeline preview · <span className="text-[var(--gold)]">{job.status.replaceAll("_", " ")}</span></p><p className="text-xs text-[var(--muted)]">Estimate ${Number(job.estimated_cost_usd).toFixed(2)} · created {new Date(job.created_at).toLocaleString()}</p>{job.error_message && <p className="mt-1 text-xs text-red-300">{job.error_message}</p>}</div>
              <div className="flex gap-2">{job.status === "awaiting_approval" && <button type="button" className="button button-gold" disabled={busyJobId !== null} onClick={() => void approveAndRunJob(job)}><Check size={15} />Approve &amp; run offline</button>}{canCancelProductionJob(job.status) && <button type="button" className="button border border-[var(--line)]" disabled={busyJobId !== null && busyJobId !== job.id} onClick={() => void cancelJob(job)}><X size={15} />Cancel job</button>}</div>
            </li>)}</ul>
          </section>
        </>}
      </>}
    </section>
  );
}
