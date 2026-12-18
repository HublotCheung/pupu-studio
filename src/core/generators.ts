/* Hublot_Cheung */
import { makeId } from './id';
import type { Note, Project, ScaleName, Section, Track } from './schema';
import { chordRootMidi, diatonicChord, correctToScale, isInScale } from './theory';

export type StyleId = 'lofi' | 'house' | 'trap' | 'synthwave' | 'cinematic' | 'world';

export interface StyleConfig {
  id: StyleId;
  bpm: number;
  key: string;
  scale: ScaleName;
  swing: number;
  chordDegrees: number[];
  seventh: boolean;
  chordMode: 'sustain' | 'stab' | 'arp';
  bassMode: 'sustain' | 'offbeat' | '808' | 'eighth';
  melodyDensity: number;
  tags: string[];
  presets: { drums: string; bass: string; keys: string; lead: string };
  drumPatterns: Record<string, number[]>;
}

const COMMON_DRUM_PADS = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc', 'tom'];

export const STYLE_CONFIGS: Record<StyleId, StyleConfig> = {
  lofi: {
    id: 'lofi',
    bpm: 90,
    key: 'C',
    scale: 'minor',
    swing: 0.18,
    chordDegrees: [0, 3, 5, 4],
    seventh: true,
    chordMode: 'sustain',
    bassMode: 'sustain',
    melodyDensity: 0.55,
    tags: ['lofi', 'chill', 'warm'],
    presets: {
      drums: 'builtin:lofi-kit',
      bass: 'builtin:lofi-bass',
      keys: 'builtin:lofi-keys',
      lead: 'builtin:lofi-pluck',
    },
    drumPatterns: {
      kick: [0, 7, 10],
      snare: [4, 12],
      hat: [0, 2, 4, 6, 8, 10, 12, 14],
      perc: [3, 11],
    },
  },
  house: {
    id: 'house',
    bpm: 124,
    key: 'A',
    scale: 'minor',
    swing: 0,
    chordDegrees: [0, 5, 3, 4],
    seventh: false,
    chordMode: 'stab',
    bassMode: 'offbeat',
    melodyDensity: 0.5,
    tags: ['house', 'dance', 'groove'],
    presets: {
      drums: 'builtin:house-kit',
      bass: 'builtin:house-bass',
      keys: 'builtin:house-keys',
      lead: 'builtin:house-pluck',
    },
    drumPatterns: {
      kick: [0, 4, 8, 12],
      clap: [4, 12],
      hat: [0, 2, 4, 6, 8, 10, 12, 14],
      openhat: [2, 6, 10, 14],
    },
  },
  trap: {
    id: 'trap',
    bpm: 140,
    key: 'F',
    scale: 'minor',
    swing: 0,
    chordDegrees: [0, 5, 3, 4],
    seventh: false,
    chordMode: 'sustain',
    bassMode: '808',
    melodyDensity: 0.6,
    tags: ['trap', 'dark', '808'],
    presets: {
      drums: 'builtin:trap-kit',
      bass: 'builtin:trap-808',
      keys: 'builtin:fm-keys',
      lead: 'builtin:trap-pluck',
    },
    drumPatterns: {
      kick: [0, 6, 10, 11],
      snare: [4, 12],
      hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      openhat: [7],
    },
  },
  synthwave: {
    id: 'synthwave',
    bpm: 110,
    key: 'D',
    scale: 'minor',
    swing: 0,
    chordDegrees: [0, 5, 3, 4],
    seventh: false,
    chordMode: 'arp',
    bassMode: 'eighth',
    melodyDensity: 0.6,
    tags: ['synthwave', 'retro', 'neon'],
    presets: {
      drums: 'builtin:synth-kit',
      bass: 'builtin:synthwave-bass',
      keys: 'builtin:synthwave-pad',
      lead: 'builtin:synthwave-lead',
    },
    drumPatterns: {
      kick: [0, 8, 10],
      snare: [4, 12],
      hat: [0, 2, 4, 6, 8, 10, 12, 14],
      tom: [14],
    },
  },
  cinematic: {
    id: 'cinematic',
    bpm: 80,
    key: 'D',
    scale: 'minor',
    swing: 0,
    chordDegrees: [0, 5, 3, 4],
    seventh: true,
    chordMode: 'sustain',
    bassMode: 'sustain',
    melodyDensity: 0.45,
    tags: ['cinematic', 'epic', 'ambient'],
    presets: {
      drums: 'builtin:lofi-kit',
      bass: 'builtin:warm-bass',
      keys: 'builtin:warm-pad',
      lead: 'builtin:soft-lead',
    },
    drumPatterns: {
      kick: [0, 10],
      snare: [8, 12],
      hat: [0, 4, 8, 12],
      tom: [14, 15],
      perc: [3],
    },
  },
  world: {
    id: 'world',
    bpm: 100,
    key: 'G',
    scale: 'major',
    swing: 0.08,
    chordDegrees: [0, 3, 5, 4],
    seventh: false,
    chordMode: 'arp',
    bassMode: 'eighth',
    melodyDensity: 0.62,
    tags: ['world', 'organic', 'percussion'],
    presets: {
      drums: 'builtin:synth-kit',
      bass: 'builtin:warm-bass',
      keys: 'builtin:bright-keys',
      lead: 'builtin:soft-lead',
    },
    drumPatterns: {
      kick: [0, 6, 8],
      snare: [4, 12],
      hat: [0, 2, 4, 6, 8, 10, 12, 14],
      perc: [1, 3, 5, 7, 9, 11, 13, 15],
      tom: [10, 14],
    },
  },
};

