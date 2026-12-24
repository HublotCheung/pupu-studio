/* Hublot_Cheung */
import { useEffect, useState } from 'react';
import {
  disableMidiInput,
  enableMidiInput,
  getMidiManagerState,
  subscribeMidiManager,
  type MidiManagerState,
} from '../audio/midiInput';
import { updateProjectMeta } from '../core/project';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';
import {PlaybackSeek} from './PlaybackSeek';
import {switchEdition} from '../audio/stemSession';

export function Transport({
  onPlayToggle,
  onStop,
  onSeek,
}: {
  onPlayToggle: () => void;
  onStop: () => void;
  onSeek:(beat:number)=>void;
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
  const preferences = useAppStore((s) => s.preferences);
  const updatePreferences = useAppStore((s) => s.updatePreferences);
  const [midiState, setMidiState] = useState<MidiManagerState>(getMidiManagerState());

  useEffect(() => subscribeMidiManager(setMidiState), []);

  const handleMidiToggle = async () => {
    if (midiState.active) {
      disableMidiInput();
      updatePreferences({ midi: { ...preferences.midi, enabled: false } });
      return;
    }
    try {
      const next = await enableMidiInput(preferences.midi);
      updatePreferences({ midi: { ...preferences.midi, enabled: true } });
      if (next.inputCount === 0) showToast(t('transport.midiNone'), 'info');
      else showToast(t('transport.midiActive', { count: next.inputCount }), 'success');
    } catch (err) {
      console.error('Web MIDI error', err);
      const unsupported = err instanceof Error && err.message.includes('not supported');
      showToast(
        unsupported ? t('transport.midiUnsupported') : t('transport.midiNone'),
        'error',
      );
    }
  };

  const meterBeats=positionBeats*project.timeSignature[1]/4;
  const bar = Math.floor(meterBeats / project.timeSignature[0]) + 1;
  const beat = Math.floor(meterBeats % project.timeSignature[0]) + 1;
  const sub = Math.floor((meterBeats % 1) * 4) + 1;

  return (
    <div className="transport-bar">
      <PlaybackSeek onSeek={onSeek}/>
      <div className="transport-left">
        {project.tracks.some(t=>t.instrument.params?.edition==='original')&&<div className="edition-switch">{(['original','score'] as const).map(k=><button key={k} aria-pressed={project.tracks.some(t=>t.instrument.params?.edition===k&&!t.mute)} className="toggle-btn" onClick={()=>mutate(p=>switchEdition(p,k))}>{t('music.'+k)}</button>)}</div>}
        <button className={`play-btn ${isPlaying ? 'playing' : ''}`} aria-label={isPlaying?t('desk.pause'):t('desk.listen')} onClick={onPlayToggle}>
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
          className={`toggle-btn ${midiState.active ? 'active' : ''}`}
          onClick={() => void handleMidiToggle()}
          title={t('transport.midiIn')}
        >
          🎹 {t('transport.midiIn')}
        </button>
      </div>

      <div className="transport-right">
        <span className="muted small">
          {project.key} {project.scale} · {Math.ceil(project.lengthBeats/(project.timeSignature[0]*4/project.timeSignature[1]))} {t('desk.bars')}
        </span>
        {!isPlaying && <span className="hint-chip">{t('audio.unlockHint')}</span>}
      </div>
    </div>
  );
}
