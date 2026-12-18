/* Hublot_Cheung */
import { appUrl } from '../core/paths';
import { assetUrl, splitAssetId, type PackItem } from '../packs/manifest';
import { getAssetById, getRegistry } from '../packs/registry';
import { getPlayableUserPackUrl, getUserPackFile, isUserPack } from '../packs/userPacks';
import { getUserAssetPlayableUrl, getUserAssetRecord, isUserAssetId } from './userAssets';

const MAX_CACHE = 80;

const bufferCache = new Map<string, AudioBuffer>();
const peaksCache = new Map<string, number[]>();
let decodeContext: AudioContext | null = null;

function getDecodeContext(): AudioContext {
  if (!decodeContext) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    decodeContext = new Ctor();
  }
  return decodeContext;
}

export async function decodeAudioArrayBuffer(arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
  const ctx = getDecodeContext();
  return ctx.decodeAudioData(arrayBuffer.slice(0));
}

function touch(assetId: string, buffer: AudioBuffer): void {
  bufferCache.delete(assetId);
  bufferCache.set(assetId, buffer);
  while (bufferCache.size > MAX_CACHE) {
    const oldest = bufferCache.keys().next().value;
    if (oldest === undefined) break;
    bufferCache.delete(oldest);
    peaksCache.delete(oldest);
  }
}

export function getAssetUrlFromItem(packId: string, item: PackItem): string {
  return assetUrl(packId, item.path);
}

/** Relative asset path for pack items (null for local user assets). */
export function getAssetUrl(assetId: string): string | null {
  if (isUserAssetId(assetId)) return null;
  const parts = splitAssetId(assetId);
  if (!parts) return null;
  const asset = getAssetById(assetId);
  if (asset) return assetUrl(asset.packId, asset.item.path);
  const registry = getRegistry();
  const manifest = registry?.packs.get(parts.packId);
  const item = manifest?.items.find((i) => i.id === parts.itemId);
  return item ? assetUrl(parts.packId, item.path) : null;
}

/** Absolute URL usable by <audio> or fetch, including user assets and user packs. */
export function getAssetPlayableUrl(assetId: string): string | null {
  if (isUserAssetId(assetId)) {
    const cached = bufferCache.get(assetId);
    void cached;
    return getUserAssetPlayableUrl(assetId);
  }
  const parts = splitAssetId(assetId);
  if (parts && isUserPack(parts.packId)) {
    const asset = getAssetById(assetId);
    const path = asset?.item.path;
    if (!path) return null;
    return getPlayableUserPackUrl(parts.packId, path);
  }
  const url = getAssetUrl(assetId);
  return url ? appUrl(url) : null;
}

export function hasCachedBuffer(assetId: string): boolean {
  return bufferCache.has(assetId);
}

export async function loadAudioBuffer(assetId: string): Promise<AudioBuffer> {
  const cached = bufferCache.get(assetId);
  if (cached) {
    touch(assetId, cached);
    return cached;
  }

  if (isUserAssetId(assetId)) {
    const record = await getUserAssetRecord(assetId);
    if (!record) throw new Error(`Unknown user asset: ${assetId}`);
    const buffer = await decodeAudioArrayBuffer(record.data);
    touch(assetId, buffer);
    return buffer;
  }

  const parts = splitAssetId(assetId);
  if (parts && isUserPack(parts.packId)) {
    const asset = getAssetById(assetId);
    const path = asset?.item.path;
    if (!path) throw new Error(`Unknown user pack asset: ${assetId}`);
    const bytes = getUserPackFile(parts.packId, path);
    if (!bytes) throw new Error(`Missing user pack file: ${path}`);
    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const buffer = await decodeAudioArrayBuffer(arrayBuffer);
    touch(assetId, buffer);
    return buffer;
  }

  const url = getAssetUrl(assetId);
  if (!url) throw new Error(`Unknown asset: ${assetId}`);
  const absoluteUrl = appUrl(url);

  let arrayBuffer: ArrayBuffer | null = null;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open('pupu-assets-v1');
      const hit = await cache.match(absoluteUrl);
      if (hit) arrayBuffer = await hit.arrayBuffer();
    } catch {
      // ignore cache errors
    }
  }
  if (!arrayBuffer) {
    const res = await fetch(absoluteUrl);
    if (!res.ok) throw new Error(`Failed to fetch asset ${assetId}: ${res.status}`);
    arrayBuffer = await res.arrayBuffer();
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open('pupu-assets-v1');
        await cache.put(
          absoluteUrl,
          new Response(arrayBuffer.slice(0), { headers: { 'Content-Type': 'audio/wav' } }),
        );
      } catch {
        // ignore cache errors
      }
    }
  }
  const buffer = await decodeAudioArrayBuffer(arrayBuffer);
  touch(assetId, buffer);
  return buffer;
}

export async function ensureProjectBuffers(assetIds: string[]): Promise<Map<string, AudioBuffer>> {
  const result = new Map<string, AudioBuffer>();
  await Promise.all(
    assetIds.map(async (id) => {
      try {
        result.set(id, await loadAudioBuffer(id));
      } catch (err) {
        console.warn(`Unable to load audio asset ${id}`, err);
      }
    }),
  );
  return result;
}

export function getPeaksSync(assetId: string, buckets = 48): number[] {
  const cached = peaksCache.get(assetId);
  if (cached) return cached;
  const buffer = bufferCache.get(assetId);
  if (!buffer) return [];
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / buckets));
  const peaks: number[] = [];
  for (let i = 0; i < buckets; i += 1) {
    let peak = 0;
    const start = i * size;
    const end = Math.min(data.length, start + size);
    for (let j = start; j < end; j += Math.max(1, Math.floor(size / 64))) {
      const v = Math.abs(data[j]);
      if (v > peak) peak = v;
    }
    peaks.push(Number(Math.min(1, peak).toFixed(3)));
  }
  peaksCache.set(assetId, peaks);
  return peaks;
}

export function clearAudioCache(): void {
  bufferCache.clear();
  peaksCache.clear();
}
