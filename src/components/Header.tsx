/* Hublot_Cheung */
import { useRef, useState } from 'react';
import {
  downloadMidi,
  downloadMp3,
  downloadProjectJson,
  downloadStemsZip,
  downloadWav,
} from '../audio/export';
import {importProjectFile} from '../core/projectBundle';
import { updateProjectMeta } from '../core/project';
import { createEmptyProject } from '../core/templates';
import { LOCALES } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';

export function Header({ aiOpen, onToggleAi,onGuide }: { aiOpen: boolean; onToggleAi: () => void;onGuide:()=>void }) {
  const { t, locale } = useI18n();
  const project = useProjectStore((s) => s.project);
  const pastCount = useProjectStore((s) => s.past.length);
  const futureCount = useProjectStore((s) => s.future.length);
  const mutate = useProjectStore((s) => s.mutate);
  const replaceProject = useProjectStore((s) => s.replaceProject);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const setLocale = useAppStore((s) => s.setLocale);
  const setModal = useAppStore((s) => s.setModal);
  const showToast = useAppStore((s) => s.showToast);

  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const handleNew = () => {
    if (!window.confirm(t('templates.confirmReplace'))) return;
    replaceProject(createEmptyProject('Untitled', useAppStore.getState().preferences.defaultBpm));
  };

  const handleImport = async (file: File) => {
    try {
      replaceProject(await importProjectFile(file),{pushHistory:false});
      showToast(t('toast.projectImported'), 'success');
    } catch {
      showToast(t('toast.importFailed'), 'error');
    }
  };

  const handleExportWav = async () => {
    setExportOpen(false);
    setExporting(true);
    try {
      await downloadWav(project);
      showToast(t('toast.exported'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('toast.exportFailed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportMp3 = async () => {
    setExportOpen(false);
    setExporting(true);
    try {
      await downloadMp3(project);
      showToast(t('toast.mp3Exported'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('toast.exportFailed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportStems = async () => {
    setExportOpen(false);
    setExporting(true);
    try {
      await downloadStemsZip(project);
      showToast(t('toast.stemsExported'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('toast.exportFailed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportMidi = () => {
    setExportOpen(false);
    try {
      downloadMidi(project);
      showToast(t('toast.exported'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('toast.exportFailed'), 'error');
    }
  };

  const handleExportProject = () => {
    setExportOpen(false);
    downloadProjectJson(project);
    showToast(t('toast.projectExported'), 'success');
  };

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-text">
          <span className="brand-name">{t('desk.studio')}</span>
        </div>
      </div>

      <div className="project-name-wrap">
        <input
          className="input project-name-input"
          value={project.name}
          aria-label={t('header.projectName')}
          onChange={(e) => mutate((p) => updateProjectMeta(p, { name: e.target.value }))}
          spellCheck={false}
        />
        <span className="autosave-badge">● {t('header.saved')}</span>
      </div>

      <div className="header-actions">
        <details className="studio-menu"><summary className="btn btn-ghost btn-sm">{t('desk.more')} ▾</summary><div className="dropdown-menu" onClick={e=>{const d=e.currentTarget.closest('details');if(d)d.open=false;}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>setModal('projects')}>{t('space.projects')}</button>
        <button className="btn btn-ghost btn-sm" onClick={handleNew}>
          {t('header.new')}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setModal('templates')}>
          {t('header.templates')}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={onGuide}>{t('onboarding.title')}</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>setModal('packs')}>{t('header.packs')}</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>setModal('library')}>{t('header.library')}</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>setModal('settings')}>{t('header.settings')}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setModal('credits')}>{t('header.credits')}</button>
        </div></details>

        <div className="divider-v" />

        <button className="btn btn-icon" disabled={pastCount === 0} onClick={undo} title={t('header.undo')}>
          ↶
        </button>
        <button className="btn btn-icon" disabled={futureCount === 0} onClick={redo} title={t('header.redo')}>
          ↷
        </button>

        <div className="divider-v" />

        <button className="btn btn-ghost btn-sm" onClick={() => importRef.current?.click()}>
          {t('header.import')}
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,.zip"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImport(file);
            e.target.value = '';
          }}
        />

        <div className="dropdown">
          <button
            className="btn btn-ghost btn-sm"
            disabled={exporting}
            onClick={() => setExportOpen((v) => !v)}
          >
            {exporting ? t('common.loading') : t('header.exportProject')} ▾
          </button>
          {exportOpen && (
            <div className="dropdown-menu" onMouseLeave={() => setExportOpen(false)}>
              <button
                className="dropdown-item"
                onClick={() => {
                  void handleExportWav();
                }}
              >
                {t('header.exportWav')}
              </button>
              <button
                className="dropdown-item"
                onClick={() => {
                  void handleExportMp3();
                }}
              >
                {t('header.exportMp3')}
              </button>
              <button
                className="dropdown-item"
                onClick={() => {
                  void handleExportStems();
                }}
              >
                {t('header.exportStems')}
              </button>
              <button className="dropdown-item" onClick={handleExportMidi}>
                MIDI (.mid)
              </button>
              <button className="dropdown-item" onClick={handleExportProject}>
                {t('header.exportProject')} (.json)
              </button>
            </div>
          )}
        </div>

        <div className="divider-v" />


        <select
          className="input input-sm lang-select"
          value={locale}
          aria-label={t('settings.language')}
          onChange={(e) => setLocale(e.target.value as typeof locale)}
        >
          {LOCALES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>

        <button className={`btn btn-sm ${aiOpen ? 'btn-primary' : 'btn-ghost'}`} aria-label={t('ai.title')} aria-pressed={aiOpen} onClick={onToggleAi}>
          ✦ AI
        </button>
      </div>
    </header>
  );
}
