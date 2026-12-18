import { describe, expect, it } from 'vitest';
import { projectToMidi } from './midi';
import { encodeWav } from './wav';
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
