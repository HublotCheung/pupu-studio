import type { Preset } from '../core/presets';
import {
  assetUrl,
  parseCatalog,
  parsePackManifest,
  type Catalog,
  type DrumKitDef,
  type FxChainDef,
  type InstrumentDef,
  type MidiPatternDef,
  type PackItem,
  type PackManifest,
  type TemplateDef,
} from './manifest';
import type { SearchableAsset } from './search';

export interface RegistrySnapshot {
  catalog: Catalog;
  packs: Map<string, PackManifest>;
  assets: SearchableAsset[];
  assetIndex: Map<string, SearchableAsset>;
  presets: Preset[];
  chains: Map<string, FxChainDef>;
  kits: Map<string, DrumKitDef>;
  instruments: Map<string, InstrumentDef>;
  midiPatterns: Map<string, MidiPatternDef>;
  templates: Map<string, TemplateDef>;
}

export function fullAssetId(packId: string, itemId: string): string {
  return `${packId}:${itemId}`;
}

export function buildSnapshot(
  catalog: Catalog,
  manifests: PackManifest[],
  jsonContents: Map<string, unknown>,
  installedIds: Set<string>,
): RegistrySnapshot {
  const packs = new Map<string, PackManifest>();
  const assets: SearchableAsset[] = [];
  const assetIndex = new Map<string, SearchableAsset>();
  const presets: Preset[] = [];
  const chains = new Map<string, FxChainDef>();
  const kits = new Map<string, DrumKitDef>();
  const instruments = new Map<string, InstrumentDef>();
  const midiPatterns = new Map<string, MidiPatternDef>();
  const templates = new Map<string, TemplateDef>();

  for (const manifest of manifests) {
    packs.set(manifest.id, manifest);
    for (const item of manifest.items) {
      const asset: SearchableAsset = {
        packId: manifest.id,
        packName: manifest.name,
        installed: installedIds.has(manifest.id),
        item,
      };
      assets.push(asset);
      assetIndex.set(fullAssetId(manifest.id, item.id), asset);

      const content = jsonContents.get(fullAssetId(manifest.id, item.id));
      if (!content) continue;
      const id = fullAssetId(manifest.id, item.id);

      if (item.type === 'preset') {
        const data = content as Partial<Preset>;
        if (data.device && data.params) {
          presets.push({
            id,
            name: data.name ?? item.name,
            device: data.device,
            category: data.category ?? (item.category as Preset['category']) ?? 'other',
            tags: data.tags ?? item.tags,
            params: data.params,
            macros: data.macros,
            source: 'pack',
          });
        }
      } else if (item.type === 'fx-chain') {
        const data = content as Partial<FxChainDef>;
        if (Array.isArray(data.chain)) {
          chains.set(id, {
            id,
            name: data.name ?? item.name,
            category: data.category ?? item.category ?? 'chain',
            tags: data.tags ?? item.tags,
            chain: data.chain,
          });
        }
      } else if (item.type === 'drum-kit') {
        const data = content as { name?: string; pads?: Record<string, string> };
        if (data.pads) {
          const pads: Record<string, string> = {};
          for (const [pad, ref] of Object.entries(data.pads)) {
            pads[pad] = ref.includes(':') ? ref : fullAssetId(manifest.id, ref);
          }
          kits.set(id, { id, name: data.name ?? item.name, pads });
        }
      } else if (item.type === 'instrument') {
        const data = content as {
          name?: string;
          rootNote?: number;
          sample?: string;
          sampleAssetId?: string;
          params?: Record<string, number | string | boolean>;
        };
        const sampleRef = data.sampleAssetId ?? data.sample;
        if (sampleRef) {
          instruments.set(id, {
            id,
            name: data.name ?? item.name,
            rootNote: data.rootNote ?? 60,
            sampleAssetId: sampleRef.includes(':') ? sampleRef : fullAssetId(manifest.id, sampleRef),
            params: data.params,
          });
        }
      } else if (item.type === 'midi') {
        const data = content as Partial<MidiPatternDef>;
        if (Array.isArray(data.notes)) {
          midiPatterns.set(id, {
            id,
            name: data.name ?? item.name,
            bars: data.bars ?? item.bars ?? 1,
            bpm: data.bpm,
            key: data.key,
            notes: data.notes,
          });
        }
      } else if (item.type === 'template') {
        const data = content as Partial<TemplateDef>;
        if (data.style) {
          templates.set(id, {
            id,
            name: data.name ?? item.name,
            style: data.style,
            bars: data.bars ?? item.bars ?? 16,
            seed: data.seed ?? 42,
            bpm: data.bpm,
            key: data.key,
          });
        }
      }
    }
  }

  return {
    catalog,
    packs,
    assets,
    assetIndex,
    presets,
    chains,
    kits,
    instruments,
    midiPatterns,
    templates,
  };
}

// ---------------------------------------------------------------------------
// Runtime singleton state (browser)
// ---------------------------------------------------------------------------

const INSTALLED_KEY = 'pupu.installedPacks.v1';
const CACHE_NAME = 'pupu-assets-v1';

let snapshot: RegistrySnapshot | null = null;
let installed: Set<string> = new Set();

function readStoredInstalled(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(INSTALLED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function persistInstalled(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(INSTALLED_KEY, JSON.stringify([...installed]));
    }
  } catch {
    // storage unavailable — keep in memory
  }
}

