import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
  AUDIO_ITEM_TYPES,
  PackManifestSchema,
  SHIPPED_LICENSES,
  type PackManifest,
} from '../src/packs/manifest.ts';

export interface LintResult {
  packId: string;
  dir: string;
  manifest?: PackManifest;
  errors: string[];
  warnings: string[];
}

function sha256(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

export function lintPackDir(dir: string): LintResult {
  const packId = basename(dir);
  const result: LintResult = { packId, dir, errors: [], warnings: [] };
  const manifestPath = join(dir, 'pack.json');
  if (!existsSync(manifestPath)) {
    result.errors.push('Missing pack.json');
    return result;
  }
  const rawText = readFileSync(manifestPath, 'utf8');
  if (!rawText.includes('Hublot_Cheung')) {
    result.errors.push('pack.json is missing the Hublot_Cheung watermark');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch (err) {
    result.errors.push(`pack.json is not valid JSON: ${(err as Error).message}`);
    return result;
  }
  const parsed = PackManifestSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      result.errors.push(`Schema error at ${issue.path.join('.')}: ${issue.message}`);
    }
    return result;
  }
  const manifest = parsed.data;
  result.manifest = manifest;

  if (manifest.id !== packId) {
    result.errors.push(`Manifest id "${manifest.id}" does not match folder "${packId}"`);
  }
  if (!SHIPPED_LICENSES.includes(manifest.license)) {
    result.errors.push(`Pack license "${manifest.license}" is not in the shipped allowlist`);
  }
  if (!existsSync(join(dir, 'LICENSE.txt'))) {
    result.errors.push('Missing LICENSE.txt');
  } else if (!readFileSync(join(dir, 'LICENSE.txt'), 'utf8').includes('Hublot_Cheung')) {
    result.errors.push('LICENSE.txt is missing the Hublot_Cheung watermark');
  }
  if (!existsSync(join(dir, 'CREDITS.md'))) {
    result.warnings.push('Missing CREDITS.md');
  } else if (!readFileSync(join(dir, 'CREDITS.md'), 'utf8').includes('Hublot_Cheung')) {
    result.errors.push('CREDITS.md is missing the Hublot_Cheung watermark');
  }
  if (manifest.cover) {
    const coverPath = join(dir, manifest.cover);
    if (!existsSync(coverPath)) result.errors.push(`Missing cover: ${manifest.cover}`);
  }
  if (manifest.preview) {
    const previewPath = join(dir, manifest.preview);
    if (!existsSync(previewPath)) result.errors.push(`Missing preview: ${manifest.preview}`);
  }

  const seenIds = new Set<string>();
  const seenAudioHashes = new Map<string, string>();

  for (const item of manifest.items) {
    const label = `${manifest.id}:${item.id}`;
    if (seenIds.has(item.id)) {
      result.errors.push(`${label}: duplicate item id`);
    }
    seenIds.add(item.id);

    if (item.tags.length === 0) {
      result.errors.push(`${label}: tags must not be empty`);
    }
    if (!SHIPPED_LICENSES.includes(item.license)) {
      result.errors.push(`${label}: license "${item.license}" is not allowed in shipped packs`);
    }
    if (!item.author) result.errors.push(`${label}: missing author`);
    if (!item.sourceUrl) result.errors.push(`${label}: missing sourceUrl`);

    const filePath = join(dir, item.path);
    if (!existsSync(filePath)) {
      result.errors.push(`${label}: file not found at ${item.path}`);
      continue;
    }
    const expected = item.checksum.startsWith('sha256:') ? item.checksum.slice(7) : item.checksum;
    const fileBuffer = readFileSync(filePath);
    const actual = createHash('sha256').update(fileBuffer).digest('hex');
    if (expected !== actual) {
      result.errors.push(`${label}: checksum mismatch`);
    }
    if (!fileBuffer.includes(Buffer.from('Hublot_Cheung'))) {
      result.errors.push(`${label}: file is missing the Hublot_Cheung watermark`);
    }

    if (AUDIO_ITEM_TYPES.includes(item.type)) {
      if (!item.format) result.errors.push(`${label}: missing format`);
      if (!item.sampleRate) result.errors.push(`${label}: missing sampleRate`);
      if (!item.channels) result.errors.push(`${label}: missing channels`);
      if (item.durationSec === undefined) result.errors.push(`${label}: missing durationSec`);
      if (item.peakDb === undefined) result.errors.push(`${label}: missing peakDb`);
      if (item.peakDb !== undefined && item.peakDb > 0.2) {
        result.errors.push(`${label}: peakDb ${item.peakDb} indicates clipping`);
      }
      if (item.type === 'loop') {
        if (!item.bpm) result.errors.push(`${label}: loop missing bpm`);
        if (!item.bars) result.errors.push(`${label}: loop missing bars`);
        if (!item.loopable) result.errors.push(`${label}: loop must set loopable=true`);
      }
      if ((item.type === 'one-shot' || item.type === 'sfx') && !item.category) {
        result.errors.push(`${label}: ${item.type} missing category`);
      }
      const previous = seenAudioHashes.get(actual);
      if (previous) {
        result.errors.push(`${label}: duplicate audio content with ${previous}`);
      } else {
        seenAudioHashes.set(actual, label);
      }
    } else {
      try {
        JSON.parse(readFileSync(filePath, 'utf8'));
      } catch {
        result.errors.push(`${label}: invalid JSON content`);
      }
    }
  }

  return result;
}

export function dirSize(dir: string): number {
  let total = 0;
  for (const item of [dir]) {
    try {
      total += statSync(item).size;
    } catch {
      // ignore
    }
  }
  return total;
}
