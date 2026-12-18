/* Hublot_Cheung */
import { makeId } from './id';
import { buildArrangement, type StyleId } from './generators';
import type { Project, Track } from './schema';
import { PROJECT_VERSION } from './schema';
import { createMidiClip } from './project';
export { createDaybreak as createDemoProject } from './daybreak';

function blankTrack(
  name: string,
  kind: Track['kind'],
  device: string,
  preset: string,
  clipLengthBeats = 16,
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
    clips: [createMidiClip(0, clipLengthBeats)],
  };
}

export function createEmptyProject(name = 'Untitled', bpm = 100): Project {
  return {
    id: makeId('proj'),
    name,
    bpm,
    timeSignature: [4, 4],
    key: 'C',
    scale: 'minor',
    lengthBeats: 16,
    tracks: [
      blankTrack('Drums', 'drum', 'drum.sampler', 'builtin:synth-kit'),
      blankTrack('Keys', 'instrument', 'synth.subtractive', 'builtin:warm-keys'),
    ],
    buses: [],
    sections: [{ id: makeId('sec'), name: 'verse', startBeat: 0, lengthBeats: 16 }],
    automation: [],
    master: { volume: 0.85, inserts: [] },
    usedPacks: [],
    version: PROJECT_VERSION,
  };
}

export function createLofiProject(): Project {
  const result = buildArrangement({ style: 'lofi', bars: 8, seed: 7 });
  return {
    id: makeId('proj'),
    name: 'Lo-fi Demo',
    bpm: result.bpm,
    timeSignature: [4, 4],
    key: result.key,
    scale: result.scale,
    lengthBeats: result.lengthBeats,
    tracks: result.tracks,
    buses: [],
    sections: result.sections,
    automation: [],
    master: { volume: 0.85, inserts: [] },
    usedPacks: [],
    version: PROJECT_VERSION,
  };
}

export function createStyleTemplate(style: StyleId, bars = 16): Project {
  const result = buildArrangement({ style, bars, seed: 42 });
  return {
    id: makeId('proj'),
    name: `${style[0].toUpperCase()}${style.slice(1)} Template`,
    bpm: result.bpm,
    timeSignature: [4, 4],
    key: result.key,
    scale: result.scale,
    lengthBeats: result.lengthBeats,
    tracks: result.tracks,
    buses: [],
    sections: result.sections,
    automation: [],
    master: { volume: 0.85, inserts: [] },
    usedPacks: [],
    version: PROJECT_VERSION,
  };
}

export const STYLE_TEMPLATES: { id: StyleId; labelKey: string; descriptionKey: string }[] = [
  { id: 'lofi', labelKey: 'styles.lofi', descriptionKey: 'styles.lofiDesc' },
  { id: 'house', labelKey: 'styles.house', descriptionKey: 'styles.houseDesc' },
  { id: 'trap', labelKey: 'styles.trap', descriptionKey: 'styles.trapDesc' },
  { id: 'synthwave', labelKey: 'styles.synthwave', descriptionKey: 'styles.synthwaveDesc' },
  { id: 'cinematic', labelKey: 'styles.cinematic', descriptionKey: 'styles.cinematicDesc' },
  { id: 'world', labelKey: 'styles.world', descriptionKey: 'styles.worldDesc' },
];
