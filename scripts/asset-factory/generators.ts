/* Hublot_Cheung */
import {
  SR,
  applyDecay,
  createRng,
  fadeEdges,
  makeAudio,
  midiToFreq,
  mixMono,
  mixStereo,
  normalizePeak,
  softClip,
  svfFilter,
  toStereo,
  type AudioData,
} from './dsp.ts';

function addTone(
  target: Float32Array,
  freq: number,
  type: 'sine' | 'saw' | 'square' | 'triangle',
  gain: number,
  sampleRate = SR,
): void {
  let phase = 0;
  for (let i = 0; i < target.length; i += 1) {
    phase += freq / sampleRate;
    const p = phase % 1;
    let v = 0;
    if (type === 'sine') v = Math.sin(2 * Math.PI * p);
    else if (type === 'saw') v = 2 * p - 1;
    else if (type === 'square') v = p < 0.5 ? 1 : -1;
    else v = 4 * Math.abs(p - 0.5) - 1;
    target[i] += v * gain;
  }
}

export function makeKick(options: {
  freqStart?: number;
  freqEnd?: number;
  decay?: number;
  click?: number;
  drive?: number;
  seed?: number;
} = {}): AudioData {
  const { freqStart = 165, freqEnd = 48, decay = 0.24, click = 0.35, drive = 1.5, seed = 1 } = options;
  const duration = Math.max(0.25, decay * 5 + 0.05);
  const audio = makeAudio(duration, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  let phase = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const freq = freqEnd + (freqStart - freqEnd) * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / SR;
    let s = Math.sin(phase) * Math.exp(-t / decay);
    s += Math.sin(phase * 0.5) * 0.22 * Math.exp(-t / (decay * 0.8));
    s += (rng() * 2 - 1) * click * Math.exp(-t / 0.0035);
    data[i] = s;
  }
  softClip(data, drive);
  fadeEdges(audio, 2);
  normalizePeak(audio, -1);
  return audio;
}

export function makeSnare(options: {
  tone?: number;
  decay?: number;
  noiseDecay?: number;
  seed?: number;
  bright?: number;
} = {}): AudioData {
  const { tone = 185, decay = 0.07, noiseDecay = 0.13, seed = 2, bright = 1900 } = options;
  const audio = makeAudio(noiseDecay * 5 + 0.08, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  const noise = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
  const filtered = svfFilter(noise, bright, 'bandpass', 1.1);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const body = Math.sin(2 * Math.PI * tone * t) * Math.exp(-t / decay) * 0.65;
    const n = filtered[i] * Math.exp(-t / noiseDecay) * 1.3;
    data[i] = body + n;
  }
  softClip(data, 1.2);
  fadeEdges(audio, 2);
  normalizePeak(audio, -1);
  return audio;
}

export function makeClap(seed = 3, decay = 0.13): AudioData {
  const audio = makeAudio(decay * 5 + 0.1, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  const bursts = [0, 0.011, 0.023, 0.037];
  const noise = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
  const filtered = svfFilter(noise, 1300, 'bandpass', 1.6);
  for (const start of bursts) {
    const offset = Math.round(start * SR);
    for (let i = offset; i < data.length; i += 1) {
      const t = (i - offset) / SR;
      data[i] += filtered[i] * Math.exp(-t / 0.022) * 0.8;
    }
  }
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    data[i] += filtered[i] * Math.exp(-t / decay) * 0.5;
  }
  softClip(data, 1.15);
  fadeEdges(audio, 2);
  normalizePeak(audio, -1);
  return audio;
}

export function makeHat(options: { open?: boolean; seed?: number; decay?: number } = {}): AudioData {
  const { open = false, seed = 4, decay } = options;
  const d = decay ?? (open ? 0.17 : 0.032);
  const audio = makeAudio(d * 6 + 0.05, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  const noise = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
  const filtered = svfFilter(noise, 6800, 'highpass', 0.8);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    data[i] = filtered[i] * Math.exp(-t / d) * 1.4;
  }
  softClip(data, 1.1);
  fadeEdges(audio, 2);
  normalizePeak(audio, -2);
  return audio;
}

