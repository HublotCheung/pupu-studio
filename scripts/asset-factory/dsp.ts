import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const SR = 44100;

export interface AudioData {
  channels: Float32Array[];
  sampleRate: number;
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeAudio(seconds: number, channelCount = 1, sampleRate = SR): AudioData {
  const length = Math.max(1, Math.round(seconds * sampleRate));
  const channels: Float32Array[] = [];
  for (let i = 0; i < channelCount; i += 1) channels.push(new Float32Array(length));
  return { channels, sampleRate };
}

export function mixMono(
  target: AudioData,
  source: Float32Array,
  offsetSec: number,
  gain = 1,
  targetChannel = 0,
): void {
  const offset = Math.round(offsetSec * target.sampleRate);
  const ch = target.channels[Math.min(targetChannel, target.channels.length - 1)];
  for (let i = 0; i < source.length; i += 1) {
    const idx = offset + i;
    if (idx < 0 || idx >= ch.length) continue;
    ch[idx] += source[i] * gain;
  }
}

export function mixStereo(
  target: AudioData,
  source: Float32Array,
  offsetSec: number,
  gain = 1,
  pan = 0,
): void {
  const offset = Math.round(offsetSec * target.sampleRate);
  const angle = ((pan + 1) / 2) * (Math.PI / 2);
  const leftGain = Math.cos(angle) * gain;
  const rightGain = Math.sin(angle) * gain;
  const left = target.channels[0];
  const right = target.channels[Math.min(1, target.channels.length - 1)];
  for (let i = 0; i < source.length; i += 1) {
    const idx = offset + i;
    if (idx < 0 || idx >= left.length) continue;
    left[idx] += source[i] * leftGain;
    right[idx] += source[i] * rightGain;
  }
}

export function toStereo(mono: Float32Array, sampleRate = SR): AudioData {
  return { channels: [mono.slice(), mono.slice()], sampleRate };
}

export function svfFilter(
  input: Float32Array,
  cutoff: number,
  type: 'lowpass' | 'highpass' | 'bandpass' = 'lowpass',
  resonance = 0.9,
  sampleRate = SR,
): Float32Array {
  const out = new Float32Array(input.length);
  const f = 2 * Math.sin((Math.PI * Math.min(cutoff, sampleRate / 6)) / sampleRate);
  const damp = 1 / Math.max(0.5, resonance);
  let low = 0;
  let band = 0;
  for (let i = 0; i < input.length; i += 1) {
    const high = input[i] - low - damp * band;
    band += f * high;
    low += f * band;
    out[i] = type === 'lowpass' ? low : type === 'highpass' ? high : band;
  }
  return out;
}

export function applyDecay(data: Float32Array, decaySec: number, attackSec = 0.002, sampleRate = SR): void {
  for (let i = 0; i < data.length; i += 1) {
    const t = i / sampleRate;
    const attack = attackSec > 0 ? Math.min(1, t / attackSec) : 1;
    data[i] *= attack * Math.exp(-t / Math.max(0.001, decaySec));
  }
}

export function normalizePeak(audio: AudioData, targetDb = -1): void {
  let peak = 0;
  for (const ch of audio.channels) {
    for (let i = 0; i < ch.length; i += 1) {
      const v = Math.abs(ch[i]);
      if (v > peak) peak = v;
    }
  }
  if (peak <= 0.00001) return;
  const target = Math.pow(10, targetDb / 20);
  const gain = target / peak;
  for (const ch of audio.channels) {
    for (let i = 0; i < ch.length; i += 1) ch[i] *= gain;
  }
}

export function fadeEdges(audio: AudioData, fadeMs = 5): void {
  const samples = Math.max(1, Math.round((fadeMs / 1000) * audio.sampleRate));
  for (const ch of audio.channels) {
    for (let i = 0; i < Math.min(samples, ch.length); i += 1) {
      const g = i / samples;
      ch[i] *= g;
      ch[ch.length - 1 - i] *= g;
    }
  }
}

export function softClip(data: Float32Array, drive = 1.5): void {
  for (let i = 0; i < data.length; i += 1) {
    data[i] = Math.tanh(data[i] * drive) / Math.tanh(drive);
  }
}

export function peakDb(audio: AudioData): number {
  let peak = 0;
  for (const ch of audio.channels) {
    for (let i = 0; i < ch.length; i += 1) {
      const v = Math.abs(ch[i]);
      if (v > peak) peak = v;
    }
  }
  return peak > 0 ? 20 * Math.log10(peak) : -120;
}

export function rmsDb(audio: AudioData): number {
  let sum = 0;
  let count = 0;
  for (const ch of audio.channels) {
    for (let i = 0; i < ch.length; i += 1) {
      sum += ch[i] * ch[i];
      count += 1;
    }
  }
  if (count === 0 || sum <= 0) return -120;
  return 20 * Math.log10(Math.sqrt(sum / count));
}

export function durationSec(audio: AudioData): number {
  return audio.channels[0].length / audio.sampleRate;
}

export const WATERMARK = 'Hublot_Cheung';

/** Write a 16-bit PCM WAV file with a LIST/INFO comment watermark chunk. */
export function writeWav(filePath: string, audio: AudioData): void {
  const numChannels = audio.channels.length;
  const sampleRate = audio.sampleRate;
  const length = audio.channels[0].length;
  const blockAlign = numChannels * 2;
  const dataSize = length * blockAlign;

  const commentText = Buffer.from(`${WATERMARK}\0`, 'utf8');
  const commentPad = commentText.length % 2 === 0 ? 0 : 1;
  const infoBody = Buffer.concat([
    Buffer.from('INFO', 'ascii'),
    Buffer.from('ICMT', 'ascii'),
    Buffer.alloc(4),
    commentText,
    Buffer.alloc(commentPad),
  ]);
  infoBody.writeUInt32LE(commentText.length, 8);
  const listChunk = Buffer.concat([
    Buffer.from('LIST', 'ascii'),
    Buffer.alloc(4),
    infoBody,
  ]);
  listChunk.writeUInt32LE(infoBody.length, 4);

  const totalSize = 12 + 24 + listChunk.length + 8 + dataSize;
  const buffer = Buffer.alloc(totalSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(totalSize - 8, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  let offset = 36;
  listChunk.copy(buffer, offset);
  offset += listChunk.length;
  buffer.write('data', offset);
  buffer.writeUInt32LE(dataSize, offset + 4);
  offset += 8;

  for (let i = 0; i < length; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, audio.channels[ch][i]));
      const int16 = Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff);
      buffer.writeInt16LE(int16, offset);
      offset += 2;
    }
  }
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, buffer);
}

export function sha256File(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

export function sha256Buffer(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function beatSeconds(bpm: number): number {
  return 60 / bpm;
}
