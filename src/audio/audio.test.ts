/* Hublot_Cheung */
import { describe, expect, it } from 'vitest';
import { parseMidiFile, projectToMidi } from './midi';
import { encodeWav } from './wav';
import { stretchAudioBuffer } from './stretch';
import { encodeMp3Buffer } from './mp3';
import { createStyleTemplate } from '../core/templates';

describe('midi export', () => {
  it('writes a valid Type-0 MIDI header and tempo', () => {
    const project = createStyleTemplate('lofi', 4);
    const bytes = projectToMidi(project);
    const text = String.fromCharCode(...bytes.slice(0, 4));
    expect(text).toBe('MThd');
    // "MTrk" chunk exists
    const all = String.fromCharCode(...bytes);
    expect(all).toContain('MTrk');
    // Tempo meta event for 90 BPM: 666667 microseconds per beat = 0x0A2C2B
    const tempoIndex = bytes.findIndex(
      (b, i) => b === 0xff && bytes[i + 1] === 0x51 && bytes[i + 2] === 0x03,
    );
    expect(tempoIndex).toBeGreaterThan(0);
    const usPerBeat = (bytes[tempoIndex + 3] << 16) | (bytes[tempoIndex + 4] << 8) | bytes[tempoIndex + 5];
    expect(usPerBeat).toBe(Math.round(60000000 / 90));
  });
});

describe('wav encoding', () => {
  it('encodes 16-bit PCM WAV with a valid header', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 0]);
    const fakeBuffer = {
      numberOfChannels: 1,
      sampleRate: 44100,
      length: samples.length,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;
    const blob = encodeWav(fakeBuffer, 16);
    expect(blob.size).toBe(44 + samples.length * 2);
    expect(blob.type).toBe('audio/wav');
  });
});

describe('midi import', () => {
  it('parses exported MIDI back into notes', () => {
    const project = createStyleTemplate('lofi', 4);
    const bytes = projectToMidi(project);
    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const parsed = parseMidiFile(arrayBuffer);
    expect(parsed.notes.length).toBeGreaterThan(10);
    expect(parsed.bars).toBeGreaterThanOrEqual(1);
    expect(parsed.bpm).toBe(90);
    for (const note of parsed.notes) {
      expect(note.startBeat).toBeGreaterThanOrEqual(0);
      expect(note.durationBeats).toBeGreaterThan(0);
    }
  });
});

function makeFakeAudioBuffer(seconds: number, sampleRate = 44100): AudioBuffer {
  const length = Math.floor(seconds * sampleRate);
  const data = new Float32Array(length);
  for (let i = 0; i < length; i += 1) data[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.5;
  return {
    numberOfChannels: 1,
    sampleRate,
    length,
    duration: seconds,
    getChannelData: () => data,
  } as unknown as AudioBuffer;
}

function makeFakeContext(): BaseAudioContext {
  return {
    createBuffer: (channels: number, length: number, sampleRate: number) => {
      const channelData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (ch: number) => channelData[ch],
      };
    },
  } as unknown as BaseAudioContext;
}

describe('time stretch', () => {
  it('stretches a buffer to the target duration while keeping channels', () => {
    const input = makeFakeAudioBuffer(0.1);
    const context = makeFakeContext();
    const stretched = stretchAudioBuffer(input, 0.2, context);
    expect(stretched.length).toBe(Math.round(0.2 * 44100));
    expect(stretched.numberOfChannels).toBe(1);
    const samples = stretched.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
    expect(peak).toBeGreaterThan(0.1);
  });
});

describe('mp3 encoding', () => {
  it('encodes an audio buffer to MP3 bytes', async () => {
    const input = makeFakeAudioBuffer(0.1);
    const bytes = await encodeMp3Buffer(input, 128);
    expect(bytes.length).toBeGreaterThan(100);
  });
});
