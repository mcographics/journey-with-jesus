"use client";

import { useState, type ChangeEvent } from "react";
import { Clapperboard, Plus, Download, Upload, ListChecks, Film, ShieldCheck } from "lucide-react";

type Shot = { id: number; description: string; seconds: number; approved: boolean };
type Project = { title: string; script: string; shots: Shot[] };
const emptyProject = (): Project => ({ title: "", script: "", shots: [] });

function parseProject(raw: unknown): Project {
  if (!raw || typeof raw !== "object") throw new Error("Invalid project file.");
  const p = raw as Partial<Project>;
  if (typeof p.title !== "string" || typeof p.script !== "string" || !Array.isArray(p.shots) || p.shots.length > 500) throw new Error("Invalid project format.");
  const ids = new Set<number>();
  for (const s of p.shots) {
    if (!s || !Number.isSafeInteger(s.id) || ids.has(s.id) || typeof s.description !== "string" || !Number.isFinite(s.seconds) || s.seconds < 1 || s.seconds > 600 || typeof s.approved !== "boolean") throw new Error("Invalid shot data.");
    ids.add(s.id);
  }
  return { title: p.title, script: p.script, shots: p.shots.map(s => ({ id: s.id, description: s.description, seconds: s.seconds, approved: s.approved })) };
}