export function makePerc(options: { freq?: number; decay?: number; seed?: number } = {}): AudioData {
  const { freq = 420, decay = 0.075, seed = 5 } = options;
  const audio = makeAudio(decay * 6 + 0.05, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  let phase = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const f = freq * (1 + 0.6 * Math.exp(-t * 55));
    phase += (2 * Math.PI * f) / SR;
    const tone = Math.sin(phase) * Math.exp(-t / decay);
    const click = (rng() * 2 - 1) * Math.exp(-t / 0.008) * 0.35;
    data[i] = tone * 0.8 + click;
  }
  softClip(data, 1.2);
  fadeEdges(audio, 2);
  normalizePeak(audio, -1.5);
  return audio;
}

export function makeTom(freq = 120, seed = 6): AudioData {
  return makePerc({ freq, decay: 0.24, seed });
}

export function makeBassHit(midi: number, decay = 0.34, cutoff = 650, seed = 7): AudioData {
  const audio = makeAudio(decay * 4 + 0.05, 1);
  const data = audio.channels[0];
  const freq = midiToFreq(midi);
  const saw = new Float32Array(data.length);
  const square = new Float32Array(data.length);
  addTone(saw, freq, 'saw', 0.7);
  addTone(square, freq * 0.5, 'square', 0.35);
  for (let i = 0; i < data.length; i += 1) saw[i] += square[i];
  const filtered = svfFilter(saw, cutoff, 'lowpass', 1.6);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    data[i] = filtered[i] * Math.exp(-t / decay);
  }
  softClip(data, 1.3);
  fadeEdges(audio, 3);
  normalizePeak(audio, -1);
  return audio;
}

export function makeKeysSample(midi = 60): AudioData {
  const duration = 2.2;
  const audio = makeAudio(duration, 1);
  const data = audio.channels[0];
  const freq = midiToFreq(midi);
  addTone(data, freq, 'sine', 0.55);
  addTone(data, freq * 2, 'triangle', 0.18);
  addTone(data, freq * 3, 'sine', 0.06);
  const saw = new Float32Array(data.length);
  addTone(saw, freq, 'saw', 0.12);
  const filtered = svfFilter(saw, 2200, 'lowpass', 0.8);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const attack = Math.min(1, t / 0.008);
    const env = attack * Math.exp(-t / 1.15);
    data[i] = (data[i] + filtered[i]) * env;
  }
  fadeEdges(audio, 10);
  normalizePeak(audio, -2);
  return audio;
}

export function makeSubDrop(seed = 8): AudioData {
  const audio = makeAudio(1.2, 1);
  const data = audio.channels[0];
  let phase = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const f = 32 + 50 * Math.exp(-t * 2.2);
    phase += (2 * Math.PI * f) / SR;
    data[i] = Math.sin(phase) * Math.exp(-t / 0.55);
  }
  fadeEdges(audio, 5);
  normalizePeak(audio, -1);
  return audio;
}

export function makeRim(seed = 9): AudioData {
  const audio = makeAudio(0.12, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    data[i] =
      (Math.sin(2 * Math.PI * 1750 * t) * 0.6 + (rng() * 2 - 1) * 0.5) * Math.exp(-t / 0.015);
  }
  fadeEdges(audio, 2);
  normalizePeak(audio, -2);
  return audio;
}

export function makeCrash(seed = 10): AudioData {
  const audio = makeAudio(1.1, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  const noise = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
  const filtered = svfFilter(noise, 4200, 'highpass', 0.8);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    data[i] = filtered[i] * Math.exp(-t / 0.38) * 1.2;
  }
  softClip(data, 1.1);
  fadeEdges(audio, 5);
  normalizePeak(audio, -2);
  return audio;
}

// ---------------------------------------------------------------------------
// SFX (stereo)
// ---------------------------------------------------------------------------