export function styleConfigFor(style: string): StyleConfig {
  return STYLE_CONFIGS[(style as StyleId) in STYLE_CONFIGS ? (style as StyleId) : 'lofi'];
}

/** Small deterministic PRNG (mulberry32). */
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

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function generateDrumNotes(
  style: StyleConfig,
  bars: number,
  density = 1,
  seed = 1,
  sectionIntensity = 1,
): Note[] {
  const rng = createRng(seed);
  const notes: Note[] = [];
  const pattern = style.drumPatterns;
  const dens = Math.max(0, Math.min(1, density * sectionIntensity));

  for (let bar = 0; bar < bars; bar += 1) {
    const barStart = bar * 4;
    for (const pad of COMMON_DRUM_PADS) {
      const steps = pattern[pad];
      if (!steps) continue;
      const isCore = pad === 'kick' || pad === 'snare' || pad === 'clap';
      for (const step of steps) {
        // Thin out optional percussion when density is low.
        if (!isCore && rng() > 0.35 + dens * 0.65) continue;
        const swingOffset = step % 2 === 1 ? style.swing * 0.12 : 0;
        const beat = barStart + step * 0.25 + swingOffset;
        const accent = step % 4 === 0 ? 0.92 : 0.72;
        notes.push({
          id: makeId('n'),
          pitch: pad,
          startBeat: Number(beat.toFixed(4)),
          durationBeats: 0.25,
          velocity: Number(Math.min(1, accent * (0.82 + rng() * 0.18) * (isCore ? 1 : 0.85)).toFixed(2)),
        });
      }
    }
    // Light fill at the last bar of a 4-bar phrase.
    if (bar % 4 === 3 && bars >= 4 && sectionIntensity >= 0.9) {
      for (const step of [13, 14, 15]) {
        notes.push({
          id: makeId('n'),
          pitch: 'snare',
          startBeat: barStart + step * 0.25,
          durationBeats: 0.25,
          velocity: 0.55 + step * 0.03,
        });
      }
    }
  }
  return notes.sort((a, b) => a.startBeat - b.startBeat);
}

export interface ChordEvent {
  bar: number;
  startBeat: number;
  durationBeats: number;
  pitches: number[];
  degree: number;
}

