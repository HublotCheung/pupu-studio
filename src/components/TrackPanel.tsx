/* Hublot_Cheung */
import { useMemo } from 'react';
import { resolvePreset } from '../core/presets';
import { addTrack, removeTrack, updateTrack } from '../core/project';
import type { Project } from '../core/schema';
import { getRegistry } from '../packs/registry';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { usePackStore } from '../store/usePackStore';
import { useProjectStore } from '../store/useProjectStore';

export const TRACK_COLORS = ['#0071e3', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5ac8fa', '#ffcc00', '#5856d6'];

export function trackColor(project: Project, trackId: string): string {
  const index = project.tracks.findIndex((t) => t.id === trackId);
  return TRACK_COLORS[(index < 0 ? 0 : index) % TRACK_COLORS.length];
}

export function TrackPanel() {
  const { t } = useI18n();
  const project = useProjectStore((s) => s.project);
  const mutate = useProjectStore((s) => s.mutate);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const selectTrack = useProjectStore((s) => s.selectTrack);
  const setModal = useAppStore((s) => s.setModal);
  const packVersion = usePackStore((s) => s.version);

  const packPresets = useMemo(() => {
    void packVersion;
    return getRegistry()?.presets ?? [];
  }, [packVersion]);

  const addDrum = () => {
    mutate((p) =>
      addTrack(p, {
        name: `Drums ${p.tracks.filter((tr) => tr.kind === 'drum').length + 1}`,
        kind: 'drum',
        device: 'drum.sampler',
        preset: 'builtin:synth-kit',
      }),
    );
  };

  const addSynth = () => {
    mutate((p) =>
      addTrack(p, {
        name: `Synth ${p.tracks.filter((tr) => tr.kind === 'instrument').length + 1}`,
        kind: 'instrument',
        device: 'synth.subtractive',
        preset: 'builtin:warm-keys',
      }),
    );
  };

  return (
    <aside className="track-panel">
      <div className="panel-header sidebar-offset">
        <span className="panel-title">{t('track.panelTitle')}</span>
        <div className="add-track-actions">
          <button className="btn btn-ghost btn-xs" onClick={addDrum} title={t('arrangement.addDrum')}>
            + {t('arrangement.addDrumShort')}
          </button>
          <button className="btn btn-ghost btn-xs" onClick={addSynth} title={t('arrangement.addSynth')}>
            + {t('arrangement.addSynthShort')}
          </button>
        </div>
      </div>

      <div className="track-list">
        {project.tracks.length === 0 && (
          <div className="empty-state small">{t('arrangement.noTracks')}</div>
        )}
        {project.tracks.map((track, index) => {
          const color = TRACK_COLORS[index % TRACK_COLORS.length];
          const preset = resolvePreset(track.instrument.preset, packPresets);
          const selected = track.id === selectedTrackId;
          return (
            <div
              key={track.id}
              className={`track-card ${selected ? 'selected' : ''}`}
              style={{ borderLeftColor: color }}
              onClick={() => selectTrack(track.id)}
            >
              <div className="track-card-top">
                <span className="track-color-dot" style={{ background: color }} />
                <input
                  className="track-name-input"
                  value={track.name}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    mutate((p) => updateTrack(p, track.id, { name: e.target.value }))
                  }
                />
                <button
                  className="icon-btn danger"
                  title={t('track.remove')}
                  onClick={(e) => {
                    e.stopPropagation();
                    mutate((p) => removeTrack(p, track.id));
                  }}
                >
                  ×
                </button>
              </div>

              <div className="track-card-preset">
                <button
                  className="preset-pill"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectTrack(track.id);
                    setModal('library');
                  }}
                  title={t('track.preset')}
                >
                  <span className="preset-pill-label">{t('track.preset')}</span>
                  <span className="preset-pill-name">{preset?.name ?? track.instrument.preset}</span>
                </button>
              </div>

              <div className="track-card-controls">
                <label className="mini-slider" title={t('track.volume')}>
                  <span>Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={track.volume}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      mutate((p) => updateTrack(p, track.id, { volume: Number(e.target.value) }))
                    }
                  />
                </label>
                <label className="mini-slider" title={t('track.pan')}>
                  <span>Pan</span>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.01}
                    value={track.pan}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      mutate((p) => updateTrack(p, track.id, { pan: Number(e.target.value) }))
                    }
                  />
                </label>
                <button
                  className={`mini-toggle ${track.mute ? 'active-danger' : ''}`}
                  title={t('track.mute')}
                  onClick={(e) => {
                    e.stopPropagation();
                    mutate((p) => updateTrack(p, track.id, { mute: !track.mute }));
                  }}
                >
                  M
                </button>
                <button
                  className={`mini-toggle ${track.solo ? 'active-warn' : ''}`}
                  title={t('track.solo')}
                  onClick={(e) => {
                    e.stopPropagation();
                    mutate((p) => updateTrack(p, track.id, { solo: !track.solo }));
                  }}
                >
                  S
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
