/* Hublot_Cheung */
import type { PackItem, PackItemType } from './manifest';

export interface SearchableAsset {
  packId: string;
  packName: string;
  installed: boolean;
  item: PackItem;
}

export interface AssetFilter {
  types?: PackItemType[];
  tags?: string[];
  category?: string;
  packId?: string;
  query?: string;
  bpmRange?: [number, number];
  key?: string;
  limit?: number;
}

export function matchesFilter(asset: SearchableAsset, filter: AssetFilter): boolean {
  const { item } = asset;
  if (filter.packId && asset.packId !== filter.packId) return false;
  if (filter.types && filter.types.length > 0 && !filter.types.includes(item.type)) return false;
  if (filter.category && item.category !== filter.category) return false;
  if (filter.key && (item.key ?? '').toLowerCase() !== filter.key.toLowerCase()) return false;
  if (filter.bpmRange && item.bpm !== undefined) {
    if (item.bpm < filter.bpmRange[0] || item.bpm > filter.bpmRange[1]) return false;
  }
  if (filter.tags && filter.tags.length > 0) {
    const itemTags = item.tags.map((t) => t.toLowerCase());
    const hasAll = filter.tags.every((t) => itemTags.includes(t.toLowerCase()));
    if (!hasAll) return false;
  }
  if (filter.query) {
    const q = filter.query.trim().toLowerCase();
    if (q) {
      const haystack = [item.name, item.id, item.category ?? '', ...item.tags, item.type].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
  }
  return true;
}

export function filterAssets(assets: SearchableAsset[], filter: AssetFilter): SearchableAsset[] {
  const matched = assets.filter((a) => matchesFilter(a, filter));
  const limited = filter.limit ? matched.slice(0, filter.limit) : matched;
  return limited;
}

/** Deterministic 64-bucket pseudo-waveform derived from a string (used for clip previews). */
export function waveformFromId(id: string, buckets = 48): number[] {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const out: number[] = [];
  let state = hash >>> 0;
  for (let i = 0; i < buckets; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const base = 0.25 + ((state >>> 8) % 1000) / 1600;
    const envelope = Math.sin((i / buckets) * Math.PI) * 0.35 + 0.65;
    out.push(Number(Math.min(1, base * envelope).toFixed(3)));
  }
  return out;
}