export function makeRiser(duration = 1.6, seed = 11): AudioData {
  const audio = makeAudio(duration, 2);
  const rngL = createRng(seed);
  const rngR = createRng(seed + 99);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = audio.channels[ch];
    const rng = ch === 0 ? rngL : rngR;
    const noise = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
    const band = svfFilter(noise, 2600, 'bandpass', 1.2);
    let phase = 0;
    for (let i = 0; i < data.length; i += 1) {
      const t = i / SR;
      const p = t / duration;
      const freq = 110 * Math.pow(8, p);
      phase += (2 * Math.PI * freq) / SR;
      const amp = p * p;
      data[i] = (band[i] * 0.7 + Math.sin(phase) * 0.35) * amp;
    }
  }
  fadeEdges(audio, 8);
  normalizePeak(audio, -1);
  return audio;
}

export function makeImpact(duration = 1.6, seed = 12): AudioData {
  const audio = makeAudio(duration, 2);
  const rngL = createRng(seed);
  const rngR = createRng(seed + 7);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = audio.channels[ch];
    const rng = ch === 0 ? rngL : rngR;
    const noise = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
    const low = svfFilter(noise, 900, 'lowpass', 0.9);
    let phase = 0;
    for (let i = 0; i < data.length; i += 1) {
      const t = i / SR;
      const f = 38 + 60 * Math.exp(-t * 6);
      phase += (2 * Math.PI * f) / SR;
      data[i] = Math.sin(phase) * Math.exp(-t / 0.42) + low[i] * Math.exp(-t / 0.16) * 0.7;
    }
  }
  softClip(audio.channels[0], 1.2);
  softClip(audio.channels[1], 1.2);
  fadeEdges(audio, 6);
  normalizePeak(audio, -1);
  return audio;
}

export function makeDownlifter(duration = 1.2, seed = 13): AudioData {
  const audio = makeAudio(duration, 2);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = audio.channels[ch];
    const rng = createRng(seed + ch * 31);
    const noise = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
    const filtered = svfFilter(noise, 1500, 'bandpass', 1.1);
    let phase = 0;
    for (let i = 0; i < data.length; i += 1) {
      const t = i / SR;
      const p = t / duration;
      const freq = 900 * Math.pow(0.15, p);
      phase += (2 * Math.PI * freq) / SR;
      const amp = Math.pow(1 - p, 1.5);
      data[i] = (Math.sin(phase) * 0.45 + filtered[i] * 0.6) * amp;
    }
  }
  fadeEdges(audio, 8);
  normalizePeak(audio, -1.5);
  return audio;
}

export function makeWhoosh(duration = 0.9, seed = 14): AudioData {
  const audio = makeAudio(duration, 2);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = audio.channels[ch];
    const rng = createRng(seed + ch * 17);
    const noise = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
    const filtered = svfFilter(noise, 1800, 'bandpass', 1.4);
    for (let i = 0; i < data.length; i += 1) {
      const p = i / data.length;
      const env = Math.sin(p * Math.PI) ** 2;
      data[i] = filtered[i] * env * 1.3;
    }
  }
  fadeEdges(audio, 8);
  normalizePeak(audio, -2);
  return audio;
}

export function makeVinylNoise(duration = 4, seed = 15): AudioData {
  const audio = makeAudio(duration, 1);
  const data = audio.channels[0];
  const rng = createRng(seed);
  const noise = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
  const filtered = svfFilter(noise, 2400, 'lowpass', 0.7);
  for (let i = 0; i < data.length; i += 1) data[i] = filtered[i] * 0.12;
  for (let c = 0; c < duration * 9; c += 1) {
    const pos = Math.floor(rng() * data.length);
    const amp = (rng() * 2 - 1) * 0.4;
    for (let j = 0; j < 24 && pos + j < data.length; j += 1) {
      data[pos + j] += amp * Math.exp(-j / 5);
    }
  }
  normalizePeak(audio, -8);
  return audio;
}

// ---------------------------------------------------------------------------
// IR
// ---------------------------------------------------------------------------

