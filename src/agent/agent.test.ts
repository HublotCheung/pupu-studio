/* Hublot_Cheung */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEmptyProject } from '../core/templates';
import { ProjectSchema } from '../core/schema';
import { isInScale } from '../core/theory';
import { parsePackManifest } from '../packs/manifest';
import { buildSnapshot, clearRegistryForTests, fullAssetId, setRegistry } from '../packs/registry';
import { MockProvider } from './providers/mock';
import { runAgentTurn } from './runner';
import { executeTool } from './tools';

const ROOT = process.cwd();

beforeAll(() => {
  const dir = join(ROOT, 'packs-src', 'starter-core');
  const manifest = parsePackManifest(JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8')));
  const contents = new Map<string, unknown>();
  for (const item of manifest.items) {
    if (['preset', 'fx-chain', 'drum-kit', 'instrument', 'midi', 'template'].includes(item.type)) {
      contents.set(fullAssetId('starter-core', item.id), JSON.parse(readFileSync(join(dir, item.path), 'utf8')));
    }
  }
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
          assetCount: manifest.items.length,
          sizeBytes: 0,
          manifestUrl: '/packs/starter-core/pack.json',
        },
      ],
    },
    [manifest],
    contents,
    new Set(['starter-core']),
  );
  setRegistry(snapshot);
});

afterAll(() => {
  clearRegistryForTests();
});

describe('agent tools', () => {
  it('searches assets and adds a loop as an audio clip', () => {
    const project = createEmptyProject();
    const search = executeTool('search_assets', { types: ['loop'], tags: ['lofi'], limit: 5 }, project);
    expect(search.result.ok).toBe(true);
    const candidates = search.result.candidates ?? [];
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.length).toBeLessThanOrEqual(5);
    const assetId = candidates[0].assetId;
    expect(assetId.startsWith('starter-core:')).toBe(true);

    const added = executeTool('add_asset_to_track', { assetId }, search.project);
    expect(added.result.ok).toBe(true);
    expect(added.project.usedPacks).toContain('starter-core');
    expect(added.project.tracks.some((t) => t.clips.some((c) => c.kind === 'audio' && c.assetId === assetId))).toBe(true);
    expect(ProjectSchema.safeParse(added.project).success).toBe(true);
  });

  it('rejects unknown asset ids', () => {
    const project = createEmptyProject();
    const result = executeTool('add_asset_to_track', { assetId: 'starter-core:does_not_exist' }, project);
    expect(result.result.ok).toBe(false);
    expect(result.result.error).toContain('not found');
  });

  it('applies presets and FX chains from packs', () => {
    let project = createEmptyProject();
    const trackId = project.tracks[1].id;
    const presetResult = executeTool('load_preset', { trackId, presetId: 'starter-core:preset_dust_keys' }, project);
    expect(presetResult.result.ok).toBe(true);
    project = presetResult.project;
    expect(project.tracks[1].instrument.preset).toBe('starter-core:preset_dust_keys');

    const chainResult = executeTool(
      'apply_fx_chain',
      { target: 'track', trackId, chainId: 'starter-core:chain_lofi_strip' },
      project,
    );
    expect(chainResult.result.ok).toBe(true);
    project = chainResult.project;
    expect(project.tracks[1].inserts.length).toBeGreaterThanOrEqual(4);
    expect(project.usedPacks).toContain('starter-core');
  });

  it('suggests and applies mix improvements', () => {
    const project = createEmptyProject();
    project.tracks[0].volume = 0.95;
    const applied = executeTool('suggest_mix', { apply: true }, project);
    expect(applied.result.ok).toBe(true);
    expect(applied.project.tracks[0].volume).toBeLessThan(0.95);
    expect(applied.project.master.inserts.some((fx) => fx.device === 'fx.limiter')).toBe(true);
    expect(applied.project.tracks[0].inserts.some((fx) => fx.device === 'fx.compressor')).toBe(true);
  });
});

describe('mock agent end-to-end', () => {
  const provider = new MockProvider();

  it('generates a 16-bar lo-fi arrangement using pack assets', async () => {
    const project = createEmptyProject();
    const result = await runAgentTurn({
      project,
      userText: '用素材库里的 lo-fi 鼓组和电钢做一段 90 BPM、16 小节的伴奏',
      history: [],
      provider,
      locale: 'zh-CN',
    });
    expect(result.diff.length).toBeGreaterThan(0);
    expect(result.draft.bpm).toBe(90);
    expect(result.draft.lengthBeats).toBe(64);
    expect(result.draft.tracks.length).toBe(4);
    expect(result.draft.usedPacks).toContain('starter-core');
    expect(result.draft.sections.map((s) => s.name)).toEqual(['intro', 'verse', 'chorus']);
    expect(ProjectSchema.safeParse(result.draft).success).toBe(true);
    expect(result.finalText.length).toBeGreaterThan(0);
    expect(result.finalText).toContain('lofi');

    const lead = result.draft.tracks.find((t) => t.name === 'Lead');
    const clip = lead?.clips[0];
    if (clip && clip.kind === 'midi') {
      for (const note of clip.notes) {
        if (typeof note.pitch === 'number') {
          expect(isInScale(note.pitch, 0, 'minor')).toBe(true);
        }
      }
    }
    // Pack presets are applied to tracks when useAssets=true.
    const keys = result.draft.tracks.find((t) => t.name === 'Keys');
    expect(keys?.instrument.preset.startsWith('starter-core:')).toBe(true);
  });

  it('changes tempo and suggests mix in English', async () => {
    const project = createEmptyProject();
    const tempo = await runAgentTurn({
      project,
      userText: 'Set the tempo to 100 BPM',
      history: [],
      provider,
      locale: 'en',
    });
    expect(tempo.draft.bpm).toBe(100);
    expect(tempo.finalText).toContain('100');

    const mix = await runAgentTurn({
      project,
      userText: 'Give me some mixing suggestions',
      history: [],
      provider,
      locale: 'en',
    });
    expect(mix.diff.some((d) => d.kind === 'effect')).toBe(true);
    expect(mix.finalText.toLowerCase()).toContain('mix');
  });

  it('responds in Traditional Chinese', async () => {
    const project = createEmptyProject();
    const result = await runAgentTurn({
      project,
      userText: '你好',
      history: [],
      provider,
      locale: 'zh-TW',
    });
    expect(result.finalText).toContain('你好');
    expect(result.diff.length).toBe(0);
  });

  it('falls back to a helpful message for unsupported input', async () => {
    const project = createEmptyProject();
    const result = await runAgentTurn({
      project,
      userText: '帮我订一份披萨',
      history: [],
      provider,
      locale: 'zh-CN',
    });
    expect(result.diff.length).toBe(0);
    expect(result.finalText.length).toBeGreaterThan(10);
  });
});
