/* Hublot_Cheung */
import { strFromU8, unzipSync } from 'fflate';
import { idbDelete, idbGetAll, idbPut } from '../core/idb';
import { PackManifestSchema, type PackManifest } from './manifest';

const DB_NAME = 'pupu-user-packs';
const STORE = 'packs';

export interface StoredUserPack {
  id: string;
  manifest: PackManifest;
  files: Record<string, Uint8Array>;
}

let userPacks = new Map<string, StoredUserPack>();
const urlCache = new Map<string, string>();

export function isUserPack(packId: string): boolean {
  return userPacks.has(packId);
}

export function getUserPackIds(): string[] {
  return [...userPacks.keys()];
}

export function getUserPackManifest(packId: string): PackManifest | undefined {
  return userPacks.get(packId)?.manifest;
}

export function getUserPackFile(packId: string, path: string): Uint8Array | undefined {
  const clean = path.replace(/^\/+/, '');
  return userPacks.get(packId)?.files[clean];
}

export function getUserPackEntries(): StoredUserPack[] {
  return [...userPacks.values()];
}

export function getPlayableUserPackUrl(packId: string, path: string): string | null {
  const clean = path.replace(/^\/+/, '');
  const key = `${packId}:${clean}`;
  const cached = urlCache.get(key);
  if (cached) return cached;
  const bytes = getUserPackFile(packId, clean);
  if (!bytes) return null;
  const ext = clean.split('.').pop()?.toLowerCase() ?? 'wav';
  const mime = ext === 'mp3' ? 'audio/mpeg' : ext === 'ogg' ? 'audio/ogg' : 'audio/wav';
  const copy = bytes.slice();
  const url = URL.createObjectURL(new Blob([copy.buffer as ArrayBuffer], { type: mime }));
  urlCache.set(key, url);
  return url;
}

export function parseUserPackZip(bytes: Uint8Array): {
  manifest: PackManifest;
  files: Record<string, Uint8Array>;
} {
  const unzipped = unzipSync(bytes);
  const manifestPath = Object.keys(unzipped).find(
    (path) => path === 'pack.json' || path.endsWith('/pack.json'),
  );
  if (!manifestPath) throw new Error('pack.json not found in zip');
  const prefix = manifestPath === 'pack.json' ? '' : manifestPath.slice(0, -'pack.json'.length);
  const manifestRaw = JSON.parse(strFromU8(unzipped[manifestPath])) as unknown;
  const manifest = PackManifestSchema.parse(manifestRaw);
  const files: Record<string, Uint8Array> = {};
  for (const [path, data] of Object.entries(unzipped)) {
    if (path === manifestPath || path.endsWith('/')) continue;
    const rel = prefix && path.startsWith(prefix) ? path.slice(prefix.length) : path;
    files[rel] = data;
  }
  for (const item of manifest.items) {
    const clean = item.path.replace(/^\/+/, '');
    if (!files[clean]) throw new Error(`Missing file in pack: ${item.path}`);
  }
  return { manifest: { ...manifest, builtIn: false }, files };
}

export async function loadUserPacksFromDb(): Promise<StoredUserPack[]> {
  const records = await idbGetAll<StoredUserPack>(DB_NAME, STORE);
  userPacks = new Map(records.map((record) => [record.id, record]));
  return records;
}

export async function importUserPackFromZip(
  bytes: Uint8Array,
  existingPackIds: Set<string>,
): Promise<PackManifest> {
  const { manifest, files } = parseUserPackZip(bytes);
  let id = manifest.id;
  if (existingPackIds.has(id) || userPacks.has(id)) {
    let index = 1;
    let candidate = `${id}-local`;
    while (existingPackIds.has(candidate) || userPacks.has(candidate)) {
      index += 1;
      candidate = `${id}-local${index}`;
    }
    id = candidate;
  }
  const stored: StoredUserPack = {
    id,
    manifest: { ...manifest, id, builtIn: false },
    files,
  };
  await idbPut(DB_NAME, STORE, stored);
  userPacks.set(id, stored);
  return stored.manifest;
}

export async function deleteUserPack(packId: string): Promise<void> {
  await idbDelete(DB_NAME, STORE, packId);
  userPacks.delete(packId);
  for (const [key, url] of urlCache) {
    if (key.startsWith(`${packId}:`)) {
      URL.revokeObjectURL(url);
      urlCache.delete(key);
    }
  }
}

export function clearUserPacksForTests(): void {
  userPacks = new Map();
  urlCache.clear();
}
