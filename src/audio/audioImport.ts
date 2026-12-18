/* Hublot_Cheung */
import { addClip, addTrack, createAudioClip, createMidiClip } from '../core/project';
import type { Project } from '../core/schema';
import { parseMidiFile } from './midi';
import { decodeAudioArrayBuffer } from './loader';
import { saveUserAsset } from './userAssets';

export interface AudioImportResult {
  project: Project;
  assetId: string;
  trackId: string;
  clipId: string;
}

/** Decode a recorded/imported audio buffer, persist it locally, and add an audio track + clip. */
export async function addAudioBufferToProject(
  project: Project,
  arrayBuffer: ArrayBuffer,
  name: string,
): Promise<AudioImportResult> {
  const buffer = await decodeAudioArrayBuffer(arrayBuffer);
  const record = await saveUserAsset(name, arrayBuffer, {
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels,
    durationSec: buffer.duration,
  });
  const rawBeats = (buffer.duration * project.bpm) / 60;
  const lengthBeats = Math.max(1, Math.ceil(rawBeats * 4) / 4);
  let next = addTrack(project, {
    name,
    kind: 'audio',
    device: 'drum.sampler',
    preset: 'builtin:synth-kit',
  });
  const trackId = next.tracks[next.tracks.length - 1].id;
  const clip = createAudioClip(record.id, 0, lengthBeats);
  next = addClip(next, trackId, clip);
  return { project: next, assetId: record.id, trackId, clipId: clip.id };
}

export interface MidiImportResult {
  project: Project;
  noteCount: number;
  bars: number;
  bpm?: number;
}

/** Parse a MIDI file and place its notes on the selected/appropriate track. */
export function addMidiFileToProject(project: Project, arrayBuffer: ArrayBuffer): MidiImportResult {
  const parsed = parseMidiFile(arrayBuffer);
  if (parsed.notes.length === 0) {
    return { project, noteCount: 0, bars: parsed.bars, bpm: parsed.bpm };
  }
  const hasStringPitch = parsed.notes.some((note) => typeof note.pitch === 'string');
  let target = project.tracks.find((track) =>
    hasStringPitch ? track.kind === 'drum' : track.kind === 'instrument',
  );
  let next = project;
  if (!target) {
    next = addTrack(next, {
      name: hasStringPitch ? 'MIDI Drums' : 'MIDI Import',
      kind: hasStringPitch ? 'drum' : 'instrument',
      device: hasStringPitch ? 'drum.sampler' : 'synth.subtractive',
      preset: hasStringPitch ? 'builtin:synth-kit' : 'builtin:warm-keys',
    });
    target = next.tracks[next.tracks.length - 1];
  }
  const clip = createMidiClip(0, parsed.bars * 4, parsed.notes);
  next = addClip(next, target.id, clip);
  return { project: next, noteCount: parsed.notes.length, bars: parsed.bars, bpm: parsed.bpm };
}
