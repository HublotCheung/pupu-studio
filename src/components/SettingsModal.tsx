/* Hublot_Cheung */
import { useRef, useState } from 'react';
import { PROVIDER_PRESETS, getProviderPreset, type ProviderProtocol } from '../agent/providerPresets';
import type { ProviderConfig } from '../agent/types';
import { LOCALES } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';

function protocolLabel(protocol: ProviderProtocol, t: (key: string) => string): string {
  if (protocol === 'anthropic') return t('settings.protocolAnthropic');
  if (protocol === 'gemini') return t('settings.protocolGemini');
  if (protocol === 'mock') return t('settings.protocolMock');
  return t('settings.protocolOpenAI');
}

export function SettingsModal() {
  const { t, locale } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const setLocale = useAppStore((s) => s.setLocale);
  const providerConfig = useAppStore((s) => s.providerConfig);
  const setProviderConfig = useAppStore((s) => s.setProviderConfig);
  const showToast = useAppStore((s) => s.showToast);
  const [draft, setDraft] = useState<ProviderConfig>({
    provider: providerConfig.provider || 'mock',
    baseUrl: providerConfig.baseUrl ?? '',
    apiKey: providerConfig.apiKey ?? '',
    model: providerConfig.model ?? '',
    proxyUrl: providerConfig.proxyUrl ?? '',
  });
  const importRef = useRef<HTMLInputElement>(null);
  const preset = getProviderPreset(draft.provider) ?? PROVIDER_PRESETS[0];
  const isMock = preset.protocol === 'mock';

  const selectProvider = (id: string) => {
    const nextPreset = getProviderPreset(id);
    if (!nextPreset) return;
    setDraft({
      ...draft,
      provider: nextPreset.id,
      baseUrl: nextPreset.baseUrl,
      model: nextPreset.model,
    });
  };

  const handleSave = () => {
    setProviderConfig({
      provider: draft.provider,
      baseUrl: (draft.baseUrl ?? '').trim(),
      model: (draft.model ?? '').trim(),
      apiKey: (draft.apiKey ?? '').trim(),
      proxyUrl: (draft.proxyUrl ?? '').trim(),
    });
    showToast(t('settings.saved'), 'success');
    setModal(null);
  };

  const handleExportSettings = () => {
    const payload = {
      version: 1,
      watermark: 'Hublot_Cheung',
      locale,
      providerConfig: {
        provider: draft.provider,
        baseUrl: draft.baseUrl,
        model: draft.model,
        proxyUrl: draft.proxyUrl,
      },
      transport: { loop: useAppStore.getState().loop, metronome: useAppStore.getState().metronome },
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
        providerConfig?: Partial<ProviderConfig>;
        transport?: { loop?: boolean; metronome?: boolean };
      };
      const pc = raw.providerConfig ?? {};
      const nextLocale = raw.locale === 'zh-CN' || raw.locale === 'zh-TW' || raw.locale === 'en' ? raw.locale : locale;
      setLocale(nextLocale);
      const imported: ProviderConfig = {
        provider: typeof pc.provider === 'string' ? pc.provider : draft.provider,
        baseUrl: typeof pc.baseUrl === 'string' ? pc.baseUrl : draft.baseUrl,
        model: typeof pc.model === 'string' ? pc.model : draft.model,
        apiKey: draft.apiKey,
        proxyUrl: typeof pc.proxyUrl === 'string' ? pc.proxyUrl : draft.proxyUrl,
      };
      setDraft(imported);
      setProviderConfig(imported);
      if (raw.transport) {
        if (typeof raw.transport.loop === 'boolean') useAppStore.getState().setLoop(raw.transport.loop);
        if (typeof raw.transport.metronome === 'boolean') useAppStore.getState().setMetronome(raw.transport.metronome);
      }
      showToast(t('settings.configImported'), 'success');
    } catch (err) {
      console.error('Settings import failed', err);
      showToast(t('settings.configImportFailed'), 'error');
    }
  };

  return (
    <div className="modal-overlay" onClick={() => setModal(null)}>
      <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('settings.title')}</h2>
            <p className="muted small">{t('settings.provider')} · {protocolLabel(preset.protocol, t)}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.close')}
          </button>
        </div>
        <div className="settings-body">
          <section className="settings-section">
            <h3>{t('settings.language')}</h3>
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
                  <span className="provider-card-name">{item.label}</span>
                  <span className="provider-card-proto">{protocolLabel(item.protocol, t)}</span>
                </button>
              ))}
            </div>
          </section>

          {!isMock && (
            <section className="settings-section">
              <div className="provider-presets">
                {PROVIDER_PRESETS.filter((item) => item.protocol !== 'mock').slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    className="btn btn-ghost btn-xs"
                    onClick={() => selectProvider(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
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
            </section>
          )}

          <section className="settings-section">
            <h3>{t('settings.shortcuts')}</h3>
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

          <section className="settings-section settings-config-actions">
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
          </section>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleSave}>
            {t('settings.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
