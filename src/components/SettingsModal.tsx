/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import { isOutputSelectionSupported, listAudioOutputs } from '../audio/audioSettings';
import {
  refreshMidiDevices,
  subscribeMidiManager,
  type MidiManagerState,
} from '../audio/midiInput';
import { PROVIDER_PRESETS, defaultProviderConfig,getProviderPreset, providerSetupIssue } from '../agent/providerPresets';
import { testRoomPath } from '../core/testRoom';
import {checkConnection} from '../agent/checkConnection';
import type { ProviderConfig } from '../agent/types';
import {
  ACCENTS,
  LAYOUT_PRESETS,
  MATERIALS,
  sanitizePreferences,
  defaultPreferences,type Preferences,type LayoutPrefs,
  THEMES,
  type AccentId,
  type LayoutPresetId,
  type ThemeId,
} from '../core/preferences';
import { LOCALES,detectLocale } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import {appUrl} from '../core/paths';
import {authorizeRouter} from '../agent/openRouterAuth';
import {relayEligible} from '../agent/webRelay';

type SettingsSection = 'general' | 'appearance' | 'layout' | 'audio' | 'ai' | 'shortcuts' | 'data' | 'room';

const SECTIONS: { id: SettingsSection; labelKey: string; icon: string }[] = [
  { id: 'general', labelKey: 'settings.navGeneral', icon: '◉' },
  { id: 'appearance', labelKey: 'settings.navAppearance', icon: '◐' },
  { id: 'layout', labelKey: 'settings.navLayout', icon: '▦' },
  { id: 'audio', labelKey: 'settings.navAudio', icon: '♪' },
  { id: 'ai', labelKey: 'settings.navAI', icon: '✦' },
  { id: 'shortcuts', labelKey: 'settings.navShortcuts', icon: '⌘' },
  { id: 'data', labelKey: 'settings.navData', icon: '⇩' },
  { id: 'room', labelKey: 'room.title', icon: '◇' },
];

const LAYOUT_PRESET_LABELS: Record<Exclude<LayoutPresetId, 'custom'>, { label: string; desc: string }> = {
  classic: { label: 'settings.layoutPresetClassic', desc: 'settings.layoutPresetClassicDesc' },
  focus: { label: 'settings.layoutPresetFocus', desc: 'settings.layoutPresetFocusDesc' },
  mixer: { label: 'settings.layoutPresetMixer', desc: 'settings.layoutPresetMixerDesc' },
  minimal: { label: 'settings.layoutPresetMinimal', desc: 'settings.layoutPresetMinimalDesc' },
};

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="switch-row">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" />
      </button>
    </label>
  );
}

