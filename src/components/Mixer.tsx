import { useState } from 'react';
import { effectDevices, getDeviceMeta, mergeParams, type DeviceMeta } from '../core/devices';
import { resolvePreset } from '../core/presets';
import {
  addEffect,
  removeEffect,
  updateEffect,
  updateMaster,
  updateTrack,
  type EffectTarget,
} from '../core/project';
import type { EffectSlot, ParamValue, Project, Track } from '../core/schema';
import { getRegistry } from '../packs/registry';
import { useI18n } from '../i18n/useI18n';
import { useProjectStore } from '../store/useProjectStore';
import { ParamControl } from './ParamControl';

function EffectCard({
  slot,
  target,
  project,
  mutate,
}: {
  slot: EffectSlot;
  target: EffectTarget;
  project: Project;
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
}) {
  const { t } = useI18n();
  return (
    <div className={`channel-strip ${selected ? 'selected' : ''} ${isMaster ? 'master' : ''}`} onClick={onSelect}>
      <div className="channel-head">
        <div className="channel-title">{title}</div>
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
              onChange={(e) => {
                const value = Number(e.target.value);
                if (isMaster) {
                  mutate((p) => updateMaster(p, { volume: value }));
                } else if (target.trackId) {
                  mutate((p) => updateTrack(p, target.trackId!, { volume: value }));
                }
              }}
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
                onChange={(e) => {
                  const value = Number(e.target.value);
                  if (target.trackId) {
                    mutate((p) => updateTrack(p, target.trackId!, { pan: value }));
                  }
                }}
              />
              <span className="param-value">{pan.toFixed(2)}</span>
            </div>
          </label>
        )}
        {!isMaster && (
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
      </div>

      <div className="channel-inserts">
        <div className="inserts-label">{t('track.effects')}</div>
        {inserts.length === 0 && <div className="muted tiny">{t('mixer.noEffects')}</div>}
        {inserts.map((slot) => (
          <EffectCard key={slot.id} slot={slot} target={target} project={project} mutate={mutate} />
        ))}
        <EffectAdder target={target} mutate={mutate} />
      </div>
    </div>
  );
}

function InstrumentPanel({ track, project, mutate }: { track: Track; project: Project; mutate: (updater: (p: Project) => Project) => void }) {
  const { t } = useI18n();
  const preset = resolvePreset(track.instrument.preset, getRegistry()?.presets ?? []);
  const deviceId = track.instrument.device || preset?.device || 'synth.subtractive';
  const meta: DeviceMeta | undefined = getDeviceMeta(deviceId);
  if (!meta) return null;
  const values = mergeParams(deviceId, { ...(preset?.params ?? {}), ...(track.instrument.params ?? {}) });
  return (
    <div className="instrument-panel">
      <div className="instrument-panel-head">
        <span className="panel-title">{t('track.preset')}</span>
        <span className="badge">{preset?.name ?? track.instrument.preset}</span>
        <span className="muted small">{t(meta.nameKey)}</span>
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
        {project.tracks.map((track) => {
          const preset = resolvePreset(track.instrument.preset, getRegistry()?.presets ?? []);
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
            />
          );
        })}
      </div>

      {selectedTrack && <InstrumentPanel track={selectedTrack} project={project} mutate={mutate} />}
    </div>
  );
}
