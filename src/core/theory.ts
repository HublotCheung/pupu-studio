/* Hublot_Cheung */
import type { ScaleName } from './schema';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export const SCALES: Record<ScaleName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pentatonic: [0, 2, 4, 7, 9],
};

export const CHORD_TYPES: Record<string, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  dom7: [0, 4, 7, 10],
  m7b5: [0, 3, 6, 10],
};

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pc]}${octave}`;
}

export function noteNameToMidi(name: string): number {
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(name.trim());
  if (!match) return 60;
  const base = match[1].toUpperCase();
  const accidental = match[2];
  let pc = NOTE_NAMES.indexOf(base as (typeof NOTE_NAMES)[number]);
  if (pc < 0) pc = 0;
  if (accidental === '#') pc = (pc + 1) % 12;
  if (accidental === 'b') pc = (pc + 11) % 12;
  const octave = parseInt(match[3], 10);
  return (octave + 1) * 12 + pc;
}

export function keyToPitchClass(key: string): number {
  const normalized = key.trim().replace('♯', '#').replace('♭', 'b');
  const base = normalized.slice(0, 1).toUpperCase();
  const accidental = normalized.slice(1, 2);
  let pc = NOTE_NAMES.indexOf(base as (typeof NOTE_NAMES)[number]);
  if (pc < 0) pc = 0;
  if (accidental === '#') pc = (pc + 1) % 12;
  if (accidental === 'b') pc = (pc + 11) % 12;
  return pc;
}

/** Returns the pitch classes of a scale rooted at rootPc. */
export function scalePitchClasses(rootPc: number, scale: ScaleName): number[] {
  return SCALES[scale].map((interval) => (rootPc + interval + 120) % 12);
}

export function isInScale(midi: number, rootPc: number, scale: ScaleName): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return scalePitchClasses(rootPc, scale).includes(pc);
}

/** Snap a midi note to the nearest pitch inside the scale. */
export function correctToScale(midi: number, rootPc: number, scale: ScaleName): number {
  if (isInScale(midi, rootPc, scale)) return midi;
  for (let delta = 1; delta <= 6; delta += 1) {
    if (isInScale(midi - delta, rootPc, scale)) return midi - delta;
    if (isInScale(midi + delta, rootPc, scale)) return midi + delta;
  }
  return midi;
}

/** Build a chord from a root midi note and chord type. */
export function buildChord(rootMidi: number, type: keyof typeof CHORD_TYPES | string = 'maj'): number[] {
  const intervals = CHORD_TYPES[type] ?? CHORD_TYPES.maj;
  return intervals.map((i) => rootMidi + i);
}

/**
 * Build a diatonic chord on a scale degree (0-based). Works for any scale length
 * by stacking scale tones.
 */
export function diatonicChord(
  rootMidi: number,
  scale: ScaleName,
  degree: number,
  seventh = false,
): number[] {
  const intervals = SCALES[scale];
  const len = intervals.length;
  const count = seventh ? 4 : 3;
  const notes: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const idx = degree + i * 2;
    const octave = Math.floor(idx / len);
    const note = rootMidi + intervals[idx % len] + octave * 12;
    notes.push(note);
  }
  return notes;
}

export function chordRootMidi(key: string, octave = 4): number {
  return (octave + 1) * 12 + keyToPitchClass(key);
}

export function getChordType(notes: number[]): string {
  if (notes.length < 2) return 'maj';
  const normalized = notes.map((n) => n - notes[0]);
  for (const [name, intervals] of Object.entries(CHORD_TYPES)) {
    if (intervals.length === normalized.length && intervals.every((v, i) => v === normalized[i])) {
      return name;
    }
  }
  return 'maj';
}

export function beatsToSeconds(beats: number, bpm: number): number {
  return (beats * 60) / bpm;
}

export function secondsToBeats(seconds: number, bpm: number): number {
  return (seconds * bpm) / 60;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