export function SettingsModal({ initialSection = 'general' }: { initialSection?: SettingsSection }) {
  const { t, locale:activeLocale } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const [locale,setLocale]=useState(activeLocale);
  const providerConfig = useAppStore((s) => s.providerConfig);
  const setProviderConfig = useAppStore((s) => s.setProviderConfig);
  const [preferences,setPreferences]=useState(()=>structuredClone(useAppStore.getState().preferences));
  const [transport,setTransport]=useState(()=>({loop:useAppStore.getState().loop,metronome:useAppStore.getState().metronome}));
  const [tab,setTab]=useState<ReturnType<typeof useAppStore.getState>['activeTab']>();
  const updatePreferences=(patch:Partial<Preferences>)=>setPreferences(p=>({...p,...patch}));
  const updateLayout=(patch:Partial<LayoutPrefs>)=>setPreferences(p=>({...p,layout:{...p.layout,...patch,preset:patch.preset??'custom'}}));
  const applyLayoutPreset=(id:Exclude<LayoutPresetId,'custom'>)=>{const {activeTab,...layout}=LAYOUT_PRESETS[id];updatePreferences({layout});setTab(activeTab);};
  const saveLayout=()=>updatePreferences({savedLayout:{...preferences.layout}});
  const restoreSavedLayout=()=>{if(preferences.savedLayout)updatePreferences({layout:{...preferences.savedLayout}});setTab(undefined);};
  const resetLayout=()=>{updatePreferences({layout:defaultPreferences().layout});setTab('arrangement');};
  const showToast = useAppStore((s) => s.showToast);

  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [draft, setDraft] = useState<ProviderConfig>({
    provider: providerConfig.provider || 'mock',
    baseUrl: providerConfig.baseUrl ?? '',
    apiKey: providerConfig.apiKey ?? '',
    model: providerConfig.model ?? '',
    proxyUrl: providerConfig.proxyUrl ?? '',
    localBridge:providerConfig.localBridge===true,
    routingVersion:2,
    hostedRelay:!!providerConfig.hostedRelay,
  });
  const [outputs, setOutputs] = useState<{ deviceId: string; label: string }[]>([]);
  const [midiState, setMidiState] = useState<MidiManagerState>({ active: false, devices: [], inputCount: 0 });
  const importRef = useRef<HTMLInputElement>(null);
  const layout = preferences.layout;
  const preset = getProviderPreset(draft.provider) ?? PROVIDER_PRESETS[0];
  const isWeb=preset.id==='quick'||preset.id==='browser';
  const isMock = preset.protocol === 'mock'||isWeb;
  const auth=useRef<AbortController|null>(null),[authorizing,setAuthorizing]=useState(false);
  useEffect(()=>{return()=>{auth.current?.abort();};},[draft.provider,draft.baseUrl,section]);
  const connectRouter=async()=>{
    const c=new AbortController();auth.current=c;setAuthorizing(true);
    try{const apiKey=await authorizeRouter(c.signal);if(!c.signal.aborted){setDraft(d=>({...d,apiKey,localBridge:false,proxyUrl:''}));showToast(t('web.authOk'),'info');}}
    catch(e){if(!c.signal.aborted)showToast(t(e instanceof Error&&e.message==='web.popup'?'web.popup':'web.authFail'),'error');}
    finally{if(auth.current===c){auth.current=null;setAuthorizing(false);}}
  };
  const outputSupported = isOutputSelectionSupported();
  const probe=useRef<AbortController|null>(null),[probeText,setProbeText]=useState(''),[probing,setProbing]=useState(false);
  useEffect(()=>{setProbeText('');setProbing(false);return()=>{probe.current?.abort();probe.current=null;};},[draft.provider,draft.model,draft.baseUrl,draft.apiKey,draft.proxyUrl,draft.localBridge,draft.hostedRelay]);
  useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setModal(null);}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[setModal]);
  const testModel=async()=>{
    const c=new AbortController();probe.current=c;setProbing(true);setProbeText('');
    try{await checkConnection(draft,locale,c.signal);if(!c.signal.aborted)setProbeText(t('chat.checkOk'));}
    catch(e){if(!c.signal.aborted)setProbeText(e instanceof Error?e.message:t('chat.service'));}
    finally{if(!c.signal.aborted)setProbing(false);}
  };

  useEffect(() => subscribeMidiManager(setMidiState), []);

  useEffect(() => {
    void listAudioOutputs().then(setOutputs);
  }, [section]);

  const selectProvider = (id: string) => {
    const nextPreset = getProviderPreset(id);
    if (!nextPreset) return;
    setDraft({
      ...draft,
      provider: nextPreset.id,
      apiKey: nextPreset.id === draft.provider ? draft.apiKey : '',
      proxyUrl: nextPreset.id === draft.provider ? draft.proxyUrl : '',
      localBridge:nextPreset.id===draft.provider&&!!draft.localBridge,
      hostedRelay:nextPreset.id===draft.provider&&!!draft.hostedRelay,
      baseUrl: nextPreset.baseUrl,
      model: nextPreset.model,
    });
  };

  const handleSaveAI = () => {
    const app=useAppStore.getState();
    app.setPreferences(sanitizePreferences(preferences));app.setLocale(locale);
    if(tab)app.setActiveTab(tab);
    app.setLoop(transport.loop);app.setMetronome(transport.metronome);
    setProviderConfig({
      provider: draft.provider,
      baseUrl: (draft.baseUrl ?? '').trim(),
      model: (draft.model ?? '').trim(),
      apiKey: (draft.apiKey ?? '').trim(),
      proxyUrl: (draft.proxyUrl ?? '').trim(),
      localBridge:draft.localBridge===true,
      routingVersion:2,
      hostedRelay:!!draft.hostedRelay&&relayEligible(draft),
    });
    showToast(t('settings.saved'), 'success');
    setModal(null);
  };

  const handleExportSettings = () => {
    const payload = {
      version: 2,
      watermark: 'Hublot_Cheung',
      locale,
      preferences,
      providerConfig: {
        provider: draft.provider,
        baseUrl: draft.baseUrl,
        model: draft.model,
        proxyUrl: draft.proxyUrl,
        localBridge:draft.localBridge===true,
        routingVersion:2,
      },
      transport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pupu-studio-settings.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(t('settings.configExported'), 'success');
  };

  const handleImportSettings = async (file: File) => {
    try {
      const raw = JSON.parse(await file.text()) as {
        locale?: string;
        preferences?: unknown;
        providerConfig?: Partial<ProviderConfig>;
        transport?: { loop?: boolean; metronome?: boolean };
      };
      const nextLocale =
        raw.locale === 'zh-CN' || raw.locale === 'zh-TW' || raw.locale === 'en' ? raw.locale : locale;
      setLocale(nextLocale);
      if (raw.preferences) {
        setPreferences(sanitizePreferences(raw.preferences));setTab(undefined);
      }
      const pc = raw.providerConfig ?? {};
      const imported: ProviderConfig = {
        provider: typeof pc.provider === 'string' ? pc.provider : draft.provider,
        baseUrl: typeof pc.baseUrl === 'string' ? pc.baseUrl : draft.baseUrl,
        model: typeof pc.model === 'string' ? pc.model : draft.model,
        apiKey: pc.provider === draft.provider && pc.baseUrl === draft.baseUrl ? draft.apiKey : '',
        proxyUrl: typeof pc.proxyUrl === 'string' ? pc.proxyUrl : draft.proxyUrl,
        localBridge:pc.routingVersion===2&&pc.localBridge===true,routingVersion:2,
      };
      setDraft(imported);
      if (raw.transport) {
        setTransport({loop:raw.transport.loop??transport.loop,metronome:raw.transport.metronome??transport.metronome});
      }
      showToast(t('space.pending'), 'info');
    } catch (err) {
      console.error('Settings import failed', err);
      showToast(t('settings.configImportFailed'), 'error');
    }
  };

  const handleResetAll = () => {
    if (!window.confirm(t('settings.resetConfirm'))) return;
    setPreferences(defaultPreferences());setLocale(detectLocale());setTab('arrangement');setTransport({loop:true,metronome:false});
    const defaults = defaultProviderConfig();
    setDraft(defaults);
    showToast(t('space.pending'), 'info');
  };

  const handleMidiEnable = (enabled: boolean) => {
    updatePreferences({ midi: { ...preferences.midi, enabled } });
  };

  return (
    <div className="modal-overlay" onClick={() => setModal(null)}>
      <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('settings.title')}</h2>
            <p className="muted small">
              {t(SECTIONS.find((item) => item.id === section)!.labelKey)}
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.close')}
          </button>
        </div>

        <div className="settings-layout">
          <nav className="settings-nav" aria-label={t('settings.title')}>
            {SECTIONS.map((item) => (
              <button
                key={item.id}
                className={`settings-nav-item ${section === item.id ? 'active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                <span className="settings-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {t(item.labelKey)}
              </button>
            ))}
          </nav>

          <div className="settings-pane">
            {section === 'general' && (
              <>
                <section className="settings-section">
                  <h3>{t('settings.languageRegion')}</h3>
                  <label className="setting-row">
                    <span>{t('settings.language')}</span>
                    <select
                      className="input"
                      value={locale}
                      onChange={(e) => setLocale(e.target.value as typeof locale)}
                    >
                      {LOCALES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="setting-row">
                    <span>{t('settings.region')}</span>
                    <select
                      className="input"
                      value={preferences.region}
                      onChange={(e) => updatePreferences({ region: e.target.value })}
                    >
                      <option value="auto">{t('settings.regionAuto')}</option>
                      <option value="zh-CN">中国大陆 · zh-CN</option>
                      <option value="zh-TW">台灣 · zh-TW</option>
                      <option value="en-US">United States · en-US</option>
                      <option value="en-GB">United Kingdom · en-GB</option>
                      <option value="ja-JP">日本 · ja-JP</option>
                    </select>
                  </label>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.autosave')}</h3>
                  <label className="setting-row">
                    <span>{t('settings.autosave')}</span>
                    <select
                      className="input"
                      value={preferences.autosaveIntervalSec}
                      onChange={(e) => updatePreferences({ autosaveIntervalSec: Number(e.target.value) })}
                    >
                      <option value={0}>{t('settings.autosaveImmediate')}</option>
                      {[5, 15, 30, 60].map((sec) => (
                        <option key={sec} value={sec}>
                          {t('settings.seconds', { n: sec })}
                        </option>
                      ))}
                    </select>
                  </label>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.defaultBpm')} / {t('settings.defaultQuantize')}</h3>
                  <label className="setting-row">
                    <span>{t('settings.defaultBpm')}</span>
                    <input
                      className="input setting-number"
                      type="number"
                      min={40}
                      max={240}
                      value={preferences.defaultBpm}
                      onChange={(e) => {
                        const value = Number(e.target.value);
                        if (Number.isFinite(value)) {
                          updatePreferences({ defaultBpm: Math.min(240, Math.max(40, Math.round(value))) });
                        }
                      }}
                    />
                  </label>
                  <label className="setting-row">
                    <span>{t('settings.defaultQuantize')}</span>
                    <select
                      className="input"
                      value={String(preferences.quantize)}
                      onChange={(e) => updatePreferences({ quantize: Number(e.target.value) })}
                    >
                      <option value="0.25">{t('settings.quantizeQuarter')}</option>
                      <option value="0.5">{t('settings.quantizeEighth')}</option>
                      <option value="1">{t('settings.quantizeWhole')}</option>
                    </select>
                  </label>
                </section>
              </>
            )}

            {section === 'appearance' && (
              <>
                <section className="settings-section">
                  <h3>{t('material.title')}</h3>
                  <p className="muted small settings-desc">{t('material.help')}</p>
                  <div className="material-grid">
                    {MATERIALS.map((id) => (
                      <button key={id} className="material-card" aria-pressed={preferences.material === id}
                        onClick={() => updatePreferences({ material: id })}>
                        <span className={`material-sample sample-${id}`} aria-hidden="true"><i /></span>
                        <span>{t(`material.${id}`)}</span>
                      </button>
                    ))}
                  </div>
                </section>
                <section className="settings-section">
                  <h3>{t('settings.theme')}</h3>
                  <p className="muted small settings-desc">{t('settings.themeSubtitle')}</p>
                  <div className="theme-grid">
                    {THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        className={`theme-card ${preferences.theme === theme.id ? 'active' : ''}`}
                        onClick={() => updatePreferences({ theme: theme.id as ThemeId })}
                      >
                        <span
                          className="theme-preview"
                          style={{ background: theme.preview.bg }}
                        >
                          <span
                            className="theme-preview-panel"
                            style={{ background: theme.preview.surface, borderColor: theme.preview.muted }}
                          >
                            <span className="theme-preview-dot" style={{ background: theme.preview.accent }} />
                            <span className="theme-preview-line" style={{ background: theme.preview.muted }} />
                          </span>
                          <span className="theme-preview-text" style={{ background: theme.preview.text }} />
                        </span>
                        <span className="theme-card-name">{t(`themes.${theme.id}`)}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.accent')}</h3>
                  <div className="accent-row">
                    {ACCENTS.map((accent) => (
                      <button
                        key={accent.id}
                        className={`accent-swatch ${preferences.accent === accent.id ? 'active' : ''}`}
                        onClick={() => updatePreferences({ accent: accent.id as AccentId })}
                        title={t(`accents.${accent.id}`)}
                      >
                        <span
                          className="accent-dot"
                          style={{
                            background:
                              accent.id === 'theme'
                                ? 'conic-gradient(#0071e3, #6d5ce7, #34c759, #ff9f0a, #c2185b, #0071e3)'
                                : accent.color,
                          }}
                        />
                        <span className="accent-label">{t(`accents.${accent.id}`)}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.motion')}</h3>
                  <div className="segmented">
                    {(['system', 'full', 'reduced'] as const).map((value) => (
                      <button
                        key={value}
                        className={`segmented-btn ${preferences.motion === value ? 'active' : ''}`}
                        onClick={() => updatePreferences({ motion: value })}
                      >
                        {t(
                          value === 'system'
                            ? 'settings.motionSystem'
                            : value === 'full'
                              ? 'settings.motionFull'
                              : 'settings.motionReduced',
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {section === 'layout' && (
              <>
                <section className="settings-section">
                  <h3>{t('settings.layoutPresets')}</h3>
                  <div className="layout-preset-grid">
                    {(Object.keys(LAYOUT_PRESETS) as Exclude<LayoutPresetId, 'custom'>[]).map((id) => {
                      const info = LAYOUT_PRESET_LABELS[id];
                      const active = layout.preset === id;
                      return (
                        <button
                          key={id}
                          className={`layout-preset-card ${active ? 'active' : ''}`}
                          onClick={() => applyLayoutPreset(id)}
                        >
                          <span className={`layout-diagram layout-diagram-${id}`} aria-hidden="true">
                            <span className="ld-track" />
                            <span className="ld-main" />
                            <span className="ld-ai" />
                          </span>
                          <span className="layout-preset-name">{t(info.label)}</span>
                          <span className="layout-preset-desc">{t(info.desc)}</span>
                        </button>
                      );
                    })}
                  </div>
                  {layout.preset === 'custom' && <span className="badge">{t('settings.layoutCustom')}</span>}
                </section>

                <section className="settings-section">
                  <h3>{t('settings.panels')}</h3>
                  <div className="switch-group">
                    <Switch
                      label={t('settings.showTrackPanel')}
                      checked={layout.showTrackPanel}
                      onChange={(value) => updateLayout({ showTrackPanel: value })}
                    />
                    <Switch
                      label={t('settings.showAiPanel')}
                      checked={layout.showAiPanel}
                      onChange={(value) => updateLayout({ showAiPanel: value })}
                    />
                    <Switch
                      label={t('settings.showTransport')}
                      checked={layout.showTransport}
                      onChange={(value) => updateLayout({ showTransport: value })}
                    />
                  </div>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.aiPanelSide')}</h3>
                  <div className="segmented">
                    <button
                      className={`segmented-btn ${layout.aiPanelSide === 'right' ? 'active' : ''}`}
                      onClick={() => updateLayout({ aiPanelSide: 'right' })}
                    >
                      {t('settings.sideRight')}
                    </button>
                    <button
                      className={`segmented-btn ${layout.aiPanelSide === 'left' ? 'active' : ''}`}
                      onClick={() => updateLayout({ aiPanelSide: 'left' })}
                    >
                      {t('settings.sideLeft')}
                    </button>
                  </div>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.trackPanelWidth')} / {t('settings.aiPanelWidth')}</h3>
                  <label className="setting-row">
                    <span>{t('settings.trackPanelWidth')}</span>
                    <div className="setting-slider">
                      <input
                        type="range"
                        min={200}
                        max={340}
                        step={4}
                        value={layout.trackPanelWidth}
                        onChange={(e) => updateLayout({ trackPanelWidth: Number(e.target.value) })}
                      />
                      <span className="mono small">{layout.trackPanelWidth}px</span>
                    </div>
                  </label>
                  <label className="setting-row">
                    <span>{t('settings.aiPanelWidth')}</span>
                    <div className="setting-slider">
                      <input
                        type="range"
                        min={280}
                        max={460}
                        step={4}
                        value={layout.aiPanelWidth}
                        onChange={(e) => updateLayout({ aiPanelWidth: Number(e.target.value) })}
                      />
                      <span className="mono small">{layout.aiPanelWidth}px</span>
                    </div>
                  </label>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.density')}</h3>
                  <div className="segmented">
                    <button
                      className={`segmented-btn ${layout.density === 'comfortable' ? 'active' : ''}`}
                      onClick={() => updateLayout({ density: 'comfortable' })}
                    >
                      {t('settings.densityComfortable')}
                    </button>
                    <button
                      className={`segmented-btn ${layout.density === 'compact' ? 'active' : ''}`}
                      onClick={() => updateLayout({ density: 'compact' })}
                    >
                      {t('settings.densityCompact')}
                    </button>
                  </div>
                </section>

                <section className="settings-section settings-actions-row">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      saveLayout();
                      showToast(t('space.pending'), 'info');
                    }}
                  >
                    {t('settings.layoutSave')}
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={!preferences.savedLayout}
                    onClick={() => restoreSavedLayout()}
                    title={preferences.savedLayout ? undefined : t('settings.layoutNoSaved')}
                  >
                    {t('settings.layoutRestore')}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => resetLayout()}>
                    {t('settings.layoutReset')}
                  </button>
                </section>
              </>
            )}

            {section === 'audio' && (
              <>
                <section className="settings-section">
                  <h3>{t('settings.audioOutput')}</h3>
                  {!outputSupported && <p className="muted small settings-desc">{t('settings.audioOutputUnsupported')}</p>}
                  <label className="setting-row">
                    <span>{t('settings.audioOutput')}</span>
                    <select
                      className="input"
                      value={preferences.audio.outputDeviceId}
                      disabled={!outputSupported}
                      onChange={(e) =>
                        updatePreferences({
                          audio: { ...preferences.audio, outputDeviceId: e.target.value },
                        })
                      }
                    >
                      <option value="">{t('settings.audioOutputDefault')}</option>
                      {outputs.map((output) => (
                        <option key={output.deviceId} value={output.deviceId}>
                          {output.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="setting-row">
                    <span>{t('settings.bufferSize')}</span>
                    <select
                      className="input"
                      value={preferences.audio.bufferSize}
                      onChange={(e) =>
                        updatePreferences({
                          audio: { ...preferences.audio, bufferSize: Number(e.target.value) },
                        })
                      }
                    >
                      {[128, 256, 512, 1024, 2048].map((size) => (
                        <option key={size} value={size}>
                          {size} samples
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="muted small settings-desc">{t('settings.bufferHint')}</p>
                  <div className="setting-row">
                    <span>{t('settings.latencyHint')}</span>
                    <div className="segmented">
                      {(['interactive', 'balanced', 'playback'] as const).map((value) => (
                        <button
                          key={value}
                          className={`segmented-btn ${preferences.audio.latencyHint === value ? 'active' : ''}`}
                          onClick={() =>
                            updatePreferences({
                              audio: { ...preferences.audio, latencyHint: value },
                            })
                          }
                        >
                          {t(
                            value === 'interactive'
                              ? 'settings.latencyInteractive'
                              : value === 'balanced'
                                ? 'settings.latencyBalanced'
                                : 'settings.latencyPlayback',
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="settings-section">
                  <h3>{t('settings.midiSection')}</h3>
                  <Switch
                    label={t('settings.midiEnable')}
                    checked={preferences.midi.enabled}
                    onChange={handleMidiEnable}
                  />
                  <label className="setting-row">
                    <span>{t('settings.midiDevice')}</span>
                    <select
                      className="input"
                      value={preferences.midi.inputId}
                      onChange={(e) =>
                        updatePreferences({
                          midi: { ...preferences.midi, inputId: e.target.value },
                        })
                      }
                    >
                      <option value="all">{t('settings.midiAllDevices')}</option>
                      {midiState.devices.map((device) => (
                        <option key={device.id} value={device.id}>
                          {device.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="setting-row">
                    <span>{t('settings.midiChannel')}</span>
                    <select
                      className="input"
                      value={String(preferences.midi.channel)}
                      onChange={(e) =>
                        updatePreferences({
                          midi: {
                            ...preferences.midi,
                            channel: e.target.value === 'all' ? 'all' : Number(e.target.value),
                          },
                        })
                      }
                    >
                      <option value="all">{t('settings.midiAllChannels')}</option>
                      {Array.from({ length: 16 }, (_, i) => i + 1).map((channel) => (
                        <option key={channel} value={channel}>
                          {channel}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="settings-actions-row">
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        void refreshMidiDevices()
                          .then(() => showToast(t('settings.midiRefresh'), 'info'))
                          .catch(() => showToast(t('settings.midiUnsupported'), 'error'));
                      }}
                    >
                      {t('settings.midiRefresh')}
                    </button>
                    {midiState.active && (
                      <span className="badge success">
                        {t('transport.midiActive', { count: midiState.inputCount })}
                      </span>
                    )}
                  </div>
                  <p className="muted small settings-desc">{t('settings.midiHint')}</p>
                </section>
              </>
            )}

            {section === 'ai' && (
              <>
                <section className="settings-section">
                  <h3>{t('setup.configure')}</h3>
                  <p className="settings-desc" role="status">{t(isWeb?'web.'+preset.id+'Hint':`setup.${providerSetupIssue(draft) ?? 'ready'}`)}</p>
                  <label className="reminder-choice"><input type="checkbox" checked={preferences.hideModelReminder}
                    onChange={(e) => updatePreferences({ hideModelReminder: e.target.checked })} />{t('setup.hide')}</label>
                </section>
                <section className="settings-section">
                  <h3>{t('settings.providers')}</h3>
                  <div className="provider-grid">
                    {PROVIDER_PRESETS.map((item) => (
                      <button
                        key={item.id}
                        className={`provider-card ${draft.provider === item.id ? 'active' : ''}`}
                        onClick={() => selectProvider(item.id)}
                      >
                        <span className="provider-card-name">{item.id==='quick'||item.id==='browser'?t('web.'+item.id):item.label}</span>
                      </button>
                    ))}
                  </div>
                </section>

                {!isMock && (
                  <section className="settings-section">
                    {draft.provider==='openrouter'&&draft.baseUrl.trim()===preset.baseUrl&&<div className="link-guide">
                      <p>{t('web.cloudHint')}</p><button className="btn btn-primary btn-sm" disabled={authorizing} onClick={()=>void connectRouter()}>{t('web.authorize')}</button>
                      {authorizing&&<button className="btn btn-ghost btn-sm" onClick={()=>auth.current?.abort()}>{t('common.cancel')}</button>}
                    </div>}
                    <label className="field">
                      <span>{t('settings.baseUrl')}</span>
                      <input
                        className="input"
                        value={draft.baseUrl}
                        onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                        placeholder={preset.baseUrl || 'https://api.openai.com/v1'}
                      />
                    </label>
                    <label className="field">
                      <span>
                        {preset.keyOptional ? t('settings.apiKeyOptional') : t('settings.apiKey')}
                      </span>
                      <input
                        className="input"
                        type="password"
                        value={draft.apiKey}
                        onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                        placeholder={preset.keyOptional ? 'optional' : 'sk-...'}
                        autoComplete="off"
                      />
                    </label>
                    <label className="field">
                      <span>{t('settings.model')}</span>
                      <input
                        className="input"
                        value={draft.model}
                        onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                        placeholder={t('settings.modelPlaceholder')}
                      />
                    </label>
                    <label className="field">
                      <span>{t('settings.proxyUrl')}</span>
                      <input
                        className="input"
                        value={draft.proxyUrl ?? ''}
                        onChange={(e) => setDraft({ ...draft, proxyUrl: e.target.value })}
                        placeholder="http://localhost:8787/api/proxy"
                      />
                    </label>
                    <p className="muted small">{t('settings.apiKeyHint')}</p>
                    <p className="muted small">{t('settings.proxyHint')}</p>
                    <div className="link-guide">
                      {relayEligible(draft)&&<><Switch label={t('web.relay')} checked={!!draft.hostedRelay} onChange={v=>setDraft({...draft,hostedRelay:v,localBridge:false})}/><p>{t('web.relayHint')}</p></>}
                      <details><summary>{t('web.advanced')}</summary><Switch label={t('space.bridge')} checked={!!draft.localBridge} onChange={v=>setDraft({...draft,localBridge:v,hostedRelay:false,...(v?{proxyUrl:''}:{})})}/>
                      <p>{t(draft.proxyUrl?'space.proxyPriority':document.querySelector('meta[name=pupu-model-bridge]')?'space.sameOrigin':'space.routeHint')}</p>
                      <details open={draft.localBridge||!!probeText}><summary>{t('space.guide')}</summary>
                        <ol><li><a href={appUrl('connect/pupu-bridge.mjs')} download="pupu-bridge.mjs">{t('space.download')}</a> · Node.js 22+</li>
                        <li><code>node pupu-bridge.mjs</code></li>
                        <li>{t('space.bridgeSteps')} <a href="http://127.0.0.1:8788/pupu-studio/" target="_blank" rel="noreferrer">127.0.0.1:8788</a></li></ol>
                      </details></details>
                    </div>
                    <button className="btn btn-ghost btn-sm" disabled={probing||!!providerSetupIssue(draft)} onClick={()=>void testModel()}>{t(probing?'ai.thinking':'chat.check')}</button>
                    {probeText&&<p role="status">{probeText}</p>}
                  </section>
                )}
              </>
            )}

            {section === 'room' && (
              <section className="settings-section">
                <h3>{t('room.title')}</h3>
                <p>{t(testRoomPath() ? 'room.hosted' : 'room.unavailable')}</p>
                {testRoomPath() && <a className="btn btn-primary" href={testRoomPath()!}>{t('room.enter')}</a>}
              </section>
            )}
            {section === 'shortcuts' && (
              <section className="settings-section">
                <h3>{t('settings.shortcuts')}</h3>
                <Switch
                  label={t('settings.shortcutsEnabled')}
                  checked={preferences.shortcutsEnabled}
                  onChange={(value) => updatePreferences({ shortcutsEnabled: value })}
                />
                <p className="muted small settings-desc">{t('settings.shortcutsHint')}</p>
                <ul className="shortcut-list">
                  <li>
                    <kbd>Space</kbd>
                    <span>{t('settings.shortcutSpace')}</span>
                  </li>
                  <li>
                    <kbd>Ctrl/⌘ + Z</kbd>
                    <span>{t('settings.shortcutUndo')}</span>
                  </li>
                  <li>
                    <kbd>Shift + Ctrl/⌘ + Z</kbd>
                    <span>{t('settings.shortcutRedo')}</span>
                  </li>
                  <li>
                    <kbd>Ctrl/⌘ + K</kbd>
                    <span>{t('settings.shortcutPalette')}</span>
                  </li>
                </ul>
              </section>
            )}

            {section === 'data' && (
              <>
                <section className="settings-section">
                  <h3>{t('settings.dataSection')}</h3>
                  <p className="muted small settings-desc">{t('settings.dataHint')}</p>
                  <div className="settings-actions-row">
                    <button className="btn btn-ghost btn-sm" onClick={handleExportSettings}>
                      {t('settings.exportConfig')}
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => importRef.current?.click()}>
                      {t('settings.importConfig')}
                    </button>
                    <input
                      ref={importRef}
                      type="file"
                      accept=".json,application/json"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportSettings(file);
                        e.target.value = '';
                      }}
                    />
                    <button className="btn btn-ghost btn-sm danger-text" onClick={handleResetAll}>
                      {t('settings.resetAll')}
                    </button>
                  </div>
                </section>

                <section className="settings-section about-card">
                  <div className="about-mark">P</div>
                  <div>
                    <h3>Pupu Studio</h3>
                    <p className="muted small">
                      {t('settings.version')} 1.1.0 · {t('app.tagline')}
                    </p>
                    <p className="small about-text">{t('settings.aboutText')}</p>
                    <p className="muted tiny">© 2026 Hublot_Cheung · Attribution mark: Hublot_Cheung</p>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <small className="muted">{t('space.pending')}</small>
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleSaveAI}>
            {t('settings.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
