/* Hublot_Cheung */
import { useEffect, useRef } from 'react';
import { providerSetupIssue } from '../agent/providerPresets';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';

export function ModelReminder() {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const issue = providerSetupIssue(useAppStore((s) => s.providerConfig));
  const hide = useAppStore((s) => s.preferences.hideModelReminder);
  const update = useAppStore((s) => s.updatePreferences);
  const setModal = useAppStore((s) => s.setModal);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="model-reminder" ref={ref} aria-labelledby="model-title" aria-describedby="model-help"
      onCancel={(e) => { e.preventDefault(); setModal(null); }}>
      <span className="setup-symbol" aria-hidden="true">✦</span>
      <h2 id="model-title">{t('setup.title')}</h2>
      <p id="model-help">{t(`setup.${issue ?? 'provider'}`)} {t('setup.startHelp')}</p>
      <label className="reminder-choice"><input type="checkbox" checked={hide}
        onChange={(e) => update({ hideModelReminder: e.target.checked })} />{t('setup.hide')}</label>
      <div className="settings-actions-row">
        <button className="btn btn-ghost" onClick={() => setModal(null)}>{t('setup.explore')}</button>
        <button className="btn btn-primary" autoFocus onClick={() => setModal('modelSettings')}>{t('setup.configure')}</button>
      </div>
    </dialog>
  );
}
