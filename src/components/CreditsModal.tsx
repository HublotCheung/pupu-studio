/* Hublot_Cheung */
import { useMemo } from 'react';
import {appUrl} from '../core/paths';
import { useI18n } from '../i18n/useI18n';
import { getRegistry } from '../packs/registry';
import { useAppStore } from '../store/useAppStore';
import { usePackStore } from '../store/usePackStore';

export function CreditsModal() {
  const { t } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const version = usePackStore((s) => s.version);

  const packs = useMemo(() => {
    void version;
    const registry = getRegistry();
    if (!registry) return [];
    return [...registry.packs.values()].map((manifest) => ({
      manifest,
      items: manifest.items,
    }));
  }, [version]);

  return (
    <div className="modal-overlay" onClick={() => setModal(null)}>
      <div className="modal-card credits-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('credits.title')}</h2>
            <p className="muted small">{t('credits.subtitle')}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.close')}
          </button>
        </div>
        <div className="credits-body">
          <p className="credits-note">{t('credits.note')}</p>
          <a className="desk-btn" download href={appUrl('brand/pupu-brand-kit.zip')}>{t('orbit.brandKit')}</a>
          {packs.length === 0 && <div className="empty-state small">{t('common.loading')}</div>}
          {packs.map(({ manifest, items }) => {
            const licenseCounts = new Map<string, number>();
            for (const item of items) {
              licenseCounts.set(item.license, (licenseCounts.get(item.license) ?? 0) + 1);
            }
            return (
              <div key={manifest.id} className="credit-pack">
                <div className="credit-pack-head">
                  <div>
                    <h3>
                      {manifest.name} <span className="mono muted small">v{manifest.version}</span>
                    </h3>
                    <div className="credit-pack-meta">
                      <span>
                        {t('credits.license')}: <strong>{manifest.license}</strong>
                      </span>
                      <span>
                        {t('credits.author')}: <strong>{manifest.author}</strong>
                      </span>
                      <span>
                        {t('credits.items')}: <strong>{items.length}</strong>
                      </span>
                    </div>
                    <div className="credit-pack-meta">
                      <span>
                        {t('credits.source')}: <span className="mono">{manifest.sourceUrl}</span>
                      </span>
                      {[...licenseCounts.entries()].map(([license, count]) => (
                        <span key={license} className="badge">
                          {license} × {count}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <details className="credit-items-details">
                  <summary>
                    {t('credits.items')} ({items.length})
                  </summary>
                  <table className="credits-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>{t('credits.pack')}</th>
                        <th>{t('credits.license')}</th>
                        <th>{t('credits.author')}</th>
                        <th>{t('credits.source')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td className="mono">{item.id}</td>
                          <td>
                            {item.name} <span className="muted">({t(`packType.${item.type}`)})</span>
                          </td>
                          <td>{item.license}</td>
                          <td>{item.author}</td>
                          <td className="mono tiny">{item.sourceUrl}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
