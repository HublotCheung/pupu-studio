/* Hublot_Cheung */
import { useMemo, useState } from 'react';
import { makeId } from '../core/id';
import { addNote, removeNote } from '../core/project';
import { isInScale, keyToPitchClass, midiToName } from '../core/theory';
import { useI18n } from '../i18n/useI18n';
import { useProjectStore } from '../store/useProjectStore';

const CELL_W = 24;
const ROW_H = 22;
const ROWS = 24;
const DRUM_PADS = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc', 'tom'];

export function PianoRoll() {
  const { t } = useI18n();
  const project = useProjectStore((s) => s.project);
  const selectedClipId = useProjectStore((s) => s.selectedClipId);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const mutate = useProjectStore((s) => s.mutate);
  const [baseMidi, setBaseMidi] = useState(48);

  const found = useMemo(() => {
    for (const track of project.tracks) {
      for (const clip of track.clips) {
        if (clip.id === selectedClipId) return { track, clip };
      }
    }
    const track = project.tracks.find((tr) => tr.id === selectedTrackId) ?? project.tracks[0];
    const clip = track?.clips.find((c) => c.kind === 'midi');
    return track && clip ? { track, clip } : null;
  }, [project, selectedClipId, selectedTrackId]);

  if (!found || found.clip.kind !== 'midi') {
    return (
      <div className="piano-roll-view">
        <div className="workspace-toolbar">
          <h2 className="workspace-title">{t('pianoRoll.title')}</h2>
        </div>
        <div className="empty-state">{t('pianoRoll.empty')}</div>
      </div>
    );
  }

  const { track, clip } = found;
  const isDrum = track.kind === 'drum' || clip.notes.some((n) => typeof n.pitch === 'string');
  const cols = Math.max(16, Math.ceil(clip.lengthBeats * 4));
  const keyPc = keyToPitchClass(project.key);
  const rowLabels = isDrum
    ? DRUM_PADS
    : Array.from({ length: ROWS }, (_, i) => midiToName(baseMidi + (ROWS - 1 - i)));

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const col = Math.floor(x / CELL_W);
    const row = Math.floor(y / ROW_H);
    if (col < 0 || col >= cols || row < 0 || row >= ROWS) return;
    const pitch = isDrum ? DRUM_PADS[row] : baseMidi + (ROWS - 1 - row);
    const durationBeats = isDrum ? 0.25 : 0.5;
    mutate((p) =>
      addNote(p, track.id, clip.id, {
        id: makeId('n'),
        pitch,
        startBeat: col * 0.25,
        durationBeats,
        velocity: 0.8,
      }),
    );
  };

  return (
    <div className="piano-roll-view">
      <div className="workspace-toolbar">
        <div>
          <h2 className="workspace-title">{t('pianoRoll.title')}</h2>
          <p className="workspace-hint">
            {t('pianoRoll.clip')}: <strong>{track.name}</strong> · {clip.lengthBeats} beats · {clip.notes.length}{' '}
            {t('clip.notes')}
          </p>
        </div>
        <div className="toolbar-actions">
          <span className="hint-chip">{t('pianoRoll.hint')}</span>
          {!isDrum && (
            <div className="octave-controls">
              <span className="muted small">{t('pianoRoll.octave')}</span>
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => setBaseMidi((v) => Math.max(24, v - 12))}
              >
                −
              </button>
              <span className="mono small">{midiToName(baseMidi)}–{midiToName(baseMidi + ROWS - 1)}</span>
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => setBaseMidi((v) => Math.min(84, v + 12))}
              >
                +
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="pr-body">
        <div className="pr-labels" style={{ width: 70 }}>
          {rowLabels.map((label, index) => {
            const midi = isDrum ? null : baseMidi + (ROWS - 1 - index);
            const inScale = midi !== null && isInScale(midi, keyPc, project.scale);
            return (
              <div
                key={`${label}-${index}`}
                className={`pr-label ${inScale ? 'in-scale' : ''} ${isDrum ? 'drum' : ''}`}
                style={{ height: ROW_H }}
              >
                {label}
              </div>
            );
          })}
        </div>

        <div className="pr-scroll">
          <div
            className="pr-grid"
            style={{
              width: cols * CELL_W,
              height: ROWS * ROW_H,
              backgroundSize: `${CELL_W}px ${ROW_H}px, ${CELL_W * 4}px ${ROW_H}px, 100% ${ROW_H}px`,
            }}
            onClick={handleGridClick}
          >
            {clip.notes.map((note) => {
              let row = -1;
              if (isDrum) {
                if (typeof note.pitch === 'string') row = DRUM_PADS.indexOf(note.pitch);
              } else if (typeof note.pitch === 'number') {
                row = ROWS - 1 - (note.pitch - baseMidi);
              }
              if (row < 0 || row >= ROWS) return null;
              const col = Math.round(note.startBeat * 4);
              const widthCells = Math.max(1, Math.round(note.durationBeats * 4));
              return (
                <div
                  key={note.id}
                  className="pr-note"
                  style={{
                    left: col * CELL_W + 1,
                    top: row * ROW_H + 2,
                    width: Math.max(10, widthCells * CELL_W - 3),
                    height: ROW_H - 4,
                    opacity: 0.55 + note.velocity * 0.45,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    mutate((p) => removeNote(p, track.id, clip.id, note.id));
                  }}
                  title={`${typeof note.pitch === 'number' ? midiToName(note.pitch) : note.pitch} · ${note.startBeat}b · ${note.durationBeats}b`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
