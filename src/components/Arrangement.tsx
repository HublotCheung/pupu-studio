/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import { addAudioBufferToProject, addMidiFileToProject } from '../audio/audioImport';
import { normalizeAudioClip, reverseAudioClip, sliceAudioClip } from '../audio/audioClipOps';
import { getUserAssetName } from '../audio/userAssets';
import {
  addSection,
  duplicateClip,
  moveClip,
  removeClip,
  splitClip,
  trimClip,
  updateAudioClip,
} from '../core/project';
import type { Clip, Project, Track } from '../core/schema';
import { getAssetById } from '../packs/registry';
import {ClipWave} from './ClipWave';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';
import { TRACK_COLORS } from './TrackPanel';
import {ClipLab} from './ClipLab';
import {useClipScope,usePartLocation} from '../store/useClipScope';

export const PX_PER_BEAT = 28;
const RULER_H = 28;
const SECTION_H = 24;
const LANE_H = 84;
const DRUM_PADS = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc', 'tom'];

interface DragState {
  trackId: string;
  clipId: string;
  mode: 'move' | 'resize';
  startX: number;
  originalStart: number;
  originalLength: number;
  deltaBeats: number;
}

function snapBeat(value: number, grid = 0.25): number {
  const step = grid > 0 ? grid : 0.25;
  return Math.round(value / step) * step;
}

function noteTopPercent(pitch: number | string): number {
  if (typeof pitch === 'number') {
    const clamped = Math.min(88, Math.max(48, pitch));
    return (1 - (clamped - 48) / 40) * 100;
  }
  const index = DRUM_PADS.indexOf(pitch);
  return ((index < 0 ? 0 : index) / DRUM_PADS.length) * 100;
}

function clipLabel(clip: Clip): string {
  if (clip.kind === 'audio') {
    const asset = getAssetById(clip.assetId);
    return asset?.item.name ?? getUserAssetName(clip.assetId) ?? clip.assetId;
  }
  return '';
}

function ClipBlock({
  clip,
  track,
  project,
  selected,
  preview,
  onPointerDownMove,
  onPointerDownResize,
  onSelect,
  onOpen,
  px,
  range,
}: {
  clip: Clip;
  track: Track;
  project: Project;
  selected: boolean;
  preview: { startBeat: number; lengthBeats: number } | null;
  onPointerDownMove: (e: React.PointerEvent) => void;
  onPointerDownResize: (e: React.PointerEvent) => void;
  onSelect: () => void;
  onOpen: () => void;
  px:number;
  range?:{from:number;to:number};
}) {
  const trackIndex = project.tracks.findIndex((t) => t.id === track.id);
  const color = TRACK_COLORS[(trackIndex < 0 ? 0 : trackIndex) % TRACK_COLORS.length];
  const startBeat = preview ? preview.startBeat : clip.startBeat;
  const lengthBeats = preview ? preview.lengthBeats : clip.lengthBeats;
  const width = Math.max(6, lengthBeats * px);
  const left = startBeat * px;

  return (
    <div
      className={`clip-block ${clip.kind} ${selected ? 'selected' : ''}`}
      data-clip={clip.id} data-track={track.id} tabIndex={0} role="button" aria-label={`${track.name} · ${clip.startBeat}–${clip.startBeat+clip.lengthBeats}`}
      onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onSelect();} }}
      style={{
        left,
        width,
        background: `linear-gradient(180deg, ${color}33, ${color}1a)`,
        borderColor: color,
      }}
      onPointerDown={onPointerDownMove}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      title={clip.kind === 'midi' ? `${clip.notes.length} notes` : clip.assetId}
    >
      <div className="clip-head">
        <span className="clip-name">
          {clip.kind === 'audio' ? clipLabel(clip) : `${clip.notes.length} ${clip.kind}`}
        </span>
        <span className="clip-len">{lengthBeats}b</span>
      </div>
      {clip.kind === 'midi' ? (
        <div className="clip-notes">
          {clip.notes.slice(0, 90).map((note) => {
            const leftPct = Math.max(0, (note.startBeat / Math.max(clip.lengthBeats, 0.25)) * 100);
            const widthPct = Math.max(1.2, (note.durationBeats / Math.max(clip.lengthBeats, 0.25)) * 100);
            return (
              <span
                key={note.id}
                className="clip-note"
                style={{
                  left: `${Math.min(98, leftPct)}%`,
                  width: `${Math.min(100 - leftPct, widthPct)}%`,
                  top: `${Math.min(88, noteTopPercent(note.pitch))}%`,
                  opacity: 0.55 + note.velocity * 0.45,
                }}
              />
            );
          })}
        </div>
      ) : (
        <ClipWave clip={clip} bpm={project.bpm}/>
      )}
      {range&&<div className="clip-range-mark" aria-hidden="true" style={{left:range.from*px,width:(range.to-range.from)*px}}><span>{range.from}–{range.to}</span></div>}
      <div
        className="clip-resize-handle"
        onPointerDown={(e) => {
          e.stopPropagation();
          onPointerDownResize(e);
        }}
      />
    </div>
  );
}

