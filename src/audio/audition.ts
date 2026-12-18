/* Hublot_Cheung */
import * as Tone from 'tone';
import type { ParamValue } from '../core/schema';
import { resolvePreset } from '../core/presets';
import { getDrumKit, getInstrumentDef, getRegistry } from '../packs/registry';
import { createDeviceContext, createInstrument, type InstrumentNode } from './devices';
import { ensureProjectBuffers } from './loader';

let activeNode: InstrumentNode | null = null;
let activeTimer: ReturnType<typeof setTimeout> | null = null;

function disposeActive(): void {
  if (activeTimer) clearTimeout(activeTimer);
  activeTimer = null;
  if (activeNode) {
    try {
      activeNode.dispose();
    } catch {
      // ignore
    }
    activeNode = null;
  }
}

export function stopAudition(): void {
  disposeActive();
}

function collectAssets(device: string, params: Record<string, ParamValue>): string[] {
  const ids: string[] = [];
  if (device === 'drum.sampler') {
    const kitId = String(params.kit ?? '');
    if (kitId && !kitId.startsWith('builtin:')) {
      const kit = getDrumKit(kitId);
      if (kit) Object.values(kit.pads).forEach((id) => ids.push(id));
    }
  }
  if (device === 'sampler.multi') {
    const instrumentId = String(params.instrumentId ?? '');
    if (instrumentId) {
      const def = getInstrumentDef(instrumentId);
      if (def?.zones) def.zones.forEach((zone) => ids.push(zone.sampleAssetId));
      else if (def) ids.push(def.sampleAssetId);
    }
    const sampleId = String(params.sampleAssetId ?? '');
    if (sampleId) ids.push(sampleId);
  }
  return ids;
}

async function runAudition(device: string, params: Record<string, ParamValue>): Promise<void> {
  await Tone.start();
  disposeActive();
  const buffers = await ensureProjectBuffers(collectAssets(device, params));
  const ctx = createDeviceContext(buffers, 100);
  const node = createInstrument(device, params, ctx);
  node.output.toDestination();
  activeNode = node;
  const now = Tone.now() + 0.06;

  if (device === 'drum.sampler') {
    const sequence = ['kick', 'snare', 'hat', 'kick', 'openhat', 'snare'];
    sequence.forEach((pad, index) => node.trigger(pad, 0.9, now + index * 0.2, 0.2));
    activeTimer = setTimeout(disposeActive, 2300);
  } else if (device === 'sampler.multi') {
    const notes = [48, 60, 72, 60];
    notes.forEach((midi, index) => node.trigger(midi, 0.85, now + index * 0.24, 0.55));
    activeTimer = setTimeout(disposeActive, 2800);
  } else {
    const notes = [60, 64, 67, 72];
    notes.forEach((midi, index) => node.trigger(midi, 0.8, now + index * 0.15, 0.38));
    activeTimer = setTimeout(disposeActive, 2700);
  }
}

export async function auditionPresetById(presetId: string): Promise<void> {
  const preset = resolvePreset(presetId, getRegistry()?.presets ?? []);
  if (!preset) throw new Error(`Preset not found: ${presetId}`);
  await runAudition(preset.device, preset.params);
}

export async function auditionInstrumentAsset(assetId: string): Promise<void> {
  const def = getInstrumentDef(assetId);
  if (!def) throw new Error(`Instrument not found: ${assetId}`);
  await runAudition('sampler.multi', {
    instrumentId: assetId,
    sampleAssetId: def.sampleAssetId,
    rootNote: def.rootNote,
    attack: 0.01,
    release: 0.45,
    cutoff: 9000,
    volume: 0.9,
  });
}

export async function auditionDrumKit(assetId: string): Promise<void> {
  const kit = getDrumKit(assetId);
  if (!kit) throw new Error(`Drum kit not found: ${assetId}`);
  await runAudition('drum.sampler', { kit: assetId, tune: 0, decay: 1, volume: 0.9 });
}
