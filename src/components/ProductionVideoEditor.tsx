"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Pause, Play, Scissors, ZoomIn, ZoomOut } from "lucide-react";
import { MIN_TIMELINE_CLIP_SECONDS, type ProductionReference, type ProductionShot, type TimelineClip } from "@/lib/production-workflow";

type Props = {
  clips: TimelineClip[]; shots: ProductionShot[]; references: ProductionReference[];
  signedUrls: Record<string, string>; playhead: number; duration: number; playing: boolean;
  onSeek: (seconds: number) => void; onTogglePlay: () => void;
  onEdit: (id: string, patch: Partial<TimelineClip>) => void;
  onMove: (clip: TimelineClip, direction: -1 | 1) => void;
  onSplit: (clip: TimelineClip, seconds: number) => void;
  onRequestTimeline: () => void; canRequestTimeline: boolean;
  renderMedia: (reference: ProductionReference, url: string) => ReactNode;
};

const TRACK_LABELS = ["V2 · Overlay", "V1 · Footage", "T1 · Titles", "A1 · Dialogue", "A2 · Music"];
export function ProductionVideoEditor(p: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(30);
  const [snap, setSnap] = useState(true);
  const selected = p.clips.find(c => c.id === selectedId) ?? null;
  const shotById = useMemo(() => new Map(p.shots.map(s => [s.id, s])), [p.shots]);
  const refById = useMemo(() => new Map(p.references.map(r => [r.id, r])), [p.references]);
  const active = p.clips.find(c => p.playhead >= c.startSeconds && p.playhead < c.startSeconds + c.durationSeconds);
  const activeRef = active?.referenceId ? refById.get(active.referenceId) : undefined;
  const timelineWidth = Math.max(700, Math.ceil((p.duration + 5) * zoom));
  const ruler = Array.from({ length: Math.min(240, Math.ceil((p.duration + 5) / 5) + 1) }, (_, i) => i * 5);
  const seek = (value: number) => p.onSeek(Math.max(0, Math.min(p.duration, snap ? Math.round(value * 4) / 4 : value)));
  return <section className="mt-5 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--night)]" aria-label="Production Studio browser video editor">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-3">
      <div><h3 className="text-lg font-semibold">Video Editor</h3><p className="text-xs text-[var(--muted)]">Browser-based editing workspace · current timeline format supports one video sequence</p></div>
      <button type="button" className="button button-gold" disabled={!p.canRequestTimeline} onClick={p.onRequestTimeline}>Assemble storyboard timeline</button>
    </header>
    <div className="grid gap-2 p-3 lg:grid-cols-[minmax(12rem,1fr)_minmax(0,2fr)_minmax(12rem,1fr)]">
      <aside className="min-h-64 rounded border border-[var(--line)] p-3">
        <h4 className="mb-3 font-semibold">Project media</h4>
        <div className="grid max-h-80 grid-cols-2 gap-2 overflow-auto">
          {p.references.filter(r => r.mimeType.startsWith("video/") || r.mimeType.startsWith("image/") || r.mimeType.startsWith("audio/")).map(r => <button key={r.id} type="button" className="overflow-hidden rounded border border-[var(--line)] p-2 text-left text-xs hover:border-[var(--gold)]" onClick={() => selected && p.onEdit(selected.id, { referenceId: r.id })} title={selected ? "Attach to selected clip" : "Select a timeline clip first"}>
            <div className="grid h-14 place-items-center bg-black/30">{r.mimeType.startsWith("video/") ? "VIDEO" : r.mimeType.startsWith("audio/") ? "AUDIO" : "IMAGE"}</div>
            <span className="mt-1 block truncate">{r.name}</span>
          </button>)}
        </div>
        {!p.references.length && <p className="text-sm text-[var(--muted)]">Upload reference media in the project library above.</p>}
      </aside>
      <div className="min-w-0 rounded border border-[var(--line)] p-3">
        <div className="mb-2 flex items-center justify-between"><h4 className="font-semibold">Program monitor</h4><span className="text-xs tabular-nums">{p.playhead.toFixed(2)}s / {p.duration.toFixed(2)}s</span></div>
        <div className="grid aspect-video place-items-center overflow-hidden rounded bg-black p-2">
          {active ? activeRef && p.signedUrls[activeRef.id] ? p.renderMedia(activeRef, p.signedUrls[activeRef.id]) : <p className="max-w-lg text-center text-sm">{shotById.get(active.shotId)?.description ?? "Storyboard clip"}</p> : <p className="text-sm text-[var(--muted)]">Move the playhead onto a clip to preview</p>}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button type="button" aria-label={p.playing ? "Pause preview" : "Play preview"} className="button border border-[var(--line)]" disabled={p.duration === 0} onClick={p.onTogglePlay}>{p.playing ? <Pause size={17}/> : <Play size={17}/>}</button>
          <input aria-label="Preview playhead" className="min-w-0 flex-1" type="range" min={0} max={Math.max(0.1, p.duration)} step={0.05} value={Math.min(p.playhead, p.duration)} onChange={e => seek(Number(e.target.value))}/>
        </div>
      </div>
      <aside className="rounded border border-[var(--line)] p-3">
        <h4 className="mb-3 font-semibold">Clip inspector</h4>
        {selected ? <div className="grid gap-3 text-xs">
          <p className="text-sm">{shotById.get(selected.shotId)?.description ?? "Selected clip"}</p>
          <label className="grid gap-1">Start (seconds)<input className="rounded border border-[var(--line)] bg-transparent p-2" type="number" min={0} max={3600} step={0.25} value={selected.startSeconds} onChange={e => p.onEdit(selected.id, { startSeconds: Math.max(0, Math.min(3600, Number(e.target.value) || 0)) })}/></label>
          <label className="grid gap-1">Duration (seconds)<input className="rounded border border-[var(--line)] bg-transparent p-2" type="number" min={MIN_TIMELINE_CLIP_SECONDS} max={600} step={0.25} value={selected.durationSeconds} onChange={e => p.onEdit(selected.id, { durationSeconds: Math.max(MIN_TIMELINE_CLIP_SECONDS, Math.min(600, Number(e.target.value) || MIN_TIMELINE_CLIP_SECONDS)) })}/></label>
          <label className="grid gap-1">Media<select className="rounded border border-[var(--line)] bg-[var(--night)] p-2" value={selected.referenceId ?? ""} onChange={e => p.onEdit(selected.id, { referenceId: e.target.value || null })}><option value="">Storyboard card</option>{p.references.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <div className="flex flex-wrap gap-2"><button type="button" className="button border border-[var(--line)]" onClick={() => p.onMove(selected, -1)}>Earlier</button><button type="button" className="button border border-[var(--line)]" onClick={() => p.onMove(selected, 1)}>Later</button></div>
          <button type="button" className="button border border-[var(--line)]" disabled={p.playhead < selected.startSeconds + MIN_TIMELINE_CLIP_SECONDS || p.playhead > selected.startSeconds + selected.durationSeconds - MIN_TIMELINE_CLIP_SECONDS} onClick={() => p.onSplit(selected, p.playhead)}><Scissors size={14}/> Split at playhead</button>
        </div> : <p className="text-sm text-[var(--muted)]">Select a clip in the timeline to edit its timing and source.</p>}
      </aside>
    </div>
    <div className="border-t border-[var(--line)] p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-semibold">Timeline</h4>
        <div className="flex items-center gap-2 text-xs"><label><input type="checkbox" checked={snap} onChange={e => setSnap(e.target.checked)}/> Snap</label><button type="button" aria-label="Zoom out timeline" onClick={() => setZoom(z => Math.max(10,z-10))}><ZoomOut size={17}/></button><span>{zoom}px/s</span><button type="button" aria-label="Zoom in timeline" onClick={() => setZoom(z => Math.min(120,z+10))}><ZoomIn size={17}/></button></div>
      </div>
      <div className="overflow-x-auto rounded border border-[var(--line)]">
        <div className="flex min-w-max">
          <div className="sticky left-0 z-20 w-28 shrink-0 bg-[var(--night)]">
            <div className="h-8 border-b border-[var(--line)] p-2 text-xs">Tracks</div>
            {TRACK_LABELS.map(label => <div key={label} className="flex h-14 items-center border-b border-[var(--line)] px-2 text-xs">{label}</div>)}
          </div>
          <div className="relative" style={{width: timelineWidth}}>
            <div className="relative h-8 border-b border-[var(--line)]" onClick={e => seek((e.clientX - e.currentTarget.getBoundingClientRect().left) / zoom)} role="presentation">
              {ruler.map(t => <span key={t} className="absolute top-1 border-l border-[var(--line)] pl-1 text-[10px]" style={{left:t*zoom}}>{t}s</span>)}
            </div>
            {TRACK_LABELS.map((label, track) => <div key={label} className="relative h-14 border-b border-[var(--line)]" style={{background: track%2 ? "rgba(255,255,255,.02)" : "transparent"}}>
              {track===1 && p.clips.map((clip,index) => <button key={clip.id} type="button" title={shotById.get(clip.shotId)?.description ?? "Clip"} aria-label={`Select clip ${index+1}`} onClick={() => {setSelectedId(clip.id);p.onSeek(clip.startSeconds);}} className={`absolute top-2 h-10 overflow-hidden rounded border px-2 text-left text-xs ${selectedId===clip.id ? "border-[var(--gold)] ring-2 ring-[var(--gold)]" : "border-sky-400/60"} bg-sky-900/70`} style={{left:clip.startSeconds*zoom,width:Math.max(8,clip.durationSeconds*zoom)}}>
                <span className="block truncate">{index+1}. {refById.get(clip.referenceId ?? "")?.name ?? "Storyboard"}</span><span className="text-[10px]">{clip.durationSeconds}s</span>
              </button>)}
            </div>)}
            <div className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-amber-400" style={{left:p.playhead*zoom}}/>
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">V2, T1, A1 and A2 are reserved tracks, not yet editable. Current saved project schema supports a single V1 sequence. Multitrack audio, compositing and MP4 export require the next data-model and rendering phases.</p>
    </div>
  </section>;
}
