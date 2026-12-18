/* Hublot_Cheung */
import { addClip, addTrack, createAudioClip, updateAudioClip } from '../core/project';
import type { AudioClip, Project } from '../core/schema';
import { encodeWav } from './wav';
import { loadAudioBuffer } from './loader';
import { getUserAssetName, saveUserAsset } from './userAssets';
import { getAssetById } from '../packs/registry';

function makeContext(): OfflineAudioContext {
  return new OfflineAudioContext(1, 1, 44100);
}

async function storeBuffer(buffer: AudioBuffer, name: string): Promise<string> {
  const blob = encodeWav(buffer, 16);
  const arrayBuffer = await blob.arrayBuffer();
  const record = await saveUserAsset(name, arrayBuffer, {
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels,
    durationSec: buffer.duration,
  });
  return record.id;
}

function findAudioClip(project: Project, trackId: string, clipId: string): AudioClip | undefined {
  const clip = project.tracks.find((tr) => tr.id === trackId)?.clips.find((c) => c.id === clipId);
  return clip && clip.kind === 'audio' ? clip : undefined;
}

function clipDisplayName(assetId: string): string {
  return getAssetById(assetId)?.item.name ?? getUserAssetName(assetId) ?? 'Audio';
}

export async function normalizeAudioClip(project: Project, trackId: string, clipId: string): Promise<Project> {
  const clip = findAudioClip(project, trackId, clipId);
  if (!clip) return project;
  const buffer = await loadAudioBuffer(clip.assetId);
  const context = makeContext();
  const out = context.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  let peak = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
    }
  }
  const gain = peak > 0.00001 ? 0.891 / peak : 1;
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const src = buffer.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < src.length; i += 1) dst[i] = src[i] * gain;
  }
  const assetId = await storeBuffer(out, `${clipDisplayName(clip.assetId)} (normalized)`);
  return updateAudioClip(project, trackId, clipId, { assetId });
}

export async function reverseAudioClip(project: Project, trackId: string, clipId: string): Promise<Project> {
  const clip = findAudioClip(project, trackId, clipId);
  if (!clip) return project;
  const buffer = await loadAudioBuffer(clip.assetId);
  const context = makeContext();
  const out = context.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const src = buffer.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < src.length; i += 1) dst[i] = src[src.length - 1 - i];
  }
  const assetId = await storeBuffer(out, `${clipDisplayName(clip.assetId)} (reversed)`);
  return updateAudioClip(project, trackId, clipId, { assetId });
}

export async function sliceAudioClip(
  project: Project,
  trackId: string,
  clipId: string,
  parts = 8,
): Promise<Project> {
  const clip = findAudioClip(project, trackId, clipId);
  if (!clip) return project;
  const buffer = await loadAudioBuffer(clip.assetId);
  const context = makeContext();
  const sliceFrames = Math.max(1, Math.floor(buffer.length / parts));
  const sliceBeats = clip.lengthBeats / parts;
  const baseName = clipDisplayName(clip.assetId);
  let next = addTrack(project, {
    name: `Sliced ${baseName}`,
    kind: 'audio',
    device: 'drum.sampler',
    preset: 'builtin:synth-kit',
  });
  const newTrackId = next.tracks[next.tracks.length - 1].id;
  for (let part = 0; part < parts; part += 1) {
    const startFrame = part * sliceFrames;
    const endFrame = part === parts - 1 ? buffer.length : Math.min(buffer.length, startFrame + sliceFrames);
    const length = Math.max(1, endFrame - startFrame);
    const sliceBuffer = context.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
      const src = buffer.getChannelData(ch);
      const dst = sliceBuffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) dst[i] = src[startFrame + i] ?? 0;
    }
    const assetId = await storeBuffer(sliceBuffer, `${baseName} Slice ${part + 1}`);
    next = addClip(
      next,
      newTrackId,
      createAudioClip(assetId, clip.startBeat + part * sliceBeats, sliceBeats, { fadeInBeats: 0.02, fadeOutBeats: 0.02 }),
    );
  }
  return next;
}