export function Arrangement({onSeek}:{onSeek:(beat:number)=>void}) {
  const { t } = useI18n();
  const project = useProjectStore((s) => s.project);
  const mutate = useProjectStore((s) => s.mutate);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const selectedClipId = useProjectStore((s) => s.selectedClipId);
  const selectClip = useProjectStore((s) => s.selectClip);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const positionBeats = useAppStore((s) => s.positionBeats);
  const showToast = useAppStore((s) => s.showToast);
  const quantize = useAppStore((s) => s.preferences.quantize);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;
  const [recording, setRecording] = useState(false);
  const [processingClip, setProcessingClip] = useState(false);
  const [lab,setLab]=useState(false);
  const scope=useClipScope(s=>s.range);
  const [px,zoom]=useState(PX_PER_BEAT),[follow,Follow]=useState(true),scroll=useRef<HTMLDivElement>(null);
  useEffect(()=>{const el=scroll.current;if(el&&el.clientWidth>120&&project.lengthBeats<=128)zoom(Math.max(1,Math.min(40,(el.clientWidth-8)/project.lengthBeats)));},[project.id]);
  const jump=usePartLocation(s=>s.request),[initialRange,InitialRange]=useState<{from:number;to:number;clipId:string;nonce:number}>();
  useEffect(()=>{if(!jump||jump.projectId!==project.id)return;InitialRange(jump);setLab(true);const el=scroll.current;if(el)el.scrollLeft=Math.max(0,jump.absolute*px-12);usePartLocation.setState({request:undefined});},[jump,project.id,px]);
  useEffect(()=>{const el=scroll.current;if(!el||!follow||!useAppStore.getState().isPlaying)return;
    const x=positionBeats*px;if(x<el.scrollLeft||x>el.scrollLeft+el.clientWidth-20)el.scrollLeft=Math.max(0,x-20);
  },[positionBeats,px,follow]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const midiInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!drag) return;
    const handleMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const deltaPx = e.clientX - current.startX;
      const deltaBeats = snapBeat(deltaPx / px, quantize);
      setDrag({ ...current, deltaBeats });
    };
    const handleUp = () => {
      const current = dragRef.current;
      if (!current) return;
      if (current.mode === 'move') {
        const nextStart = Math.max(0, current.originalStart + current.deltaBeats);
        if (Math.abs(nextStart - current.originalStart) > 0.001) {
          mutate((p) => moveClip(p, current.trackId, current.clipId, nextStart));
        }
      } else {
        const nextLength = Math.max(0.25, current.originalLength + current.deltaBeats);
        if (Math.abs(nextLength - current.originalLength) > 0.001) {
          mutate((p) => trimClip(p, current.trackId, current.clipId, nextLength));
        }
      }
      setDrag(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [drag !== null, mutate, quantize,px]);

  const totalBeats = Math.max(project.lengthBeats, 16);
  const barBeats=project.timeSignature[0]*4/project.timeSignature[1];
  const bars = Math.ceil(totalBeats / barBeats);
  const timelineWidth = totalBeats * px + 80;
  const playheadLeft = positionBeats * px;

  const selectedTrack = project.tracks.find((tr) => tr.id === selectedTrackId) ?? null;
  const selectedClip =
    selectedTrack?.clips.find((c) => c.id === selectedClipId) ??
    project.tracks.flatMap((tr) => tr.clips.map((c) => ({ tr, c }))).find((x) => x.c.id === selectedClipId)
      ?.c ??
    null;
  const selectedClipTrack =
    project.tracks.find((tr) => tr.clips.some((c) => c.id === selectedClipId)) ?? selectedTrack;

  const handleAddSection = () => {
    const names = ['intro', 'verse', 'chorus', 'bridge', 'outro'] as const;
    const lastEnd = project.sections.reduce((max, s) => Math.max(max, s.startBeat + s.lengthBeats), 0);
    const name = names[project.sections.length % names.length];
    mutate((p) => addSection(p, name, lastEnd, 4));
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast(t('arrangement.micDenied'), 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const arrayBuffer = await blob.arrayBuffer();
          const result = await addAudioBufferToProject(
            useProjectStore.getState().project,
            arrayBuffer,
            `Recording ${new Date().toLocaleTimeString()}`,
          );
          useProjectStore.getState().applyDraft(result.project);
          useProjectStore.getState().selectClip(result.trackId, result.clipId);
          showToast(t('toast.recorded'), 'success');
        } catch (err) {
          console.error('Recording decode failed', err);
          showToast(t('toast.recordFailed'), 'error');
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch (err) {
      console.error('Microphone unavailable', err);
      showToast(t('arrangement.micDenied'), 'error');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
  };

  const handleImportAudio = async (file: File) => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await addAudioBufferToProject(
        useProjectStore.getState().project,
        arrayBuffer,
        file.name.replace(/\.[^.]+$/, ''),
      );
      useProjectStore.getState().applyDraft(result.project);
      useProjectStore.getState().selectClip(result.trackId, result.clipId);
      showToast(t('toast.audioImported'), 'success');
    } catch (err) {
      console.error('Audio import failed', err);
      showToast(t('toast.recordFailed'), 'error');
    }
  };

  const handleAudioClipOp = async (op: 'normalize' | 'reverse' | 'slice') => {
    if (!selectedClip || !selectedClipTrack || selectedClip.kind !== 'audio') return;
    setProcessingClip(true);
    try {
      const current = useProjectStore.getState().project;
      const next =
        op === 'normalize'
          ? await normalizeAudioClip(current, selectedClipTrack.id, selectedClip.id)
          : op === 'reverse'
            ? await reverseAudioClip(current, selectedClipTrack.id, selectedClip.id)
            : await sliceAudioClip(current, selectedClipTrack.id, selectedClip.id);
      useProjectStore.getState().applyDraft(next);
      showToast(t('toast.clipProcessed'), 'success');
    } catch (err) {
      console.error('Audio clip operation failed', err);
      showToast(t('toast.clipProcessFailed'), 'error');
    } finally {
      setProcessingClip(false);
    }
  };

  const handleImportMidi = async (file: File) => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = addMidiFileToProject(useProjectStore.getState().project, arrayBuffer);
      if (result.noteCount === 0) {
        showToast(t('toast.midiEmpty'), 'error');
        return;
      }
      useProjectStore.getState().applyDraft(result.project);
      showToast(t('toast.midiImported', { count: result.noteCount }), 'success');
    } catch (err) {
      console.error('MIDI import failed', err);
      showToast(t('toast.recordFailed'), 'error');
    }
  };

  return (
    <div className="arrangement-view">
      <div className="workspace-toolbar">
        <div>
          <h2 className="workspace-title">{t('arrangement.title')}</h2>
          <p className="workspace-hint">{t('arrangement.hint')}</p>
        </div>
        <div className="toolbar-actions">
          {selectedClip&&<button className="btn btn-xs lab-trigger" aria-expanded={lab} onClick={()=>setLab(!lab)}>{t('desk.clipLab')}</button>}
          <button
            className={`btn btn-xs ${recording ? 'btn-primary recording-btn' : 'btn-ghost'}`}
            onClick={() => (recording ? stopRecording() : void startRecording())}
          >
            {recording ? `■ ${t('arrangement.stopRecord')}` : `● ${t('arrangement.record')}`}
          </button>
          {recording && <span className="recording-indicator">{t('arrangement.recording')}</span>}
          <button className="btn btn-ghost btn-xs" onClick={() => audioInputRef.current?.click()}>
            {t('arrangement.importAudio')}
          </button>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportAudio(file);
              e.target.value = '';
            }}
          />
          <button className="btn btn-ghost btn-xs" onClick={() => midiInputRef.current?.click()}>
            {t('arrangement.importMidi')}
          </button>
          <input
            ref={midiInputRef}
            type="file"
            accept=".mid,.midi,audio/midi"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportMidi(file);
              e.target.value = '';
            }}
          />
          <details className="orbit-clip-menu"><summary className="btn btn-xs btn-ghost">{t('orbit.clipActions')} ▾</summary><div>
          {selectedClip && selectedClipTrack && selectedClip.kind === 'audio' && (
            <>
              <label className="clip-fade-input">
                <span>{t('clip.fadeIn')}</span>
                <input
                  className="input input-sm"
                  type="number"
                  min={0}
                  max={selectedClip.lengthBeats}
                  step={0.25}
                  value={selectedClip.fadeInBeats}
                  onChange={(e) =>
                    mutate((p) =>
                      updateAudioClip(p, selectedClipTrack.id, selectedClip.id, {
                        fadeInBeats: Math.max(0, Math.min(selectedClip.lengthBeats, Number(e.target.value) || 0)),
                      }),
                    )
                  }
                />
              </label>
              <label className="clip-fade-input">
                <span>{t('clip.fadeOut')}</span>
                <input
                  className="input input-sm"
                  type="number"
                  min={0}
                  max={selectedClip.lengthBeats}
                  step={0.25}
                  value={selectedClip.fadeOutBeats}
                  onChange={(e) =>
                    mutate((p) =>
                      updateAudioClip(p, selectedClipTrack.id, selectedClip.id, {
                        fadeOutBeats: Math.max(0, Math.min(selectedClip.lengthBeats, Number(e.target.value) || 0)),
                      }),
                    )
                  }
                />
              </label>
              <button className="btn btn-ghost btn-xs" disabled={processingClip} onClick={() => void handleAudioClipOp('normalize')}>
                {t('clip.normalize')}
              </button>
              <button className="btn btn-ghost btn-xs" disabled={processingClip} onClick={() => void handleAudioClipOp('reverse')}>
                {t('clip.reverse')}
              </button>
              <button className="btn btn-ghost btn-xs" disabled={processingClip} onClick={() => void handleAudioClipOp('slice')}>
                {t('clip.slice')}
              </button>
            </>
          )}
          {selectedClip && selectedClipTrack && (
            <>
              <button
                className="btn btn-ghost btn-xs"
                onClick={() =>
                  mutate((p) =>
                    duplicateClip(p, selectedClipTrack.id, selectedClip.id, selectedClip.lengthBeats),
                  )
                }
              >
                {t('clip.duplicate')}
              </button>
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => {
                  const at = positionBeats;
                  if (
                    at > selectedClip.startBeat + 0.05 &&
                    at < selectedClip.startBeat + selectedClip.lengthBeats - 0.05
                  ) {
                    mutate((p) => splitClip(p, selectedClipTrack.id, selectedClip.id, at));
                  }
                }}
              >
                {t('clip.split')}
              </button>
              <button
                className="btn btn-ghost btn-xs danger-text"
                onClick={() => {
                  mutate((p) => removeClip(p, selectedClipTrack.id, selectedClip.id));
                  selectClip(selectedTrackId, null);
                }}
              >
                {t('clip.delete')}
              </button>
            </>
          )}
          <button className="btn btn-ghost btn-xs" onClick={handleAddSection}>
            + {t('arrangement.addSection')}
          </button>
          </div></details>
        </div>
      </div>

      {lab&&<ClipLab key={String(selectedClipId)+(initialRange?.nonce??'')} initial={initialRange?.clipId===selectedClipId?initialRange:undefined} onClose={()=>{setLab(false);InitialRange(undefined);}}/>}
      <div className="timeline-controls"><label>{t('desk.zoom')} <input aria-label={t('desk.zoom')} type="range" min={1} max={68} value={px} onChange={e=>zoom(+e.target.value)}/></label>
        <button className="btn btn-xs" onClick={()=>{const el=scroll.current;if(el){zoom(Math.max(1,Math.min(68,(el.clientWidth-8)/project.lengthBeats)));el.scrollLeft=0;}}}>{t('orbit.fit')}</button>
        <label><input type="checkbox" checked={follow} onChange={e=>Follow(e.target.checked)}/>{t('desk.follow')}</label>
        <span>{t('desk.rulerHint')}</span></div>
      <div className="arrangement-scroll" ref={scroll} style={{'--beat-px':px+'px'} as React.CSSProperties} onDragOver={e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();}} onDrop={e=>{
        e.preventDefault();const f=e.dataTransfer.files[0];if(!f)return;if(/\.mid(i)?$/i.test(f.name))void handleImportMidi(f);else if(f.type.startsWith('audio/')||/\.(wav|mp3|ogg|flac|m4a|aac)$/i.test(f.name))void handleImportAudio(f);else showToast(t('toast.importFailed'),'error');
      }} onContextMenu={e=>{
        const target=(e.target as HTMLElement).closest<HTMLElement>('[data-clip]');if(target){e.preventDefault();selectClip(target.dataset.track!,target.dataset.clip!);setLab(true);}
      }}>
        <div className="timeline-inner" style={{ width: timelineWidth }}>
          <div className="ruler" style={{ height: 'var(--ruler-h)' }} onClick={e=>onSeek(Math.min(project.lengthBeats,Math.max(0,snapBeat((e.clientX-e.currentTarget.getBoundingClientRect().left)/px,quantize))))}>
            {Array.from({ length: bars }).map((_, bar) => (
              <div
                key={bar}
                className="ruler-bar"
                style={{ left: bar * barBeats * px, width: barBeats * px }}
              >
                {bar%Math.max(1,Math.ceil(22/(barBeats*px)))===0&&<span>{bar + 1}</span>}
              </div>
            ))}
          </div>

          <div className="sections-lane" style={{ height: 'var(--section-h)' }}>
            {project.sections.map((section) => (
              <div
                key={section.id}
                className={`section-block section-${section.name}`}
                style={{
                  left: section.startBeat * px,
                  width: Math.max(12, section.lengthBeats * px),
                }}
              >
                {t(`section.${section.name}`)}
              </div>
            ))}
          </div>

          {project.tracks.map((track) => (
            <div
              key={track.id}
              className={`lane ${track.id === selectedTrackId ? 'selected' : ''}`}
              style={{ height: 'var(--lane-h)' }}
            >
              {track.clips.map((clip) => {
                const preview =
                  drag && drag.clipId === clip.id
                    ? drag.mode === 'move'
                      ? {
                          startBeat: Math.max(0, drag.originalStart + drag.deltaBeats),
                          lengthBeats: drag.originalLength,
                        }
                      : {
                          startBeat: drag.originalStart,
                          lengthBeats: Math.max(0.25, drag.originalLength + drag.deltaBeats),
                        }
                    : null;
                return (
                  <ClipBlock
                    px={px}
                    key={clip.id}
                    clip={clip}
                    track={track}
                    project={project}
                    selected={clip.id === selectedClipId}
                    range={lab&&scope?.projectId===project.id&&scope.trackId===track.id&&scope.clipId===clip.id&&scope.from>=0&&scope.to<=clip.lengthBeats&&scope.to>scope.from?scope:undefined}
                    preview={preview}
                    onSelect={() => selectClip(track.id, clip.id)}
                    onOpen={() => {
                      selectClip(track.id, clip.id);
                      if (clip.kind === 'midi') setActiveTab('pianoRoll');
                    }}
                    onPointerDownMove={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      selectClip(track.id, clip.id);
                      setDrag({
                        trackId: track.id,
                        clipId: clip.id,
                        mode: 'move',
                        startX: e.clientX,
                        originalStart: clip.startBeat,
                        originalLength: clip.lengthBeats,
                        deltaBeats: 0,
                      });
                    }}
                    onPointerDownResize={(e) => {
                      if (e.button !== 0) return;
                      selectClip(track.id, clip.id);
                      setDrag({
                        trackId: track.id,
                        clipId: clip.id,
                        mode: 'resize',
                        startX: e.clientX,
                        originalStart: clip.startBeat,
                        originalLength: clip.lengthBeats,
                        deltaBeats: 0,
                      });
                    }}
                  />
                );
              })}
            </div>
          ))}

          {!!project.visuals?.length&&<div className="visual-lane" aria-label={t('desk.picture')}>{project.visuals.map(v=><button key={v.id} style={{left:v.startBeat*px,width:v.lengthBeats*px}} onClick={()=>onSeek(v.startBeat)}>{v.name}</button>)}</div>}
          {!!project.cues?.length&&<div className="visual-lane cue-lane" aria-label={t('desk.cueNotes')}>{project.cues.map(v=><button key={v.id} title={v.text} style={{left:v.beat*px}} onClick={()=>onSeek(v.beat)}>{v.text}</button>)}</div>}
          <div className="playhead" style={{ left: playheadLeft }}>
            <div className="playhead-cap" />
          </div>
        </div>
      </div>
    </div>
  );
}
