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
import { waveformFromId } from '../packs/search';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';
import { TRACK_COLORS } from './TrackPanel';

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
}) {
  const trackIndex = project.tracks.findIndex((t) => t.id === track.id);
  const color = TRACK_COLORS[(trackIndex < 0 ? 0 : trackIndex) % TRACK_COLORS.length];
  const startBeat = preview ? preview.startBeat : clip.startBeat;
  const lengthBeats = preview ? preview.lengthBeats : clip.lengthBeats;
  const width = Math.max(18, lengthBeats * PX_PER_BEAT);
  const left = startBeat * PX_PER_BEAT;
  const waveform = clip.kind === 'audio' ? waveformFromId(clip.assetId, 36) : null;

  return (
    <div
      className={`clip-block ${clip.kind} ${selected ? 'selected' : ''}`}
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
        <div className="clip-waveform">
          {(waveform ?? []).map((v, i) => (
            <span key={i} style={{ height: `${Math.max(8, v * 100)}%` }} />
          ))}
        </div>
      )}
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

export function Arrangement() {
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
      const deltaBeats = snapBeat(deltaPx / PX_PER_BEAT, quantize);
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
  }, [drag !== null, mutate, quantize]);

  const totalBeats = Math.max(project.lengthBeats, 16);
  const bars = Math.ceil(totalBeats / 4);
  const timelineWidth = totalBeats * PX_PER_BEAT + 80;
  const playheadLeft = positionBeats * PX_PER_BEAT;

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
        </div>
      </div>

      <div className="arrangement-scroll">
        <div className="timeline-inner" style={{ width: timelineWidth }}>
          <div className="ruler" style={{ height: 'var(--ruler-h)' }}>
            {Array.from({ length: bars }).map((_, bar) => (
              <div
                key={bar}
                className="ruler-bar"
                style={{ left: bar * 4 * PX_PER_BEAT, width: 4 * PX_PER_BEAT }}
              >
                <span>{bar + 1}</span>
              </div>
            ))}
          </div>

          <div className="sections-lane" style={{ height: 'var(--section-h)' }}>
            {project.sections.map((section) => (
              <div
                key={section.id}
                className={`section-block section-${section.name}`}
                style={{
                  left: section.startBeat * PX_PER_BEAT,
                  width: Math.max(30, section.lengthBeats * PX_PER_BEAT),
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
                    key={clip.id}
                    clip={clip}
                    track={track}
                    project={project}
                    selected={clip.id === selectedClipId}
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

          <div className="playhead" style={{ left: playheadLeft }}>
            <div className="playhead-cap" />
          </div>
        </div>
      </div>
    </div>
  );
}
