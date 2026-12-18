/* Hublot_Cheung */
import { useMemo, useRef, useState } from 'react';
import { executeTool } from '../agent/tools';
import { formatBytes } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { getPreviewingId, togglePreview, stopPreview } from '../audio/preview';
import { appUrl } from '../core/paths';
import { AUDIO_ITEM_TYPES } from '../packs/manifest';
import { getRegistry, isInstalled } from '../packs/registry';
import { importUserPackFromFiles, importUserPackFromZip } from '../packs/userPacks';
import { useAppStore } from '../store/useAppStore';
import { usePackStore } from '../store/usePackStore';
import { useProjectStore } from '../store/useProjectStore';

export function PackBrowser() {
  const { t, locale } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const showToast = useAppStore((s) => s.showToast);
  const project = useProjectStore((s) => s.project);
  const applyDraft = useProjectStore((s) => s.applyDraft);
  const loaded = usePackStore((s) => s.loaded);
  const loading = usePackStore((s) => s.loading);
  const version = usePackStore((s) => s.version);
  const installing = usePackStore((s) => s.installing);
  const install = usePackStore((s) => s.install);
  const uninstall = usePackStore((s) => s.uninstall);

  const registry = useMemo(() => {
    void version;
    return getRegistry();
  }, [version]);

  const packs = useMemo(() => {
    const list = registry?.catalog.packs ?? [];
    return [...list].sort((a, b) => Number(b.builtIn) - Number(a.builtIn));
  }, [registry]);
  const [selectedPackId, setSelectedPackId] = useState<string>('starter-core');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [previewing, setPreviewing] = useState<string | null>(getPreviewingId());
  const [importing, setImporting] = useState(false);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const activePack = packs.find((p) => p.id === selectedPackId) ?? packs[0];
  const manifest = activePack ? registry?.packs.get(activePack.id) : undefined;
  const installed = activePack ? isInstalled(activePack.id) : false;
  const installProgress = activePack ? installing[activePack.id] : undefined;

  const items = useMemo(() => {
    if (!registry || !activePack) return [];
    const q = query.trim().toLowerCase();
    return registry.assets
      .filter((asset) => asset.packId === activePack.id)
      .map((asset) => ({ ...asset, assetId: `${asset.packId}:${asset.item.id}` }))
      .filter((asset) => {
        if (typeFilter !== 'all' && asset.item.type !== typeFilter) return false;
        if (!q) return true;
        const hay = [asset.item.name, asset.item.category ?? '', ...asset.item.tags].join(' ').toLowerCase();
        return hay.includes(q);
      });
  }, [registry, activePack, query, typeFilter]);

  const availableTypes = useMemo(() => {
    if (!registry || !activePack) return [];
    const set = new Set<string>();
    registry.assets.forEach((a) => {
      if (a.packId === activePack.id) set.add(a.item.type);
    });
    return [...set];
  }, [registry, activePack]);

  const handleUse = (assetId: string) => {
    const { project: next, result } = executeTool('add_asset_to_track', { assetId }, project);
    if (result.ok) {
      applyDraft(next);
      showToast(t('packs.added'), 'success');
    } else {
      showToast(result.error ?? t('common.error'), 'error');
    }
  };

  const handleAudition = (assetId: string) => {
    const playing = togglePreview(assetId, () => setPreviewing(null));
    setPreviewing(playing ? assetId : null);
  };

  const handleInstall = async (packId: string) => {
    try {
      await install(packId);
      showToast(t('toast.packInstalled'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('toast.packInstallFailed'), 'error');
    }
  };

  const handleUninstall = async (packId: string) => {
    const wasLocal = registry?.userPackIds.has(packId);
    await uninstall(packId);
    showToast(t(wasLocal ? 'toast.userPackRemoved' : 'toast.packUninstalled'), 'info');
  };

  const handleImportFolder = async (fileList: FileList) => {
    setImporting(true);
    try {
      const entries: { path: string; data: Uint8Array }[] = [];
      for (const file of Array.from(fileList)) {
        const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        entries.push({ path, data: new Uint8Array(await file.arrayBuffer()) });
      }
      const existing = new Set(registry?.packs.keys() ?? []);
      const manifest = await importUserPackFromFiles(entries, existing);
      await usePackStore.getState().load();
      setSelectedPackId(manifest.id);
      showToast(t('packs.imported'), 'success');
    } catch (err) {
      console.error('Local folder pack import failed', err);
      const reason = err instanceof Error ? err.message : String(err);
      showToast(t('packs.importFailed', { reason }), 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleImportZip = async (file: File) => {
    setImporting(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const existing = new Set(registry?.packs.keys() ?? []);
      const manifest = await importUserPackFromZip(bytes, existing);
      await usePackStore.getState().load();
      setSelectedPackId(manifest.id);
      showToast(t('packs.imported'), 'success');
    } catch (err) {
      console.error('Local pack import failed', err);
      const reason = err instanceof Error ? err.message : String(err);
      showToast(t('packs.importFailed', { reason }), 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        stopPreview();
        setModal(null);
      }}
    >
      <div className="modal-card packs-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('packs.title')}</h2>
            <p className="muted small">{t('packs.subtitle')}</p>
          </div>
          <div className="modal-header-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setModal('credits')}>
              {t('header.credits')}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                stopPreview();
                setModal(null);
              }}
            >
              {t('common.close')}
            </button>
          </div>
        </div>

        {!loaded && loading && <div className="empty-state">{t('common.loading')}</div>}
        {loaded && !registry && (
          <div className="empty-state error-text">{t('packs.installFailed')}</div>
        )}

        {registry && activePack && (
          <div className="packs-layout">
            <div className="pack-list">
              <div className="pack-import-box">
                <button
                  className="btn btn-ghost btn-xs"
                  disabled={importing}
                  title={t('packs.importHint')}
                  onClick={() => zipInputRef.current?.click()}
                >
                  {importing ? t('common.loading') : `+ ${t('packs.importZip')}`}
                </button>
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImportZip(file);
                    e.target.value = '';
                  }}
                />
                <button
                  className="btn btn-ghost btn-xs"
                  disabled={importing}
                  onClick={() => folderInputRef.current?.click()}
                >
                  + {t('packs.importFolder')}
                </button>
                <input
                  ref={folderInputRef}
                  type="file"
                  hidden
                  multiple
                  // @ts-expect-error non-standard directory picker attribute
                  webkitdirectory=""
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) void handleImportFolder(files);
                    e.target.value = '';
                  }}
                />
              </div>
              {packs.map((pack) => {
                const packInstalled = isInstalled(pack.id);
                const isActive = pack.id === activePack.id;
                const isLocal = registry.userPackIds.has(pack.id);
                return (
                  <button
                    key={pack.id}
                    className={`pack-list-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedPackId(pack.id);
                      setQuery('');
                      setTypeFilter('all');
                    }}
                  >
                    <div className="pack-list-top">
                      <span className="pack-list-name">{pack.name}</span>
                      {pack.builtIn && <span className="badge">{t('packs.builtIn')}</span>}
                      {isLocal && <span className="badge">{t('packs.local')}</span>}
                    </div>
                    <div className="pack-list-meta">
                      <span>{t('packs.itemCount', { count: pack.assetCount })}</span>
                      <span>·</span>
                      <span>{formatBytes(locale, pack.sizeBytes)}</span>
                      {packInstalled && <span className="status-dot installed" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pack-content">
              <div className="pack-detail-head">
                {manifest?.cover && (
                  <img
                    className="pack-cover"
                    src={appUrl(`packs/${activePack.id}/${manifest.cover}`)}
                    alt={manifest.name}
                  />
                )}
                <div className="pack-detail-main">
                  <h3>
                    {manifest?.name ?? activePack.name}{' '}
                    {registry.userPackIds.has(activePack.id) && (
                      <span className="badge">{t('packs.local')}</span>
                    )}
                  </h3>
                  <p className="muted small">{manifest?.description ?? activePack.description}</p>
                  <div className="pack-license-line">
                    <span>
                      {t('packs.license')}: <strong>{activePack.license}</strong>
                    </span>
                    <span>
                      {t('credits.author')}: <strong>{manifest?.author ?? 'Pupu Studio'}</strong>
                    </span>
                    <span className="mono tiny">{activePack.id} v{activePack.version}</span>
                  </div>
                </div>
                <div className="pack-install-actions">
                  {installed ? (
                    <>
                      <span className="badge success">{t('packs.installed')}</span>
                      {!activePack.builtIn && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => void handleUninstall(activePack.id)}
                        >
                          {t('packs.uninstall')}
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={installProgress !== undefined}
                      onClick={() => void handleInstall(activePack.id)}
                    >
                      {installProgress !== undefined
                        ? `${t('packs.installing')} ${Math.round(installProgress * 100)}%`
                        : t('packs.install')}
                    </button>
                  )}
                </div>
              </div>

              <div className="pack-filters">
                <input
                  className="input input-sm"
                  placeholder={t('packs.search')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <select
                  className="input input-sm"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="all">{t('packs.typeAll')}</option>
                  {availableTypes.map((type) => (
                    <option key={type} value={type}>
                      {t(`packType.${type}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="asset-list">
                {items.length === 0 && <div className="empty-state small">{t('packs.empty')}</div>}
                {items.map(({ assetId, item }) => {
                  const isAudio = AUDIO_ITEM_TYPES.includes(item.type);
                  return (
                    <div key={assetId} className="asset-row">
                      <div className="asset-main">
                        <div className="asset-title">
                          <span className="asset-name">{item.name}</span>
                          <span className={`type-badge type-${item.type}`}>
                            {t(`packType.${item.type}`)}
                          </span>
                        </div>
                        <div className="asset-meta">
                          {item.category && <span>{item.category}</span>}
                          {item.bpm && <span>{item.bpm} BPM</span>}
                          {item.bars && <span>{item.bars} bars</span>}
                          {item.key && <span>{item.key}</span>}
                          {item.device && <span className="mono">{item.device}</span>}
                          {item.tags.slice(0, 4).map((tag) => (
                            <span key={tag} className="tag">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="asset-actions">
                        {isAudio && (
                          <button
                            className={`btn btn-ghost btn-xs ${previewing === assetId ? 'active' : ''}`}
                            onClick={() => handleAudition(assetId)}
                          >
                            {previewing === assetId ? `■ ${t('packs.stopAudition')}` : `▶ ${t('packs.audition')}`}
                          </button>
                        )}
                        <button
                          className="btn btn-primary btn-xs"
                          disabled={!installed}
                          title={!installed ? t('packs.install') : undefined}
                          onClick={() => handleUse(assetId)}
                        >
                          {t('packs.use')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
