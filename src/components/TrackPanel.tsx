/* Hublot_Cheung */
import { useMemo, useState } from 'react';
import { getDeviceMeta } from '../core/devices';
import { BUILTIN_PRESETS, resolvePreset, type Preset, type PresetCategory } from '../core/presets';
import { addTrack, addUsedPacks, packIdOfAsset, removeTrack, setTrackPreset, updateTrack } from '../core/project';
import type { Project, Track } from '../core/schema';
import { getRegistry } from '../packs/registry';
import { useI18n } from '../i18n/useI18n';
import { usePackStore } from '../store/usePackStore';
import { useProjectStore } from '../store/useProjectStore';

export const TRACK_COLORS = ['#8b7cff', '#22d3ee', '#34d399', '#fbbf24', '#f472b6', '#fb923c', '#60a5fa', '#a3e635'];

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
  const packVersion = usePackStore((s) => s.version);
  const [browseTrackId, setBrowseTrackId] = useState<string | null>(null);

  const allPresets = useMemo(() => {
    void packVersion;
    return [...BUILTIN_PRESETS, ...(getRegistry()?.presets ?? [])];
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
          const preset = resolvePreset(track.instrument.preset, getRegistry()?.presets ?? []);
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
                    setBrowseTrackId(track.id);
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

      {browseTrackId && (
        <PresetBrowser
          track={project.tracks.find((tr) => tr.id === browseTrackId) ?? null}
          presets={allPresets}
          onClose={() => setBrowseTrackId(null)}
          onApply={(preset) => {
            mutate((p) => {
              let next = setTrackPreset(p, browseTrackId, preset.device, preset.id);
              const packId = packIdOfAsset(preset.id);
              if (packId) next = addUsedPacks(next, [packId]);
              return next;
            });
            setBrowseTrackId(null);
          }}
        />
      )}
    </aside>
  );
}

function PresetBrowser({
  track,
  presets,
  onClose,
  onApply,
}: {
  track: Track | null;
  presets: Preset[];
  onClose: () => void;
  onApply: (preset: Preset) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | PresetCategory>('all');

  const visible = presets.filter((preset) => {
    if (preset.category === 'fx') return false;
    if (category !== 'all' && preset.category !== category) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      preset.name.toLowerCase().includes(q) ||
      preset.tags.some((tag) => tag.toLowerCase().includes(q)) ||
      preset.category.includes(q)
    );
  });

  const categories: PresetCategory[] = ['bass', 'keys', 'pad', 'lead', 'pluck', 'drums', 'sampler', 'other'];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card preset-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('presets.title')}</h2>
            {track && <p className="muted small">{track.name}</p>}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
        <div className="modal-toolbar">
          <input
            className="input"
            placeholder={t('presets.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <select
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'all' | PresetCategory)}
          >
            <option value="all">{t('presets.all')}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {t(`presetCat.${cat}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="preset-list">
          {visible.length === 0 && <div className="empty-state small">{t('presets.none')}</div>}
          {visible.map((preset) => {
            const meta = getDeviceMeta(preset.device);
            const current = track?.instrument.preset === preset.id;
            return (
              <div key={preset.id} className={`preset-row ${current ? 'current' : ''}`}>
                <div className="preset-row-main">
                  <div className="preset-row-title">
                    <span>{preset.name}</span>
                    {current && <span className="badge">{t('presets.current')}</span>}
                  </div>
                  <div className="preset-row-meta">
                    <span>{meta ? t(meta.nameKey) : preset.device}</span>
                    <span>·</span>
                    <span>{t(`presetCat.${preset.category}`)}</span>
                    {preset.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => onApply(preset)}>
                  {t('presets.apply')}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
