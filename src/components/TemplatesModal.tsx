/* Hublot_Cheung */
import { useMemo } from 'react';
import { buildArrangement } from '../core/generators';
import { makeId } from '../core/id';
import { PROJECT_VERSION, type Project } from '../core/schema';
import { createDemoProject, createLofiProject, createEmptyProject, createStyleTemplate, STYLE_TEMPLATES } from '../core/templates';
import {createDaybreak} from '../core/daybreak';
import type { TemplateDef } from '../packs/manifest';
import { getRegistry } from '../packs/registry';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { usePackStore } from '../store/usePackStore';
import { useProjectStore } from '../store/useProjectStore';

export function TemplatesModal() {
  const { t } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const replaceProject = useProjectStore((s) => s.replaceProject);
  const version = usePackStore((s) => s.version);

  const packTemplates = useMemo(() => {
    void version;
    const registry = getRegistry();
    if (!registry) return [];
    return [...registry.templates.values()];
  }, [version]);

  const applyTemplate = (factory: () => Project) => {
    if (!window.confirm(t('templates.confirmReplace'))) return;
    replaceProject(factory());
    setModal(null);
  };

  const applyPackTemplate = (template: TemplateDef) => {
    if (!window.confirm(t('templates.confirmReplace'))) return;
    const result = buildArrangement({
      style: template.style,
      bars: template.bars,
      seed: template.seed,
    });
    const project: Project = {
      id: makeId('proj'),
      name: template.name,
      bpm: template.bpm ?? result.bpm,
      timeSignature: [4, 4],
      key: template.key ?? result.key,
      scale: result.scale,
      lengthBeats: result.lengthBeats,
      tracks: result.tracks,
      buses: [],
      sections: result.sections,
      automation: [],
      master: { volume: 0.85, inserts: [] },
      usedPacks: [],
      version: PROJECT_VERSION,
    };
    replaceProject(project);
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
        <div className="template-scroll">
          <div className="template-grid">
            <div className="template-card">
              <div className="template-card-head">
                <h3>{t('templates.empty')}</h3>
              </div>
              <p className="muted small">{t('templates.emptyDesc')}</p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() =>
                  applyTemplate(() =>
                    createEmptyProject('Untitled', useAppStore.getState().preferences.defaultBpm),
                  )
                }
              >
                {t('templates.use')}
              </button>
            </div>
            <div className="template-card">
              <div className="template-card-head">
                <h3>{t('templates.demo')}</h3>
              </div>
              <p className="muted small">{t('templates.demoDesc')}</p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => applyTemplate(() => createDemoProject())}
              >
                {t('templates.use')}
              </button>
            </div>
            <div className="template-card">
              <h3>Daybreak Arcade</h3><p className="muted small">124 BPM · D</p>
              <button className="btn btn-primary btn-sm" onClick={() => applyTemplate(createDaybreak)}>{t('templates.use')}</button>
            </div><div className="template-card">
              <h3>Lo-fi Demo</h3><p className="muted small">90 BPM · C minor</p>
              <button className="btn btn-primary btn-sm" onClick={() => applyTemplate(createLofiProject)}>{t('templates.use')}</button>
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

          {packTemplates.length > 0 && (
            <>
              <h3 className="template-section-title">
                {t('templates.packTemplates')} ({packTemplates.length})
              </h3>
              <div className="template-grid">
                {packTemplates.map((template) => (
                  <div key={template.id} className="template-card compact">
                    <div className="template-card-head">
                      <h3>{template.name}</h3>
                      <span className="badge">{template.bars} bars</span>
                    </div>
                    <p className="muted small">{t(`styles.${template.style}`)}</p>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => applyPackTemplate(template)}
                    >
                      {t('templates.use')}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