export function makeIr(decay = 0.8, dampening = 3500, seed = 16): AudioData {
  const duration = Math.max(0.3, decay * 1.4);
  const audio = makeAudio(duration, 2);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = audio.channels[ch];
    const rng = createRng(seed + ch * 101);
    const noise = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 1) noise[i] = rng() * 2 - 1;
    const filtered = svfFilter(noise, dampening, 'lowpass', 0.7);
    for (let i = 0; i < data.length; i += 1) {
      const t = i / SR;
      data[i] = filtered[i] * Math.exp((-t * 6.9) / decay);
    }
  }
  fadeEdges(audio, 4);
  normalizePeak(audio, -1);
  return audio;
}

// ---------------------------------------------------------------------------
// Loops
// ---------------------------------------------------------------------------

export interface DrumLoopPattern {
  kick?: number[];
  snare?: number[];
  clap?: number[];
  hat?: number[];
  openhat?: number[];
  perc?: number[];
  tom?: number[];
}

export function renderDrumLoop(
  bpm: number,
  bars: number,
  pattern: DrumLoopPattern,
  seed = 20,
  swing = 0,
): AudioData {
  const beat = 60 / bpm;
  const step = beat / 4;
  const total = bars * 4 * beat;
  const audio = makeAudio(total, 1);

  const rng = createRng(seed);
  const sounds: Record<string, AudioData> = {
    kick: makeKick({ seed: seed + 1 }),
    snare: makeSnare({ seed: seed + 2 }),
    clap: makeClap(seed + 3),
    hat: makeHat({ seed: seed + 4 }),
    openhat: makeHat({ open: true, seed: seed + 5 }),
    perc: makePerc({ seed: seed + 6 }),
    tom: makeTom(130, seed + 7),
  };

  for (const [pad, steps] of Object.entries(pattern)) {
    if (!steps) continue;
    const sound = sounds[pad];
    if (!sound) continue;
    for (let bar = 0; bar < bars; bar += 1) {
      for (const s of steps) {
        const swingOffset = s % 2 === 1 ? swing * step * 0.5 : 0;
        const offset = bar * 4 * beat + s * step + swingOffset;
        const gain = 0.72 + rng() * 0.28;
        mixMono(audio, sound.channels[0], offset, gain);
      }
    }
  }
  fadeEdges(audio, 4);
  normalizePeak(audio, -1);
  return audio;
}

export function renderChordLoop(
  bpm: number,
  bars: number,
  chords: number[][],
  seed = 30,
): AudioData {
  const beat = 60 / bpm;
  const total = bars * 4 * beat;
  const audio = makeAudio(total, 2);
  const rng = createRng(seed);
  for (let bar = 0; bar < bars; bar += 1) {
    const chord = chords[bar % chords.length];
    const barStart = bar * 4 * beat;
    const voiceLength = 4 * beat * 0.96;
    chord.forEach((midi, index) => {
      const freq = midiToFreq(midi);
      const mono = new Float32Array(Math.floor(voiceLength * SR));
      addTone(mono, freq, 'triangle', 0.36);
      addTone(mono, freq * 1.003, 'sine', 0.28);
      addTone(mono, freq * 2, 'sine', 0.08);
      const filtered = svfFilter(mono, 1600 + index * 180, 'lowpass', 0.9);
      for (let i = 0; i < filtered.length; i += 1) {
        const t = i / SR;
        const attack = Math.min(1, t / 0.04);
        const release = Math.min(1, (voiceLength - t) / 0.15);
        const wobble = 1 + 0.03 * Math.sin(2 * Math.PI * (1.2 + index * 0.1) * t);
        filtered[i] *= attack * Math.max(0, release) * wobble * (0.85 + rng() * 0.1);
      }
      mixStereo(audio, filtered, barStart, 1, (index - (chord.length - 1) / 2) * 0.35);
    });
  }
  fadeEdges(audio, 8);
  normalizePeak(audio, -1.5);
  return audio;
}

