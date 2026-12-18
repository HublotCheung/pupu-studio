/* Hublot_Cheung */
import { idbGet, idbGetAll, idbPut } from '../core/idb';
import { makeId } from '../core/id';

const DB_NAME = 'pupu-user-assets';
const STORE = 'assets';

export interface UserAssetRecord {
  id: string; // namespaced asset id: "user:<id>"
  name: string;
  data: ArrayBuffer;
  sampleRate: number;
  channels: number;
  durationSec: number;
  createdAt: number;
}

const metaCache = new Map<string, UserAssetRecord>();
const urlCache = new Map<string, string>();

export function isUserAssetId(assetId: string): boolean {
  return assetId.startsWith('user:');
}

export function getUserAssetName(assetId: string): string | undefined {
  return metaCache.get(assetId)?.name;
}

export function getUserAssetRecord(assetId: string): Promise<UserAssetRecord | undefined> {
  const cached = metaCache.get(assetId);
  if (cached) return Promise.resolve(cached);
  return idbGet<UserAssetRecord>(DB_NAME, STORE, assetId).then((record) => {
    if (record) metaCache.set(assetId, record);
    return record;
  });
}

export async function loadUserAssetMetas(): Promise<void> {
  const records = await idbGetAll<UserAssetRecord>(DB_NAME, STORE);
  for (const record of records) metaCache.set(record.id, record);
}

export async function saveUserAsset(
  name: string,
  arrayBuffer: ArrayBuffer,
  info: { sampleRate: number; channels: number; durationSec: number },
  requirePersistence=false,
): Promise<UserAssetRecord> {
  const record: UserAssetRecord = {
    id: `user:${makeId('a')}`,
    name,
    data: arrayBuffer,
    sampleRate: info.sampleRate,
    channels: info.channels,
    durationSec: info.durationSec,
    createdAt: Date.now(),
  };
  try {
    await idbPut(DB_NAME, STORE, record);
  } catch (err) {
    if(requirePersistence)throw err;
    console.warn('Unable to persist user asset to IndexedDB; keeping it in memory', err);
  }
  metaCache.set(record.id, record);
  return record;
}

export function getUserAssetPlayableUrl(assetId: string): string | null {
  const cached = urlCache.get(assetId);
  if (cached) return cached;
  const record = metaCache.get(assetId);
  if (!record) return null;
  const url = URL.createObjectURL(new Blob([record.data], { type: 'audio/wav' }));
  urlCache.set(assetId, url);
  return url;
}

export function clearUserAssetsForTests(): void {
  metaCache.clear();
  urlCache.clear();
}