export function chordProgression(
  style: StyleConfig,
  bars: number,
  key = style.key,
  scale = style.scale,
  seventh = style.seventh,
): ChordEvent[] {
  const events: ChordEvent[] = [];
  const root = chordRootMidi(key, 4);
  for (let bar = 0; bar < bars; bar += 1) {
    const degree = style.chordDegrees[bar % style.chordDegrees.length];
    const pitches = diatonicChord(root, scale, degree, seventh);
    events.push({
      bar,
      startBeat: bar * 4,
      durationBeats: 3.9,
      pitches,
      degree,
    });
  }
  return events;
}

export function generateChordNotes(style: StyleConfig, chords: ChordEvent[]): Note[] {
  const notes: Note[] = [];
  for (const chord of chords) {
    if (style.chordMode === 'stab') {
      for (const offset of [0.5, 1.5, 2.5, 3.5]) {
        for (const pitch of chord.pitches) {
          notes.push({
            id: makeId('n'),
            pitch,
            startBeat: chord.startBeat + offset,
            durationBeats: 0.4,
            velocity: 0.65,
          });
        }
      }
    } else if (style.chordMode === 'arp') {
      const order = [...chord.pitches, ...chord.pitches.slice(1).reverse()];
      for (let i = 0; i < 8; i += 1) {
        notes.push({
          id: makeId('n'),
          pitch: order[i % order.length] + (i >= 4 ? 12 : 0),
          startBeat: chord.startBeat + i * 0.5,
          durationBeats: 0.42,
          velocity: 0.6 + (i % 2) * 0.08,
        });
      }
    } else {
      for (const pitch of chord.pitches) {
        notes.push({
          id: makeId('n'),
          pitch,
          startBeat: chord.startBeat,
          durationBeats: chord.durationBeats,
          velocity: 0.68,
        });
      }
    }
  }
  return notes;
}

export function generateBassNotes(
  style: StyleConfig,
  chords: ChordEvent[],
  key = style.key,
  scale = style.scale,
): Note[] {
  const notes: Note[] = [];
  const rootOctave = chordRootMidi(key, 2);
  for (const chord of chords) {
    const root = diatonicChord(rootOctave, scale, chord.degree, false)[0];
    const fifth = diatonicChord(rootOctave, scale, chord.degree + 4, false)[0];
    if (style.bassMode === 'offbeat') {
      for (const offset of [0.5, 1.5, 2.5, 3.5]) {
        notes.push({
          id: makeId('n'),
          pitch: root,
          startBeat: chord.startBeat + offset,
          durationBeats: 0.4,
          velocity: 0.82,
        });
      }
    } else if (style.bassMode === '808') {
      notes.push({
        id: makeId('n'),
        pitch: root - 12,
        startBeat: chord.startBeat,
        durationBeats: 3.4,
        velocity: 0.9,
      });
      notes.push({
        id: makeId('n'),
        pitch: root - 12,
        startBeat: chord.startBeat + 3.5,
        durationBeats: 0.4,
        velocity: 0.7,
      });
    } else if (style.bassMode === 'eighth') {
      for (let i = 0; i < 8; i += 1) {
        notes.push({
          id: makeId('n'),
          pitch: i === 7 ? fifth : root,
          startBeat: chord.startBeat + i * 0.5,
          durationBeats: 0.42,
          velocity: i % 2 === 0 ? 0.85 : 0.7,
        });
      }
    } else {
      notes.push({
        id: makeId('n'),
        pitch: root,
        startBeat: chord.startBeat,
        durationBeats: 2.4,
        velocity: 0.82,
      });
      notes.push({
        id: makeId('n'),
        pitch: fifth,
        startBeat: chord.startBeat + 2.5,
        durationBeats: 1.2,
        velocity: 0.68,
      });
    }
  }
  return notes;
}

