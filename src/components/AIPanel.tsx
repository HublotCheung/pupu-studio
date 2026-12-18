/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import { useAgentStore } from '../store/useAgentStore';
import { useAppStore } from '../store/useAppStore';
import { DiffList } from './DiffList';
import { providerSetupIssue } from '../agent/providerPresets';
import { sessionProvider } from '../core/testRoom';

export function AIPanel() {
  const { t } = useI18n();
  const messages = useAgentStore((s) => s.messages);
  const busy = useAgentStore((s) => s.busy);
  const send = useAgentStore((s) => s.send);
  const apply = useAgentStore((s) => s.apply);
  const discard = useAgentStore((s) => s.discard);
  const clear = useAgentStore((s) => s.clear);
  const cancel = useAgentStore((s) => s.cancel);
  const providerConfig = sessionProvider(useAppStore((s) => s.providerConfig));
  const setModal = useAppStore((s) => s.setModal);
  const showToast = useAppStore((s) => s.showToast);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  const issue = providerSetupIssue(providerConfig);
  const submit = (text = input.trim()) => {
    if (!text || busy) return;
    setInput(issue ? text : '');
    void send({ prompt: text });
  };

  const quickPrompts = [t('ai.quick1'), t('ai.quick2'), t('ai.quick3'), t('ai.quick4')];

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div>
          <div className="ai-title-row">
            <h2>{t('ai.title')}</h2>
            <span className={`badge ${issue ? '' : 'success'}`}>
              {issue ? t('setup.unconfigured') : providerConfig.model}
            </span>
          </div>
          <p className="muted small">{t('ai.subtitle')}</p>
        </div>
        <div className="ai-header-actions">
          <button className="btn btn-ghost btn-xs" aria-label={t('setup.configure')} onClick={() => setModal('modelSettings')}>
            ⚙
          </button>
          <button className="btn btn-ghost btn-xs" onClick={clear} disabled={busy || messages.length === 0}>
            {t('ai.clear')}
          </button>
        </div>
      </div>

      <div className="ai-messages" ref={scrollRef}>
        {issue && (
          <div className="model-setup-card">
            <span className="setup-symbol" aria-hidden="true">✦</span>
            <h3>{t('setup.title')}</h3>
            <p>{t(`setup.${issue}`)}</p>
            <div className="settings-actions-row">
              <button className="btn btn-primary btn-sm" onClick={() => setModal('modelSettings')}>{t('setup.configure')}</button>
              {providerConfig.provider === 'mock' && (
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void send({ offlineExample: true })}>
                  {t('setup.example')}
                </button>
              )}
            </div>
          </div>
        )}
        {messages.length === 0 && (
          <div className="ai-welcome">
            <div className="ai-welcome-icon">✦</div>
            <p>{t('ai.welcome')}</p>
            <div className="ai-quick-prompts">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  className="quick-prompt"
                  disabled={busy}
                  onClick={() => submit(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div key={message.id} className={`ai-msg ${message.role} ${message.isError ? 'error' : ''}`}>
            <div className="ai-bubble">
              <div className="ai-msg-content">{message.content}</div>
              {message.diff && message.diff.length > 0 && (
                <div className={`ai-diff-card status-${message.status ?? 'pending'}`}>
                  <div className="ai-diff-head">
                    <span>{t('ai.diffTitle')}</span>
                    <span className="badge">{message.diff.length}</span>
                  </div>
                  <DiffList diff={message.diff} t={t} />
                  {message.status === 'pending' && (
                    <div className="ai-diff-actions">
                      <button
                        className="btn btn-primary btn-xs"
                        onClick={() => {
                          apply(message.id);
                          showToast(t('ai.applied'), 'success');
                        }}
                      >
                        {t('ai.apply')}
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => {
                          discard(message.id);
                          showToast(t('ai.discarded'), 'info');
                        }}
                      >
                        {t('ai.discard')}
                      </button>
                    </div>
                  )}
                  {message.status === 'applied' && (
                    <div className="ai-diff-status success">✓ {t('ai.applied')}</div>
                  )}
                  {message.status === 'discarded' && (
                    <div className="ai-diff-status muted">✕ {t('ai.discarded')}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {busy && (
          <div className="ai-msg assistant">
            <div className="ai-bubble ai-thinking">
              <span className="spinner" /> {t('ai.thinking')}
            </div>
          </div>
        )}
      </div>

      <div className="ai-input-area">
        <textarea
          className="ai-input"
          rows={2}
          placeholder={t('ai.placeholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="ai-input-actions">
          {busy ? (
            <button className="btn btn-ghost btn-sm" onClick={cancel}>
              {t('common.cancel')}
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={() => submit()} disabled={!input.trim()}>
              {t('ai.send')}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
