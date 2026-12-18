import { useI18n } from '../i18n/useI18n';
import { createDemoProject, createEmptyProject, createStyleTemplate, STYLE_TEMPLATES } from '../core/templates';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';

export function TemplatesModal() {
  const { t } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const replaceProject = useProjectStore((s) => s.replaceProject);

  const applyTemplate = (factory: () => ReturnType<typeof createEmptyProject>) => {
    if (!window.confirm(t('templates.confirmReplace'))) return;
    replaceProject(factory());
    setModal(null);
  };

  return (
    <div className="modal-overlay" onClick={() => setModal(null)}>
      <div className="modal-card templates-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('templates.title')}</h2>
            <p className="muted small">{t('templates.subtitle')}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.close')}
          </button>
        </div>
        <div className="template-grid">
          <div className="template-card">
            <div className="template-card-head">
              <h3>{t('templates.empty')}</h3>
            </div>
            <p className="muted small">{t('templates.emptyDesc')}</p>
            <button className="btn btn-primary btn-sm" onClick={() => applyTemplate(() => createEmptyProject())}>
              {t('templates.use')}
            </button>
          </div>
          <div className="template-card">
            <div className="template-card-head">
              <h3>{t('templates.demo')}</h3>
            </div>
            <p className="muted small">{t('templates.demoDesc')}</p>
            <button className="btn btn-primary btn-sm" onClick={() => applyTemplate(() => createDemoProject())}>
              {t('templates.use')}
            </button>
          </div>
          {STYLE_TEMPLATES.map((style) => (
            <div key={style.id} className="template-card">
              <div className="template-card-head">
                <h3>{t(style.labelKey)}</h3>
                <span className="badge">{t('templates.bars16')}</span>
              </div>
              <p className="muted small">{t(style.descriptionKey)}</p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => applyTemplate(() => createStyleTemplate(style.id, 16))}
              >
                {t('templates.use')}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
