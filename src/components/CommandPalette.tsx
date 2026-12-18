/* Hublot_Cheung */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createEmptyProject } from '../core/templates';
import { useI18n } from '../i18n/useI18n';
import { useAppStore, type ActiveTab } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';

interface PaletteCommand {
  id: string;
  labelKey: string;
  group: string;
  run: () => void;
}

export function CommandPalette({
  onClose,
  onPlayToggle,
  onStop,
  onExportWav,
  onToggleAi,
}: {
  onClose: () => void;
  onPlayToggle: () => void;
  onStop: () => void;
  onExportWav: () => void;
  onToggleAi: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setModal = useAppStore((s) => s.setModal);
  const replaceProject = useProjectStore((s) => s.replaceProject);

  const commands = useMemo<PaletteCommand[]>(() => {
    const tabCommand = (tab: ActiveTab, labelKey: string): PaletteCommand => ({
      id: `tab-${tab}`,
      labelKey,
      group: 'tabs',
      run: () => setActiveTab(tab),
    });
    return [
      tabCommand('arrangement', 'tabs.arrangement'),
      tabCommand('pianoRoll', 'tabs.pianoRoll'),
      tabCommand('mixer', 'tabs.mixer'),
      tabCommand('automation', 'tabs.automation'),
      { id: 'play', labelKey: 'transport.play', group: 'transport', run: onPlayToggle },
      { id: 'stop', labelKey: 'transport.stop', group: 'transport', run: onStop },
      {
        id: 'new',
        labelKey: 'header.new',
        group: 'project',
        run: () => {
          if (window.confirm(t('templates.confirmReplace'))) replaceProject(createEmptyProject());
        },
      },
      { id: 'templates', labelKey: 'header.templates', group: 'project', run: () => setModal('templates') },
      { id: 'packs', labelKey: 'header.packs', group: 'assets', run: () => setModal('packs') },
      { id: 'credits', labelKey: 'header.credits', group: 'assets', run: () => setModal('credits') },
      { id: 'settings', labelKey: 'header.settings', group: 'app', run: () => setModal('settings') },
      { id: 'export-wav', labelKey: 'header.exportWav', group: 'export', run: onExportWav },
      { id: 'toggle-ai', labelKey: 'ai.title', group: 'app', run: onToggleAi },
    ];
  }, [onExportWav, onPlayToggle, onStop, onToggleAi, replaceProject, setActiveTab, setModal, t]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => {
      const label = t(cmd.labelKey).toLowerCase();
      return label.includes(q) || cmd.id.includes(q) || cmd.group.includes(q);
    });
  }, [commands, query, t]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  const execute = (cmd: PaletteCommand | undefined) => {
    if (!cmd) return;
    onClose();
    cmd.run();
  };

  return (
    <div className="modal-overlay palette-overlay" onClick={onClose}>
      <div className="palette-card" onClick={(e) => e.stopPropagation()}>
        <div className="palette-head">
          <span className="palette-title">{t('palette.title')}</span>
          <input
            ref={inputRef}
            className="palette-input"
            placeholder={t('palette.placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(visible.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                execute(visible[index]);
              }
            }}
          />
        </div>
        <div className="palette-list">
          {visible.length === 0 && <div className="empty-state small">{t('palette.noResults')}</div>}
          {visible.map((cmd, i) => (
            <button
              key={cmd.id}
              className={`palette-item ${i === index ? 'active' : ''}`}
              onMouseEnter={() => setIndex(i)}
              onClick={() => execute(cmd)}
            >
              <span>{t(cmd.labelKey)}</span>
              <span className="muted tiny">{cmd.group}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
