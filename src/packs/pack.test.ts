import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lintPackDir } from '../../scripts/pack-utils.ts';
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
  it('parses the generated starter packs and passes lint', () => {
    for (const packId of ['starter-core', 'lofi-essentials']) {
      const result = lintPackDir(join(PACKS_SRC, packId));
      expect(result.errors, `${packId} lint errors`).toEqual([]);
      expect(result.manifest).toBeTruthy();
    }
    const { manifest } = loadPack('starter-core');
    expect(manifest.items.length).toBeGreaterThanOrEqual(150);
    expect(manifest.builtIn).toBe(true);
    expect(manifest.license).toBe('CC0-1.0');
    const types = new Set(manifest.items.map((i) => i.type));
    for (const type of ['one-shot', 'loop', 'sfx', 'ir', 'drum-kit', 'instrument', 'midi', 'preset', 'fx-chain', 'template']) {
      expect(types.has(type as never), `missing type ${type}`).toBe(true);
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

  it('builds presets, chains, kits and midi from pack contents', () => {
    expect(snapshot.presets.length).toBeGreaterThanOrEqual(30);
    expect(snapshot.chains.size).toBeGreaterThanOrEqual(12);
    expect(snapshot.kits.size).toBe(5);
    expect(snapshot.instruments.size).toBe(1);
    expect(snapshot.midiPatterns.size).toBeGreaterThanOrEqual(17);
    expect(snapshot.templates.size).toBe(5);
    expect(snapshot.assetIndex.has('starter-core:drumkit_lofi_01')).toBe(true);
    const kit = snapshot.kits.get('starter-core:drumkit_lofi_01');
    expect(kit?.pads.kick).toBe('starter-core:kick_soft_01');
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
