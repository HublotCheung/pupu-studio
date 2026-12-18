/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import { liveNoteOff, liveNoteOn } from '../audio/engine';
import { startWebMidi, type WebMidiSession } from '../audio/webMidi';
import { updateProjectMeta } from '../core/project';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';

export function Transport({
  onPlayToggle,
  onStop,
}: {
  onPlayToggle: () => void;
  onStop: () => void;
}) {
  const { t } = useI18n();
  const project = useProjectStore((s) => s.project);
  const mutate = useProjectStore((s) => s.mutate);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const loop = useAppStore((s) => s.loop);
  const setLoop = useAppStore((s) => s.setLoop);
  const metronome = useAppStore((s) => s.metronome);
  const setMetronome = useAppStore((s) => s.setMetronome);
  const positionBeats = useAppStore((s) => s.positionBeats);
  const showToast = useAppStore((s) => s.showToast);
  const [midiOn, setMidiOn] = useState(false);
  const midiSessionRef = useRef<WebMidiSession | null>(null);

  useEffect(() => {
    return () => {
      midiSessionRef.current?.stop();
    };
  }, []);

  const handleMidiToggle = async () => {
    if (midiOn) {
      midiSessionRef.current?.stop();
      midiSessionRef.current = null;
      setMidiOn(false);
      return;
    }
    try {
      const session = await startWebMidi((midi, velocity, on) => {
        const state = useProjectStore.getState();
        if (on) void liveNoteOn(state.project, state.selectedTrackId, midi, velocity);
        else liveNoteOff(midi);
      });
      midiSessionRef.current = session;
      setMidiOn(true);
      if (session.inputCount === 0) showToast(t('transport.midiNone'), 'info');
      else showToast(t('transport.midiActive', { count: session.inputCount }), 'success');
    } catch (err) {
      console.error('Web MIDI error', err);
      const unsupported = err instanceof Error && err.message.includes('not supported');
      showToast(
        unsupported ? t('transport.midiUnsupported') : t('transport.midiNone'),
        'error',
      );
    }
  };

  const bar = Math.floor(positionBeats / 4) + 1;
  const beat = Math.floor(positionBeats % 4) + 1;
  const sub = Math.floor((positionBeats % 1) * 4) + 1;

  return (
    <div className="transport-bar">
      <div className="transport-left">
        <button className={`play-btn ${isPlaying ? 'playing' : ''}`} onClick={onPlayToggle}>
          {isPlaying ? '❚❚' : '▶'}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={onStop}>
          ■ {t('transport.stop')}
        </button>

        <div className="position-display" title={t('transport.position')}>
          <span>{String(bar).padStart(2, '0')}</span>
          <i>:</i>
          <span>{String(beat).padStart(2, '0')}</span>
          <i>:</i>
          <span>{String(sub).padStart(2, '0')}</span>
        </div>

        <label className="bpm-control">
          <span>{t('transport.bpm')}</span>
          <input
            className="input input-sm bpm-input"
            type="number"
            min={40}
            max={240}
            value={project.bpm}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isFinite(value)) {
                mutate((p) =>
                  updateProjectMeta(p, { bpm: Math.min(240, Math.max(40, Math.round(value))) }),
                );
              }
            }}
          />
        </label>

        <button
          className={`toggle-btn ${loop ? 'active' : ''}`}
          onClick={() => setLoop(!loop)}
          title={t('transport.loop')}
        >
          ⟲ {t('transport.loop')}
        </button>
        <button
          className={`toggle-btn ${metronome ? 'active' : ''}`}
          onClick={() => setMetronome(!metronome)}
          title={t('transport.metronome')}
        >
          ♩ {t('transport.metronome')}
        </button>
        <button
          className={`toggle-btn ${midiOn ? 'active' : ''}`}
          onClick={() => void handleMidiToggle()}
          title={t('transport.midiIn')}
        >
          🎹 {t('transport.midiIn')}
        </button>
      </div>

      <div className="transport-right">
        <span className="muted small">
          {project.key} {project.scale} · {project.lengthBeats / 4} bars
        </span>
        {!isPlaying && <span className="hint-chip">{t('audio.unlockHint')}</span>}
      </div>
    </div>
  );
}