export function StudioProduction() {
  const [project, setProject] = useState<Project>(emptyProject);
  const [notice, setNotice] = useState("");
  const approved = project.shots.filter(s => s.approved).length;
  const duration = project.shots.reduce((sum, s) => sum + s.seconds, 0);

  function addShot() {
    setProject(p => ({ ...p, shots: [...p.shots, { id: Math.max(0, ...p.shots.map(s => s.id)) + 1, description: "", seconds: 5, approved: false }] }));
  }

  function planShots() {
    const paragraphs = project.script.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    if (!paragraphs.length) { setNotice("Enter a script first."); return; }
    if (project.shots.length && !window.confirm("Replace the current shot list? Existing shot approvals will be cleared.")) return;
    setProject(p => ({ ...p, shots: paragraphs.slice(0, 500).map((description, i) => ({ id: i + 1, description, seconds: 5, approved: false })) }));
    setNotice("Draft shot list created from script paragraphs. Review descriptions and durations before approval.");
  }

  function editShot(id: number, patch: Partial<Omit<Shot, "id">>) {
    setProject(p => ({ ...p, shots: p.shots.map(s => s.id === id ? { ...s, ...patch } : s) }));
  }

  function exportProject() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "production-project.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Project file exported. Keep it to resume work later.");
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000) { setNotice("Project file exceeds 5 MB."); return; }
    try {
      const parsed = parseProject(JSON.parse(await file.text()));
      if ((project.title || project.script || project.shots.length) && !window.confirm("Replace the current project with the imported project?")) return;
      setProject(parsed);
      setNotice("Project imported.");
    } catch { setNotice("Could not import: invalid project file."); }
  }

  return (
    <section className="studio-panel" aria-labelledby="production-studio-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs uppercase tracking-widest text-[var(--gold)]">Upper Room / Creative tools</p><h2 id="production-studio-title" className="mt-2 flex items-center gap-2 text-2xl"><Clapperboard size={24} />Production Studio</h2><p className="mt-2 text-sm text-[var(--muted)]">Script, storyboard and production automation planning.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="button button-gold" onClick={exportProject}><Download size={16} />Export project</button>
          <label className="button cursor-pointer border border-[var(--line)]"><Upload size={16} />Import project<input aria-label="Import project JSON" className="visually-hidden" type="file" accept=".json,application/json" onChange={importProject} /></label>
        </div>
      </div>
      <p className="mt-4 text-sm text-[var(--muted)]">Development preview: work stays in this tab until exported. Export before leaving. No AI requests or paid jobs are enabled.</p>
      <div className="my-5 grid gap-3 sm:grid-cols-3">
        {[[String(project.shots.length), "Planned shots"], [String(approved), "Approved shots"], [duration + "s", "Estimated duration"]].map(([value, label]) => <div key={label} className="rounded-lg border border-[var(--line)] p-4"><p className="text-2xl text-[var(--gold)]">{value}</p><p className="text-sm text-[var(--muted)]">{label}</p></div>)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-3 rounded-lg border border-[var(--line)] p-4">
          <h3 className="text-lg">Script and project</h3>
          <label className="grid gap-1 text-sm">Project title<input className="rounded border border-[var(--line)] bg-[var(--night)] p-3" value={project.title} onChange={e => setProject(p => ({ ...p, title: e.target.value }))} /></label>
          <label className="grid gap-1 text-sm">Script (separate shots with blank lines)<textarea className="min-h-56 rounded border border-[var(--line)] bg-[var(--night)] p-3" value={project.script} onChange={e => setProject(p => ({ ...p, script: e.target.value }))} /></label>
          <button type="button" className="button button-gold" onClick={planShots}><ListChecks size={16} />Create draft shot list</button>
          <p className="text-xs text-[var(--muted)]">Rule-based planning, not AI storyboarding. Each paragraph becomes a draft shot.</p>
        </div>
        <div className="grid content-start gap-3 rounded-lg border border-[var(--line)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg">Storyboard / shot list</h3><button type="button" className="button border border-[var(--line)]" onClick={addShot}><Plus size={16} />Add shot</button></div>
          {!project.shots.length && <p className="text-sm text-[var(--muted)]">No shots yet. Create a list from the script or add a shot manually.</p>}
          {project.shots.map((shot, i) => <div key={shot.id} className="grid gap-2 rounded border border-[var(--line)] p-3">
            <div className="flex items-center justify-between"><span className="text-sm text-[var(--gold)]">Shot {i + 1}</span><button type="button" className="text-sm underline" onClick={() => setProject(p => ({ ...p, shots: p.shots.filter(s => s.id !== shot.id) }))}>Remove</button></div>
            <textarea aria-label={"Description for shot " + (i + 1)} className="rounded border border-[var(--line)] bg-[var(--night)] p-2" value={shot.description} onChange={e => editShot(shot.id, { description: e.target.value, approved: false })} />
            <label className="flex items-center gap-2 text-sm">Seconds<input className="w-24 rounded border border-[var(--line)] bg-[var(--night)] p-2" type="number" min={1} max={600} value={shot.seconds} onChange={e => editShot(shot.id, { seconds: Math.max(1, Math.min(600, Number(e.target.value) || 1)), approved: false })} /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shot.approved} disabled={!shot.description.trim()} onChange={e => editShot(shot.id, { approved: e.target.checked })} />Approve shot plan</label>
          </div>)}
        </div>
      </div>
      <div className="mt-5 rounded-lg border border-[var(--line)] p-4">
        <h3 className="flex items-center gap-2 text-lg"><Film size={18} />Automation pipeline</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {["Script", "Shot planning", "Approval", "Generation", "Continuity review", "Edit & export"].map((stage, i) => <div key={stage} className="rounded border border-[var(--line)] p-3"><p className="text-xs text-[var(--gold)]">0{i + 1}</p><p className="mt-1 text-sm">{stage}</p><p className="mt-1 text-xs text-[var(--muted)]">{i === 0 ? (project.script.trim() ? "Draft entered" : "Not started") : i === 1 ? (project.shots.length ? "Draft ready" : "Not started") : i === 2 ? approved + "/" + project.shots.length + " approved" : "Not connected"}</p></div>)}
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--muted)]"><ShieldCheck size={16} />Generation locked. No provider, GPU server, or paid credits configured.</p>
      </div>
      <p role="status" className="mt-3 text-sm text-[var(--gold)]">{notice}</p>
    </section>
  );
}
