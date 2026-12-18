/* Hublot_Cheung */
import { useState } from 'react';
import { effectDevices, getDeviceMeta, mergeParams, type DeviceMeta } from '../core/devices';
import { resolvePreset, type PresetCategory } from '../core/presets';
import { saveUserPreset } from '../core/userPresets';
import { addUserPresetToSnapshot } from '../packs/registry';
import { usePackStore } from '../store/usePackStore';
import {
  addBus,
  addEffect,
  removeBus,
  removeEffect,
  setTrackSend,
  updateBus,
  updateEffect,
  updateMaster,
  updateTrack,
  type EffectTarget,
} from '../core/project';
import type { EffectSlot, ParamValue, Project, Track } from '../core/schema';
import { getRegistry } from '../packs/registry';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';
import { ParamControl } from './ParamControl';

function EffectCard({
  slot,
  target,
  mutate,
}: {
  slot: EffectSlot;
  target: EffectTarget;
  mutate: (updater: (p: Project) => Project) => void;
}) {
  const { t } = useI18n();
  const meta = getDeviceMeta(slot.device);
  return (
    <div className={`fx-card ${slot.bypass ? 'bypassed' : ''}`}>
      <div className="fx-card-head">
        <span className="fx-name">{meta ? t(meta.nameKey) : slot.device}</span>
        <div className="fx-head-actions">
          <button
            className={`mini-toggle ${slot.bypass ? 'active-danger' : ''}`}
            title={t('mixer.bypass')}
            onClick={() =>
              mutate((p) => updateEffect(p, target, slot.id, { bypass: !slot.bypass }))
            }
          >
            ⏻
          </button>
          <button
            className="icon-btn danger"
            title={t('mixer.remove')}
            onClick={() => mutate((p) => removeEffect(p, target, slot.id))}
          >
            ×
          </button>
        </div>
      </div>
      {meta && !slot.bypass && (
        <div className="fx-params">
          {meta.params.map((spec) => (
            <ParamControl
              key={spec.key}
              spec={spec}
              value={mergeParams(slot.device, slot.params)[spec.key]}
              onChange={(value: ParamValue) =>
                mutate((p) =>
                  updateEffect(p, target, slot.id, {
                    params: { ...slot.params, [spec.key]: value },
                  }),
                )
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function EffectAdder({
  target,
  mutate,
}: {
  target: EffectTarget;
  mutate: (updater: (p: Project) => Project) => void;
}) {
  const { t } = useI18n();
  const [device, setDevice] = useState(effectDevices()[0]?.id ?? 'fx.eq3');
  return (
    <div className="fx-adder">
      <select className="input input-sm" value={device} onChange={(e) => setDevice(e.target.value)}>
        {effectDevices().map((meta) => (
          <option key={meta.id} value={meta.id}>
            {t(meta.nameKey)}
          </option>
        ))}
      </select>
      <button
        className="btn btn-ghost btn-xs"
        onClick={() => mutate((p) => addEffect(p, target, device))}
      >
        + {t('mixer.addEffect')}
      </button>
    </div>
  );
}

function ChannelStrip({
  title,
  subtitle,
  volume,
  pan,
  mute,
  solo,
  inserts,
  target,
  project,
  mutate,
  selected,
  onSelect,
  isMaster,
  sends,
  onRemove,
}: {
  title: string;
  subtitle?: string;
  volume: number;
  pan: number;
  mute?: boolean;
  solo?: boolean;
  inserts: EffectSlot[];
  target: EffectTarget;
  project: Project;
  mutate: (updater: (p: Project) => Project) => void;
  selected?: boolean;
  onSelect?: () => void;
  isMaster?: boolean;
  sends?: { busId: string; busName: string; level: number }[];
  onRemove?: () => void;
}) {
  const { t } = useI18n();
  const masterLevel = useAppStore((s) => s.masterLevel);
  const meterPct = Math.max(0, Math.min(100, ((masterLevel + 60) / 60) * 100));

  const setVolume = (value: number) => {
    if (isMaster) mutate((p) => updateMaster(p, { volume: value }));
    else if (target.busId) mutate((p) => updateBus(p, target.busId!, { volume: value }));
    else if (target.trackId) mutate((p) => updateTrack(p, target.trackId!, { volume: value }));
  };

  const setPan = (value: number) => {
    if (target.busId) mutate((p) => updateBus(p, target.busId!, { pan: value }));
    else if (target.trackId) mutate((p) => updateTrack(p, target.trackId!, { pan: value }));
  };

  return (
    <div
      className={`channel-strip ${selected ? 'selected' : ''} ${isMaster ? 'master' : ''} ${
        target.busId ? 'bus' : ''
      }`}
      onClick={onSelect}
    >
      <div className="channel-head">
        <div className="channel-title-row">
          <div className="channel-title">{title}</div>
          {onRemove && (
            <button
              className="icon-btn danger"
              title={t('mixer.remove')}
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
            >
              ×
            </button>
          )}
        </div>
        {subtitle && <div className="channel-subtitle">{subtitle}</div>}
      </div>

      <div className="channel-fader">
        <label className="param-row">
          <span className="param-label">{t('track.volume')}</span>
          <div className="param-slider">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
            <span className="param-value">{volume.toFixed(2)}</span>
          </div>
        </label>
        {!isMaster && (
          <label className="param-row">
            <span className="param-label">{t('track.pan')}</span>
            <div className="param-slider">
              <input
                type="range"
                min={-1}
                max={1}
                step={0.01}
                value={pan}
                onChange={(e) => setPan(Number(e.target.value))}
              />
              <span className="param-value">{pan.toFixed(2)}</span>
            </div>
          </label>
        )}
        {!isMaster && !target.busId && (
          <div className="channel-toggles">
            <button
              className={`mini-toggle ${mute ? 'active-danger' : ''}`}
              title={t('track.mute')}
              onClick={(e) => {
                e.stopPropagation();
                if (target.trackId) mutate((p) => updateTrack(p, target.trackId!, { mute: !mute }));
              }}
            >
              M
            </button>
            <button
              className={`mini-toggle ${solo ? 'active-warn' : ''}`}
              title={t('track.solo')}
              onClick={(e) => {
                e.stopPropagation();
                if (target.trackId) mutate((p) => updateTrack(p, target.trackId!, { solo: !solo }));
              }}
            >
              S
            </button>
          </div>
        )}
        {isMaster && (
          <div className="master-meter-wrap" title={t('mixer.meter')}>
            <div className="master-meter">
              <div className="master-meter-fill" style={{ width: `${meterPct}%` }} />
            </div>
            <span className="muted tiny">
              {Number.isFinite(masterLevel) && masterLevel > -60
                ? `${masterLevel.toFixed(1)} dB`
                : '-∞ dB'}
            </span>
          </div>
        )}
      </div>

      {sends && sends.length > 0 && (
        <div className="channel-sends">
          <div className="inserts-label">{t('mixer.sends')}</div>
          {sends.map((send) => (
            <label key={send.busId} className="param-row">
              <span className="param-label">{send.busName}</span>
              <div className="param-slider">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={send.level}
                  onChange={(e) => {
                    if (target.trackId) {
                      mutate((p) => setTrackSend(p, target.trackId!, send.busId, Number(e.target.value)));
                    }
                  }}
                />
                <span className="param-value">{send.level.toFixed(2)}</span>
              </div>
            </label>
          ))}
        </div>
      )}

      <div className="channel-inserts">
        <div className="inserts-label">{t('track.effects')}</div>
        {inserts.length === 0 && <div className="muted tiny">{t('mixer.noEffects')}</div>}
        {inserts.map((slot) => (
          <EffectCard key={slot.id} slot={slot} target={target} mutate={mutate} />
        ))}
        <EffectAdder target={target} mutate={mutate} />
      </div>
    </div>
  );
}

function InstrumentPanel({
  track,
  mutate,
}: {
  track: Track;
  mutate: (updater: (p: Project) => Project) => void;
}) {
  const { t } = useI18n();
  const showToast = useAppStore((s) => s.showToast);
  const preset = resolvePreset(track.instrument.preset, getRegistry()?.presets ?? []);
  const deviceId = track.instrument.device || preset?.device || 'synth.subtractive';
  const meta: DeviceMeta | undefined = getDeviceMeta(deviceId);
  if (!meta) return null;
  const values = mergeParams(deviceId, { ...(preset?.params ?? {}), ...(track.instrument.params ?? {}) });
  const handleSavePreset = () => {
    const name = window.prompt(t('presets.savePrompt'), preset ? `${preset.name} Custom` : 'My Preset');
    if (!name || !name.trim()) return;
    const saved = saveUserPreset({
      name: name.trim(),
      device: deviceId,
      category: (preset?.category ?? 'other') as PresetCategory,
      params: values,
    });
    addUserPresetToSnapshot(saved);
    usePackStore.getState().refresh();
    showToast(t('presets.saved'), 'success');
  };
  return (
    <div className="instrument-panel">
      <div className="instrument-panel-head">
        <span className="panel-title">{t('track.preset')}</span>
        <span className="badge">{preset?.name ?? track.instrument.preset}</span>
        <span className="muted small">{t(meta.nameKey)}</span>
        <button className="btn btn-ghost btn-xs" onClick={handleSavePreset}>
          + {t('presets.saveAs')}
        </button>
      </div>
      <div className="instrument-params">
        {meta.params.map((spec) => (
          <ParamControl
            key={spec.key}
            spec={spec}
            value={values[spec.key]}
            onChange={(value) =>
              mutate((p) =>
                updateTrack(p, track.id, {
                  instrument: {
                    ...track.instrument,
                    params: { ...(track.instrument.params ?? {}), [spec.key]: value },
                  },
                }),
              )
            }
          />
        ))}
      </div>
    </div>
  );
}

export function Mixer() {
  const { t } = useI18n();
  const project = useProjectStore((s) => s.project);
  const mutate = useProjectStore((s) => s.mutate);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const selectTrack = useProjectStore((s) => s.selectTrack);
  const selectedTrack = project.tracks.find((tr) => tr.id === selectedTrackId) ?? project.tracks[0];

  return (
    <div className="mixer-view">
      <div className="workspace-toolbar">
        <h2 className="workspace-title">{t('mixer.title')}</h2>
        <div className="toolbar-actions">
          <button className="btn btn-ghost btn-xs" onClick={() => mutate((p) => addBus(p))}>
            + {t('mixer.addBus')}
          </button>
          {project.buses.length === 0 && (
            <span className="muted tiny">{t('mixer.noBuses')}</span>
          )}
        </div>
      </div>

      <div className="mixer-scroll">
        <ChannelStrip
          title={t('mixer.master')}
          subtitle={`${project.master.inserts.length} fx`}
          volume={project.master.volume}
          pan={0}
          inserts={project.master.inserts}
          target={{ master: true }}
          project={project}
          mutate={mutate}
          isMaster
        />
        {project.buses.map((bus) => (
          <ChannelStrip
            key={bus.id}
            title={bus.name}
            subtitle={`${t('mixer.bus')} · ${bus.inserts.length} fx`}
            volume={bus.volume}
            pan={bus.pan}
            inserts={bus.inserts}
            target={{ busId: bus.id }}
            project={project}
            mutate={mutate}
            onRemove={() => mutate((p) => removeBus(p, bus.id))}
          />
        ))}
        {project.tracks.map((track) => {
          const preset = resolvePreset(track.instrument.preset, getRegistry()?.presets ?? []);
          const sends = project.buses.map((bus) => ({
            busId: bus.id,
            busName: bus.name,
            level: track.sends.find((send) => send.busId === bus.id)?.level ?? 0,
          }));
          return (
            <ChannelStrip
              key={track.id}
              title={track.name}
              subtitle={preset?.name ?? track.instrument.preset}
              volume={track.volume}
              pan={track.pan}
              mute={track.mute}
              solo={track.solo}
              inserts={track.inserts}
              target={{ trackId: track.id }}
              project={project}
              mutate={mutate}
              selected={track.id === selectedTrackId}
              onSelect={() => selectTrack(track.id)}
              sends={sends}
            />
          );
        })}
      </div>

      {selectedTrack && <InstrumentPanel track={selectedTrack} mutate={mutate} />}
    </div>
  );
}