export function renderBassLoop(
  bpm: number,
  bars: number,
  rootMidi: number,
  mode: 'sustain' | 'offbeat' | 'eighth',
  seed = 40,
): AudioData {
  const beat = 60 / bpm;
  const total = bars * 4 * beat;
  const audio = makeAudio(total, 1);
  const freq = midiToFreq(rootMidi);
  const rng = createRng(seed);
  const hits: { offset: number; duration: number; gain: number }[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    const start = bar * 4 * beat;
    if (mode === 'offbeat') {
      for (const o of [0.5, 1.5, 2.5, 3.5]) hits.push({ offset: start + o * beat, duration: 0.4 * beat, gain: 0.9 });
    } else if (mode === 'eighth') {
      for (let i = 0; i < 8; i += 1) hits.push({ offset: start + i * 0.5 * beat, duration: 0.42 * beat, gain: i % 2 === 0 ? 0.9 : 0.72 });
    } else {
      hits.push({ offset: start, duration: 2.4 * beat, gain: 0.9 });
      hits.push({ offset: start + 2.5 * beat, duration: 1.2 * beat, gain: 0.72 });
    }
  }
  for (const hit of hits) {
    const length = Math.floor(hit.duration * SR) + Math.floor(0.08 * SR);
    const mono = new Float32Array(length);
    addTone(mono, freq, 'saw', 0.65);
    addTone(mono, freq * 0.5, 'square', 0.3);
    const filtered = svfFilter(mono, 520 + rng() * 120, 'lowpass', 1.4);
    applyDecay(filtered, Math.max(0.08, hit.duration * 0.6), 0.004);
    mixMono(audio, filtered, hit.offset, hit.gain);
  }
  softClip(audio.channels[0], 1.2);
  fadeEdges(audio, 4);
  normalizePeak(audio, -1.5);
  return audio;
}

export function makePadSample(midi = 60, seed = 900, bright = 0.5): AudioData {
  const duration = 1.6;
  const audio = makeAudio(duration, 1);
  const data = audio.channels[0];
  const freq = midiToFreq(midi);
  const rng = createRng(seed);
  addTone(data, freq, 'saw', 0.34);
  addTone(data, freq * 1.004, 'saw', 0.28);
  addTone(data, freq * 0.5, 'sine', 0.24);
  addTone(data, freq * 2, 'triangle', 0.1 + bright * 0.12);
  const filtered = svfFilter(data, 900 + bright * 2600, 'lowpass', 0.8);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const attack = Math.min(1, t / 0.08);
    const release = Math.min(1, (duration - t) / 0.25);
    const wobble = 0.88 + 0.12 * Math.sin(2 * Math.PI * (0.6 + rng() * 0.02) * t);
    data[i] = filtered[i] * attack * Math.max(0, release) * wobble;
  }
  fadeEdges(audio, 10);
  normalizePeak(audio, -2);
  return audio;
}

export function makeBassSample(midi = 36, seed = 950): AudioData {
  const duration = 1.3;
  const audio = makeAudio(duration, 1);
  const data = audio.channels[0];
  const freq = midiToFreq(midi);
  const rng = createRng(seed);
  addTone(data, freq, 'saw', 0.5);
  addTone(data, freq * 0.5, 'square', 0.22);
  addTone(data, freq * 1.004, 'triangle', 0.2);
  const filtered = svfFilter(data, 520 + (seed % 220), 'lowpass', 1.4);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / SR;
    const attack = Math.min(1, t / 0.006);
    const decay = Math.exp(-t / 0.9);
    const wobble = 0.95 + 0.05 * Math.sin(2 * Math.PI * (0.8 + rng() * 0.02) * t);
    data[i] = filtered[i] * attack * decay * wobble;
  }
  softClip(data, 1.25);
  fadeEdges(audio, 8);
  normalizePeak(audio, -2);
  return audio;
}

export function chordNotes(rootMidi: number, intervals: number[]): number[] {
  return intervals.map((i) => rootMidi + i);
}

export function stereoPad(mono: Float32Array): AudioData {
  return toStereo(mono);
}