export function generateMelodyNotes(
  style: StyleConfig,
  chords: ChordEvent[],
  key = style.key,
  scale = style.scale,
  seed = 1,
  density = style.melodyDensity,
): Note[] {
  const rng = createRng(seed * 7 + 13);
  const notes: Note[] = [];
  const scaleRoot = chordRootMidi(key, 5);
  const scaleIntervals = diatonicChord(scaleRoot, scale, 0, false);
  let prev = scaleRoot;
  for (const chord of chords) {
    const chordTones = chord.pitches.map((p) => p + 12);
    const eventCount = Math.max(2, Math.round(4 + density * 4));
    const used = new Set<number>();
    for (let i = 0; i < eventCount; i += 1) {
      const slot = Math.floor((i / eventCount) * 16);
      const step = slot * 0.25;
      if (used.has(step)) continue;
      used.add(step);
      if (rng() > 0.72) continue; // rest
      let pitch: number;
      if (rng() < 0.58) {
        pitch = pick(chordTones, rng);
      } else {
        const candidates = [
          prev - 3,
          prev - 2,
          prev - 1,
          prev + 1,
          prev + 2,
          prev + 3,
          ...scaleIntervals.map((p) => p + 12),
        ].filter((p) => isInScale(p, chordRootMidi(key, 4) % 12, scale));
        pitch = pick(candidates.length ? candidates : [prev], rng);
      }
      const rootPc = chordRootMidi(key, 4) % 12;
      pitch = correctToScale(Math.max(60, Math.min(88, pitch)), rootPc, scale);
      if (pitch > 88) pitch = correctToScale(88, rootPc, scale);
      if (pitch < 60) pitch = correctToScale(60, rootPc, scale);
      prev = pitch;
      const dur = rng() < 0.35 ? 0.75 : 0.4;
      notes.push({
        id: makeId('n'),
        pitch,
        startBeat: chord.startBeat + step,
        durationBeats: dur,
        velocity: Number((0.62 + rng() * 0.22).toFixed(2)),
      });
    }
  }
  return notes;
}

export interface ArrangementOptions {
  style: StyleId;
  key?:string;
  scale?:ScaleName;
  bars: number;
  seed?: number;
  mood?: string;
  presetOverrides?: Partial<Record<'drums' | 'bass' | 'keys' | 'lead', string>>;
  kitId?: string;
}

export interface ArrangementResult {
  bpm: number;
  key: string;
  scale: ScaleName;
  lengthBeats: number;
  sections: Section[];
  tracks: Track[];
  style: StyleConfig;
}

function emptyTrack(
  name: string,
  kind: Track['kind'],
  device: string,
  preset: string,
  extra?: Partial<Track>,
): Track {
  return {
    id: makeId('trk'),
    name,
    kind,
    instrument: { device, preset },
    inserts: [],
    sends: [],
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    clips: [],
    ...extra,
  };
}

