/* Hublot_Cheung */
import { useEffect, useMemo, useRef, useState } from 'react';
import { executeTool } from '../agent/tools';
import {
  auditionDrumKit,
  auditionInstrumentAsset,
  auditionPresetById,
  stopAudition,
} from '../audio/audition';
import { getDeviceMeta } from '../core/devices';
import { BUILTIN_PRESETS, type Preset, type PresetCategory } from '../core/presets';
import { addTrack, addUsedPacks, packIdOfAsset } from '../core/project';
import { getRegistry, isInstalled } from '../packs/registry';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { usePackStore } from '../store/usePackStore';
import { useProjectStore } from '../store/useProjectStore';

type LibraryKind = 'preset' | 'instrument' | 'kit';

interface LibraryEntry {
  key: string;
  kind: LibraryKind;
  id: string;
  name: string;
  device: string;
  category: string;
  tags: string[];
  source: 'builtin' | 'pack' | 'user';
  packId?: string;
  packName?: string;
  zones?: number;
}

const FAVORITES_KEY = 'pupu.favInstruments.v1';

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
    }
  } catch {
    // ignore
  }
  return [];
}

export function InstrumentLibrary() {
  const { t } = useI18n();
  const setModal = useAppStore((s) => s.setModal);
  const showToast = useAppStore((s) => s.showToast);
  const project = useProjectStore((s) => s.project);
  const applyDraft = useProjectStore((s) => s.applyDraft);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const selectTrack = useProjectStore((s) => s.selectTrack);
  const version = usePackStore((s) => s.version);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | LibraryKind | 'favorites'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PresetCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'builtin' | 'pack'>('all');
  const [targetTrackId, setTargetTrackId] = useState<string>(selectedTrackId ?? '__new__');
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const auditionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (auditionTimerRef.current) clearTimeout(auditionTimerRef.current);
      stopAudition();
    };
  }, []);

  const entries = useMemo<LibraryEntry[]>(() => {
    void version;
    const registry = getRegistry();
    const list: LibraryEntry[] = [];
    const installedPacks = new Set<string>();
    if (registry) {
      registry.packs.forEach((manifest) => {
        if (isInstalled(manifest.id)) installedPacks.add(manifest.id);
      });
    }

    const pushPreset = (preset: Preset, source: 'builtin' | 'pack' | 'user', packId?: string) => {
      if (preset.category === 'fx') return;
      list.push({
        key: preset.id,
        kind: 'preset',
        id: preset.id,
        name: preset.name,
        device: preset.device,
        category: preset.category,
        tags: preset.tags,
        source,
        packId,
        packName: packId ? registry?.packs.get(packId)?.name : undefined,
      });
    };
    BUILTIN_PRESETS.forEach((preset) => pushPreset(preset, 'builtin'));
    (registry?.presets ?? []).forEach((preset) => {
      const packId = preset.id.split(':')[0];
      if (packId === 'user') pushPreset(preset, 'user');
      else if (installedPacks.has(packId)) pushPreset(preset, 'pack', packId);
    });
    registry?.instruments.forEach((def) => {
      const packId = def.id.split(':')[0];
      if (!installedPacks.has(packId)) return;
      const lower = def.name.toLowerCase();
      const category = lower.includes('bass')
        ? 'bass'
        : lower.includes('pad')
          ? 'pad'
          : 'keys';
      list.push({
        key: def.id,
        kind: 'instrument',
        id: def.id,
        name: def.name,
        device: 'sampler.multi',
        category,
        tags: ['multi-sample', 'sampler', 'zones'],
        source: 'pack',
        packId,
        packName: registry?.packs.get(packId)?.name,
        zones: def.zones?.length ?? 1,
      });
    });
    registry?.kits.forEach((kit) => {
      const packId = kit.id.split(':')[0];
      if (!installedPacks.has(packId)) return;
      list.push({
        key: kit.id,
        kind: 'kit',
        id: kit.id,
        name: kit.name,
        device: 'drum.sampler',
        category: 'drums',
        tags: ['drum-kit', 'drums', 'sampler'],
        source: 'pack',
        packId,
        packName: registry?.packs.get(packId)?.name,
      });
    });
    return list;
  }, [version]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const favSet = new Set(favorites);
    return entries.filter((entry) => {
      if (kindFilter === 'favorites') {
        if (!favSet.has(entry.key)) return false;
      } else if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (sourceFilter !== 'all' && entry.source !== sourceFilter && !(sourceFilter === 'pack' && entry.source === 'user')) return false;
      if (!q) return true;
      const meta = getDeviceMeta(entry.device);
      const hay = [
        entry.name,
        entry.id,
        entry.category,
        entry.device,
        meta ? t(meta.nameKey) : '',
        entry.packName ?? '',
        ...entry.tags,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [entries, query, kindFilter, categoryFilter, sourceFilter, favorites, t]);

  const toggleFavorite = (key: string) => {
    setFavorites((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleAudition = async (entry: LibraryEntry) => {
    if (playingKey === entry.key) {
      stopAudition();
      setPlayingKey(null);
      if (auditionTimerRef.current) clearTimeout(auditionTimerRef.current);
      return;
    }
    stopAudition();
    if (auditionTimerRef.current) clearTimeout(auditionTimerRef.current);
    setPlayingKey(entry.key);
    try {
      if (entry.kind === 'preset') await auditionPresetById(entry.id);
      else if (entry.kind === 'instrument') await auditionInstrumentAsset(entry.id);
      else await auditionDrumKit(entry.id);
      auditionTimerRef.current = setTimeout(() => setPlayingKey(null), 2700);
    } catch (err) {
      console.error('Audition failed', err);
      setPlayingKey(null);
      showToast(t('instruments.auditionError'), 'error');
    }
  };

  const handleLoad = (entry: LibraryEntry) => {
    const current = useProjectStore.getState().project;
    const target = targetTrackId === '__new__' ? null : targetTrackId;
    if (entry.kind === 'preset') {
      const preset = BUILTIN_PRESETS.find((p) => p.id === entry.id) ?? getRegistry()?.presets.find((p) => p.id === entry.id);
      if (!preset) {
        showToast(t('common.error'), 'error');
        return;
      }
      if (target && current.tracks.some((tr) => tr.id === target)) {
        const { project: next, result } = executeTool('load_preset', { trackId: target, presetId: entry.id }, current);
        if (!result.ok) {
          showToast(result.error ?? t('common.error'), 'error');
          return;
        }
        applyDraft(next);
      } else {
        let next = addTrack(current, {
          name: preset.name,
          kind: preset.device === 'drum.sampler' ? 'drum' : 'instrument',
          device: preset.device,
          preset: preset.id,
        });
        const packId = packIdOfAsset(preset.id);
        if (packId) next = addUsedPacks(next, [packId]);
        applyDraft(next);
      }
    } else {
      const { project: next, result } = executeTool(
        'add_asset_to_track',
        { assetId: entry.id, trackId: target ?? undefined },
        current,
      );
      if (!result.ok) {
        showToast(result.error ?? t('common.error'), 'error');
        return;
      }
      applyDraft(next);
    }
    selectTrack(useProjectStore.getState().project.tracks.at(-1)?.id ?? selectedTrackId);
    showToast(t('instruments.loaded'), 'success');
  };

  const categories: PresetCategory[] = ['bass', 'keys', 'pad', 'lead', 'pluck', 'drums', 'sampler', 'other'];
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: entries.length };
    for (const entry of entries) map[entry.kind] = (map[entry.kind] ?? 0) + 1;
    return map;
  }, [entries]);

  const kindTabs: { id: 'all' | LibraryKind | 'favorites'; label: string; count: number }[] = [
    { id: 'all', label: t('instruments.all'), count: counts.all ?? 0 },
    { id: 'preset', label: t('instruments.presets'), count: counts.preset ?? 0 },
    { id: 'instrument', label: t('instruments.multiSample'), count: counts.instrument ?? 0 },
    { id: 'kit', label: t('instruments.drumKits'), count: counts.kit ?? 0 },
    { id: 'favorites', label: t('instruments.favorites'), count: favorites.length },
  ];

  return (
    <div className="modal-overlay" onClick={() => setModal(null)}>
      <div className="modal-card library-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{t('instruments.title')}</h2>
            <p className="muted small">{t('instruments.subtitle')}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}>
            {t('common.close')}
          </button>
        </div>

        <div className="library-toolbar">
          <input
            className="input"
            placeholder={t('instruments.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <select
            className="input"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | PresetCategory)}
            aria-label={t('presets.category')}
          >
            <option value="all">{t('presets.all')}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {t(`presetCat.${cat}`)}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | 'builtin' | 'pack')}
          >
            <option value="all">{t('packs.filterAll')}</option>
            <option value="builtin">{t('instruments.builtin')}</option>
            <option value="pack">{t('instruments.pack')}</option>
          </select>
          <label className="library-target">
            <span className="muted tiny">{t('instruments.target')}</span>
            <select
              className="input input-sm"
              value={targetTrackId}
              onChange={(e) => setTargetTrackId(e.target.value)}
            >
              <option value="__new__">+ {t('instruments.newTrack')}</option>
              {project.tracks.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="library-tabs">
          {kindTabs.map((tab) => (
            <button
              key={tab.id}
              className={`tab-btn ${kindFilter === tab.id ? 'active' : ''}`}
              onClick={() => setKindFilter(tab.id)}
            >
              {tab.label} <span className="library-count">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="library-list">
          {visible.length === 0 && <div className="empty-state small">{t('instruments.empty')}</div>}
          {visible.map((entry) => {
            const meta = getDeviceMeta(entry.device);
            const isFav = favorites.includes(entry.key);
            const isPlaying = playingKey === entry.key;
            return (
              <div key={entry.key} className="library-row">
                <div className="library-row-icon">{entry.kind === 'kit' ? '◉' : entry.kind === 'instrument' ? '◎' : '♪'}</div>
                <div className="library-row-main">
                  <div className="library-row-title">
                    <span className="library-row-name">{entry.name}</span>
                    <span className={`badge kind-${entry.kind}`}>
                      {entry.kind === 'preset'
                        ? t('instruments.kindPreset')
                        : entry.kind === 'instrument'
                          ? t('instruments.kindInstrument')
                          : t('instruments.kindKit')}
                    </span>
                    <span className="badge">
                      {entry.source === 'builtin'
                        ? t('instruments.builtin')
                        : entry.source === 'user'
                          ? t('instruments.user')
                          : entry.packName ?? t('instruments.pack')}
                    </span>
                    {entry.zones !== undefined && entry.kind === 'instrument' && (
                      <span className="badge">{t('instruments.zones', { count: entry.zones })}</span>
                    )}
                  </div>
                  <div className="library-row-meta">
                    <span>{meta ? t(meta.nameKey) : entry.device}</span>
                    <span>·</span>
                    <span>{t(`presetCat.${entry.category as PresetCategory}`) || entry.category}</span>
                    {entry.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="library-row-actions">
                  <button
                    className={`btn btn-ghost btn-xs ${isPlaying ? 'active' : ''}`}
                    onClick={() => void handleAudition(entry)}
                  >
                    {isPlaying ? `■ ${t('instruments.stop')}` : `▶ ${t('instruments.audition')}`}
                  </button>
                  <button className="btn btn-ghost btn-xs" onClick={() => toggleFavorite(entry.key)} title={isFav ? t('instruments.unfavorite') : t('instruments.favorite')}>
                    {isFav ? '★' : '☆'}
                  </button>
                  <button className="btn btn-primary btn-xs" onClick={() => handleLoad(entry)}>
                    {t('instruments.load')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