export function getRegistry(): RegistrySnapshot | null {
  return snapshot;
}

export function setRegistry(next: RegistrySnapshot): void {
  snapshot = next;
}

export function isInstalled(packId: string): boolean {
  return installed.has(packId);
}

export function getInstalledPackIds(): string[] {
  return [...installed];
}

export function isItemAvailable(assetId: string): boolean {
  const asset = snapshot?.assetIndex.get(assetId);
  if (!asset) return false;
  return installed.has(asset.packId);
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.json();
}

/**
 * Load catalog + all pack manifests and JSON item contents, then build the
 * in-memory registry. Built-in packs are always marked installed.
 */
export async function loadRegistryFromNetwork(): Promise<RegistrySnapshot> {
  const catalog = parseCatalog(await fetchJson('/packs/catalog.json'));
  const manifests: PackManifest[] = [];
  const jsonContents = new Map<string, unknown>();
  const jsonTypes = new Set(['preset', 'fx-chain', 'drum-kit', 'instrument', 'midi', 'template']);

  await Promise.all(
    catalog.packs.map(async (entry) => {
      try {
        const manifest = parsePackManifest(await fetchJson(entry.manifestUrl));
        manifests.push(manifest);
        const jsonItems = manifest.items.filter((item) => jsonTypes.has(item.type));
        await Promise.all(
          jsonItems.map(async (item) => {
            try {
              const content = await fetchJson(assetUrl(manifest.id, item.path));
              jsonContents.set(fullAssetId(manifest.id, item.id), content);
            } catch (err) {
              console.warn(`Skipping unreadable item ${manifest.id}:${item.id}`, err);
            }
          }),
        );
      } catch (err) {
        console.warn(`Skipping unreadable pack ${entry.id}`, err);
      }
    }),
  );

  const builtInIds = manifests.filter((m) => m.builtIn).map((m) => m.id);
  const stored = readStoredInstalled();
  installed = new Set([...builtInIds, ...stored.filter((id) => manifests.some((m) => m.id === id))]);

  snapshot = buildSnapshot(catalog, manifests, jsonContents, installed);
  return snapshot;
}

async function cacheAsset(url: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(url, res.clone());
    } catch {
      // cache quota or unsupported — network fetch still succeeded
    }
  }
}

export async function installPack(
  packId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  if (!snapshot) throw new Error('Registry not loaded');
  const manifest = snapshot.packs.get(packId);
  if (!manifest) throw new Error(`Unknown pack: ${packId}`);
  const audioItems: PackItem[] = manifest.items.filter((item) =>
    ['loop', 'one-shot', 'sfx', 'ir'].includes(item.type),
  );
  let done = 0;
  for (const item of audioItems) {
    await cacheAsset(assetUrl(packId, item.path));
    done += 1;
    onProgress?.(done, audioItems.length);
  }
  installed.add(packId);
  persistInstalled();
  snapshot.assets = snapshot.assets.map((a) =>
    a.packId === packId ? { ...a, installed: true } : a,
  );
  for (const [key, asset] of snapshot.assetIndex) {
    if (asset.packId === packId) snapshot.assetIndex.set(key, { ...asset, installed: true });
  }
}

export async function uninstallPack(packId: string): Promise<void> {
  if (!snapshot) return;
  const manifest = snapshot.packs.get(packId);
  if (!manifest || manifest.builtIn) return;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      for (const item of manifest.items) {
        if (['loop', 'one-shot', 'sfx', 'ir'].includes(item.type)) {
          await cache.delete(assetUrl(packId, item.path));
        }
      }
    } catch {
      // ignore
    }
  }
  installed.delete(packId);
  persistInstalled();
  snapshot.assets = snapshot.assets.map((a) =>
    a.packId === packId ? { ...a, installed: false } : a,
  );
  for (const [key, asset] of snapshot.assetIndex) {
    if (asset.packId === packId) snapshot.assetIndex.set(key, { ...asset, installed: false });
  }
}

export function refreshInstalledFlags(): void {
  if (!snapshot) return;
  snapshot.assets = snapshot.assets.map((a) => ({ ...a, installed: installed.has(a.packId) }));
  for (const [key, asset] of snapshot.assetIndex) {
    snapshot.assetIndex.set(key, { ...asset, installed: installed.has(asset.packId) });
  }
}

export function getAssetById(assetId: string): SearchableAsset | undefined {
  return snapshot?.assetIndex.get(assetId);
}

export function getPackPreset(presetId: string): Preset | undefined {
  return snapshot?.presets.find((p) => p.id === presetId);
}

export function getFxChain(chainId: string): FxChainDef | undefined {
  return snapshot?.chains.get(chainId);
}

export function getDrumKit(kitId: string): DrumKitDef | undefined {
  return snapshot?.kits.get(kitId);
}

export function getInstrumentDef(id: string): InstrumentDef | undefined {
  return snapshot?.instruments.get(id);
}

export function getMidiPattern(id: string): MidiPatternDef | undefined {
  return snapshot?.midiPatterns.get(id);
}

export function getTemplateDef(id: string): TemplateDef | undefined {
  return snapshot?.templates.get(id);
}

export function clearRegistryForTests(): void {
  snapshot = null;
  installed = new Set();
}