export function buildArrangement(options: ArrangementOptions): ArrangementResult {
  const base=styleConfigFor(options.style);
  const style={...base,key:options.key??base.key,scale:options.scale??base.scale};
  const bars = Math.max(1, Math.min(64, Math.round(options.bars)));
  const seed = options.seed ?? 42;
  const rng = createRng(seed * 31 + 5);
  const lengthBeats = bars * 4;
  const presets = {
    drums: options.presetOverrides?.drums ?? style.presets.drums,
    bass: options.presetOverrides?.bass ?? style.presets.bass,
    keys: options.presetOverrides?.keys ?? style.presets.keys,
    lead: options.presetOverrides?.lead ?? style.presets.lead,
  };

  const introBars = bars >= 16 ? 4 : bars >= 8 ? 2 : 0;
  const chorusBars = bars >= 16 ? 4 : bars >= 8 ? 2 : bars;
  const verseBars = Math.max(0, bars - introBars - chorusBars);
  const sections: Section[] = [];
  if (introBars > 0) {
    sections.push({ id: makeId('sec'), name: 'intro', startBeat: 0, lengthBeats: introBars * 4 });
  }
  if (verseBars > 0) {
    sections.push({
      id: makeId('sec'),
      name: 'verse',
      startBeat: introBars * 4,
      lengthBeats: verseBars * 4,
    });
  }
  if (chorusBars > 0) {
    sections.push({
      id: makeId('sec'),
      name: 'chorus',
      startBeat: (introBars + verseBars) * 4,
      lengthBeats: chorusBars * 4,
    });
  }

  const chords = chordProgression(style, bars);

  // --- Drums ---
  const drumNotes: Note[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    const inIntro = bar < introBars;
    const inChorus = bar >= bars - chorusBars;
    const intensity = inIntro ? 0.62 : inChorus ? 1 : 0.92;
    const barNotes = generateDrumNotes(style, 1, inIntro ? 0.75 : 1, seed + bar * 17, intensity).map(
      (n) => ({ ...n, startBeat: n.startBeat + bar * 4 }),
    );
    drumNotes.push(...barNotes);
  }
  const drumTrack = emptyTrack(
    'Drums',
    'drum',
    'drum.sampler',
    presets.drums,
    { volume: 0.88 },
  );
  if (options.kitId) drumTrack.instrument.params = { kit: options.kitId };
  drumTrack.clips.push({
    id: makeId('clip'),
    kind: 'midi',
    startBeat: 0,
    lengthBeats,
    notes: drumNotes,
  });

  // --- Keys / Chords ---
  const keyChords = chords;
  const keyNotes = generateChordNotes(style, keyChords);
  const keyTrack = emptyTrack('Keys', 'instrument', 'synth.subtractive', presets.keys, {
    volume: 0.68,
    pan: -0.15,
  });
  keyTrack.clips.push({
    id: makeId('clip'),
    kind: 'midi',
    startBeat: 0,
    lengthBeats,
    notes: keyNotes,
  });

  // --- Bass (skip intro) ---
  const bassChords = chords.filter((c) => c.bar >= introBars);
  const bassNotes = generateBassNotes(style, bassChords);
  const bassTrack = emptyTrack('Bass', 'instrument', 'synth.subtractive', presets.bass, {
    volume: 0.82,
  });
  bassTrack.clips.push({
    id: makeId('clip'),
    kind: 'midi',
    startBeat: 0,
    lengthBeats,
    notes: bassNotes,
  });

  // --- Lead (chorus only, or whole song for short arrangements) ---
  const leadStartBar = bars >= 8 ? bars - chorusBars : 0;
  const leadChords = chords.filter((c) => c.bar >= leadStartBar);
  const leadNotes = generateMelodyNotes(style, leadChords, style.key, style.scale, seed, style.melodyDensity);
  const leadTrack = emptyTrack('Lead', 'instrument', 'synth.subtractive', presets.lead, {
    volume: 0.62,
    pan: 0.15,
  });
  leadTrack.clips.push({
    id: makeId('clip'),
    kind: 'midi',
    startBeat: 0,
    lengthBeats,
    notes: leadNotes,
  });

  // Use rng for a small deterministic per-seed humanization pass.
  for (const track of [drumTrack, keyTrack, bassTrack, leadTrack]) {
    for (const clip of track.clips) {
      if (clip.kind === 'midi') {
        for (const note of clip.notes) {
          note.velocity = Number(Math.min(1, Math.max(0.2, note.velocity + (rng() - 0.5) * 0.06)).toFixed(2));
        }
      }
    }
  }

  return {
    bpm: style.bpm,
    key: style.key,
    scale: style.scale,
    lengthBeats,
    sections,
    tracks: [drumTrack, keyTrack, bassTrack, leadTrack],
    style,
  };
}

export function arrangementToProjectPatch(result: ArrangementResult, name: string): Partial<Project> {
  return {
    name,
    bpm: result.bpm,
    key: result.key,
    scale: result.scale,
    lengthBeats: result.lengthBeats,
    tracks: result.tracks,
    sections: result.sections,
  };
}
