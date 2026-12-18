import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { lintPackDir } from '../../scripts/pack-utils.ts';
import { parseUserPackFiles, parseUserPackZip } from './userPacks';
import {
  PackItemSchema,
  PackManifestSchema,
  SHIPPED_LICENSES,
  parsePackManifest,
  splitAssetId,
} from './manifest';
import { buildSnapshot, fullAssetId } from './registry';
import { filterAssets, waveformFromId, type SearchableAsset } from './search';

const ROOT = process.cwd();
const PACKS_SRC = join(ROOT, 'packs-src');

function loadPack(packId: string) {
  const dir = join(PACKS_SRC, packId);
  const manifest = parsePackManifest(JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8')));
  const contents = new Map<string, unknown>();
  for (const item of manifest.items) {
    if (['preset', 'fx-chain', 'drum-kit', 'instrument', 'midi', 'template'].includes(item.type)) {
      contents.set(fullAssetId(packId, item.id), JSON.parse(readFileSync(join(dir, item.path), 'utf8')));
    }
  }
  return { manifest, contents };
}

describe('pack manifests and lint', () => {
  it('parses all 8 generated packs and passes lint', () => {
    const packIds = readdirSync(PACKS_SRC, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(packIds.length).toBeGreaterThanOrEqual(8);
    let totalAssets = 0;
    for (const packId of packIds) {
      const result = lintPackDir(join(PACKS_SRC, packId));
      expect(result.errors, `${packId} lint errors`).toEqual([]);
      expect(result.manifest).toBeTruthy();
      totalAssets += result.manifest?.items.length ?? 0;
    }
    expect(totalAssets).toBeGreaterThanOrEqual(1200);
    const { manifest } = loadPack('starter-core');
    expect(manifest.items.length).toBeGreaterThanOrEqual(150);
    expect(manifest.builtIn).toBe(true);
    expect(manifest.license).toBe('CC0-1.0');
    const types = new Set(manifest.items.map((i) => i.type));
    for (const type of ['one-shot', 'loop', 'sfx', 'ir', 'drum-kit', 'instrument', 'midi', 'preset', 'fx-chain', 'template']) {
      expect(types.has(type as never), `missing type ${type}`).toBe(true);
    }
    // Every pack file must carry the watermark.
    for (const packId of packIds) {
      const raw = readFileSync(join(PACKS_SRC, packId, 'pack.json'), 'utf8');
      expect(raw).toContain('Hublot_Cheung');
    }
  });

  it('rejects invalid manifests and disallowed licenses', () => {
    const invalid = PackManifestSchema.safeParse({ schemaVersion: 1, id: 'Bad ID', name: 'x' });
    expect(invalid.success).toBe(false);
    expect(SHIPPED_LICENSES).not.toContain('CC-BY-NC-4.0');
    expect(SHIPPED_LICENSES).not.toContain('User-Provided');
    const item = {
      id: 'x',
      type: 'one-shot',
      name: 'X',
      path: 'samples/x.wav',
      tags: ['kick'],
      checksum: 'sha256:abc',
      license: 'CC-BY-NC-4.0',
      author: 'Someone',
      sourceUrl: 'https://example.com',
    };
    // Schema accepts the license id but lint/allowlist policy rejects it in shipped packs.
    expect(PackItemSchema.safeParse(item).success).toBe(true);
  });

  it('splits namespaced asset ids', () => {
    expect(splitAssetId('starter-core:kick_soft_01')).toEqual({
      packId: 'starter-core',
      itemId: 'kick_soft_01',
    });
    expect(splitAssetId('invalid')).toBeNull();
  });
});

describe('registry snapshot and asset search', () => {
  const starter = loadPack('starter-core');
  const lofi = loadPack('lofi-essentials');
  const snapshot = buildSnapshot(
    {
      schemaVersion: 1,
      updatedAt: '2026-12-18T00:00:00Z',
      packs: [
        {
          id: 'starter-core',
          name: 'Starter Core',
          version: '1.0.0',
          description: '',
          builtIn: true,
          license: 'CC0-1.0',
          tags: [],
          assetCount: starter.manifest.items.length,
          sizeBytes: 0,
          manifestUrl: '/packs/starter-core/pack.json',
        },
      ],
    },
    [starter.manifest, lofi.manifest],
    new Map([...starter.contents, ...lofi.contents]),
    new Set(['starter-core']),
  );

  it('builds presets, chains, kits, instruments and midi from pack contents', () => {
    expect(snapshot.presets.length).toBeGreaterThanOrEqual(61);
    expect(snapshot.chains.size).toBeGreaterThanOrEqual(24);
    expect(snapshot.kits.size).toBe(6);
    expect(snapshot.instruments.size).toBe(4);
    expect(snapshot.midiPatterns.size).toBeGreaterThanOrEqual(92);
    expect(snapshot.templates.size).toBe(12);
    expect(snapshot.assetIndex.has('starter-core:drumkit_lofi_01')).toBe(true);
    const kit = snapshot.kits.get('starter-core:drumkit_lofi_01');
    expect(kit?.pads.kick).toBe('starter-core:kick_soft_01');
    const pad = snapshot.instruments.get('lofi-essentials:inst_lofi_pad');
    expect(pad?.zones?.length).toBe(4);
    expect(pad?.zones?.[0].sampleAssetId).toBe('lofi-essentials:lofi_pad_c3_soft');
    const bass = snapshot.instruments.get('lofi-essentials:inst_lofi_bass');
    expect(bass?.zones?.length).toBe(3);
    expect(bass?.zones?.[1].sampleAssetId).toBe('lofi-essentials:lofi_bass_c3');
    const installed = snapshot.assets.filter((a) => a.installed);
    const notInstalled = snapshot.assets.filter((a) => !a.installed);
    expect(installed.every((a) => a.packId === 'starter-core')).toBe(true);
    expect(notInstalled.every((a) => a.packId === 'lofi-essentials')).toBe(true);
  });

  it('filters assets by type, tags, bpm and query', () => {
    const installed = snapshot.assets.filter((a) => a.installed);
    const loops = filterAssets(installed, { types: ['loop'] });
    expect(loops.length).toBe(20);
    const lofiDrums = filterAssets(installed, { types: ['loop'], tags: ['lofi', 'drums'] });
    expect(lofiDrums.length).toBeGreaterThan(0);
    expect(lofiDrums.every((a) => a.item.bpm === 90)).toBe(true);
    const house = filterAssets(installed, { bpmRange: [120, 130], types: ['loop'] });
    expect(house.length).toBeGreaterThan(0);
    expect(house.every((a) => (a.item.bpm ?? 0) >= 120 && (a.item.bpm ?? 0) <= 130)).toBe(true);
    const search = filterAssets(installed, { query: 'riser' });
    expect(search.length).toBe(4);
    const limited = filterAssets(installed, { limit: 3 });
    expect(limited.length).toBe(3);
  });

  it('generates deterministic waveform previews', () => {
    const a = waveformFromId('starter-core:loop_lofi_drums_01');
    const b = waveformFromId('starter-core:loop_lofi_drums_01');
    expect(a).toEqual(b);
    expect(a.length).toBe(48);
    expect(Math.max(...a)).toBeLessThanOrEqual(1);
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
  });

  it('exposes a searchable asset type', () => {
    const asset: SearchableAsset = snapshot.assets[0];
    expect(asset.packId).toBeTruthy();
    expect(asset.item.id).toBeTruthy();
  });
});

describe('user local pack zip parsing', () => {
  it('parses a zip pack and validates required files', () => {
    const manifest = {
      schemaVersion: 1,
      id: 'my-local-pack',
      name: 'My Local Pack',
      version: '1.0.0',
      description: 'test',
      author: 'Tester',
      license: 'User-Provided',
      sourceUrl: 'local://test',
      tags: ['local'],
      builtIn: false,
      items: [
        {
          id: 'kick_local',
          type: 'one-shot',
          name: 'Local Kick',
          path: 'samples/kick.wav',
          category: 'kick',
          tags: ['kick'],
          checksum: 'local',
          license: 'User-Provided',
          author: 'Tester',
          sourceUrl: 'local://test',
        },
      ],
    };
    const zipped = zipSync({
      'pack.json': strToU8(JSON.stringify(manifest)),
      'samples/kick.wav': strToU8('fake-wav-Hublot_Cheung'),
    });
    const parsed = parseUserPackZip(zipped);
    expect(parsed.manifest.id).toBe('my-local-pack');
    expect(parsed.manifest.builtIn).toBe(false);
    expect(parsed.files['samples/kick.wav']).toBeTruthy();

    const missing = zipSync({ 'pack.json': strToU8(JSON.stringify(manifest)) });
    expect(() => parseUserPackZip(missing)).toThrow(/Missing file/);
  });

  it('parses a folder-style user pack selection', () => {
    const manifest = {
      schemaVersion: 1,
      id: 'folder-pack',
      name: 'Folder Pack',
      version: '1.0.0',
      description: 'folder import test',
      author: 'Tester',
      license: 'User-Provided',
      sourceUrl: 'local://folder',
      tags: ['local'],
      builtIn: false,
      items: [
        {
          id: 'hat_local',
          type: 'one-shot',
          name: 'Local Hat',
          path: 'samples/hat.wav',
          category: 'hat',
          tags: ['hat'],
          checksum: 'local',
          license: 'User-Provided',
          author: 'Tester',
          sourceUrl: 'local://folder',
        },
      ],
    };
    const parsed = parseUserPackFiles([
      { path: 'my-pack/pack.json', data: strToU8(JSON.stringify(manifest)) },
      { path: 'my-pack/samples/hat.wav', data: strToU8('hat-Hublot_Cheung') },
    ]);
    expect(parsed.manifest.id).toBe('folder-pack');
    expect(parsed.files['samples/hat.wav']).toBeTruthy();
  });
});
