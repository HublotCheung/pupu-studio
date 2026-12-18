/* Hublot_Cheung */
import { useState } from 'react';
import type { ProviderConfig } from '../agent/types';
import { LOCALES } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';

const PROVIDER_PRESETS: { label: string; baseUrl: string; model: string }[] = [
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'Qwen', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { label: 'Ollama', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' },
];

export function SettingsModal() {
  const { t, locale } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const setLocale = useAppStore((s) => s.setLocale);
  const providerConfig = useAppStore((s) => s.providerConfig);
  const setProviderConfig = useAppStore((s) => s.setProviderConfig);
  const showToast = useAppStore((s) => s.showToast);
  const [draft, setDraft] = useState<ProviderConfig>(providerConfig);

  const handleSave = () => {
    setProviderConfig({
      ...draft,
      baseUrl: draft.baseUrl.trim(),
      model: draft.model.trim(),
      apiKey: draft.apiKey.trim(),
    });
    showToast(t('settings.saved'), 'success');
    setModal(null);
  };

  return (
    <div className="modal-overlay" onClick={() => setModal(null)}>
      <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t('settings.title')}</h2>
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
            <h3>{t('settings.provider')}</h3>
            <div className="provider-options">
              <label className={`provider-option ${draft.provider === 'mock' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="provider"
                  checked={draft.provider === 'mock'}
                  onChange={() => setDraft({ ...draft, provider: 'mock' })}
                />
                <div>
                  <strong>{t('settings.mockProvider')}</strong>
                  <p className="muted small">{t('ai.mock')}</p>
                </div>
              </label>
              <label
                className={`provider-option ${draft.provider === 'openai-compatible' ? 'active' : ''}`}
              >
                <input
                  type="radio"
                  name="provider"
                  checked={draft.provider === 'openai-compatible'}
                  onChange={() => setDraft({ ...draft, provider: 'openai-compatible' })}
                />
                <div>
                  <strong>{t('settings.openaiProvider')}</strong>
                  <p className="muted small">DeepSeek · Qwen · Kimi · OpenAI · Ollama</p>
                </div>
              </label>
            </div>
          </section>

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

          {draft.provider === 'openai-compatible' && (
            <section className="settings-section">
              <div className="provider-presets">
                {PROVIDER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    className="btn btn-ghost btn-xs"
                    onClick={() => setDraft({ ...draft, baseUrl: preset.baseUrl, model: preset.model })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <label className="field">
                <span>{t('settings.baseUrl')}</span>
                <input
                  className="input"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  placeholder="https://api.deepseek.com/v1"
                />
              </label>
              <label className="field">
                <span>{t('settings.apiKey')}</span>
                <input
                  className="input"
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="sk-..."
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span>{t('settings.model')}</span>
                <input
                  className="input"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder="deepseek-chat"
                />
              </label>
              <p className="muted small">{t('settings.apiKeyHint')}</p>
            </section>
          )}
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
