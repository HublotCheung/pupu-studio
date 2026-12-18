/* Hublot_Cheung */
import type { ParamValue } from './schema';

export type PresetCategory = 'bass' | 'keys' | 'pad' | 'lead' | 'pluck' | 'drums' | 'sampler' | 'fx' | 'other';

export interface Preset {
  id: string; // namespaced: builtin:<id> / <packId>:<id> / user:<id>
  name: string;
  device: string;
  category: PresetCategory;
  tags: string[];
  params: Record<string, ParamValue>;
  macros?: { name: string; target: string; min: number; max: number }[];
  source?: 'builtin' | 'pack' | 'user';
}

function subPreset(
  id: string,
  name: string,
  category: PresetCategory,
  tags: string[],
  params: Record<string, ParamValue>,
): Preset {
  return {
    id: `builtin:${id}`,
    name,
    device: 'synth.subtractive',
    category,
    tags,
    params: {
      osc1: 'saw',
      osc2: 'square',
      detune: 6,
      cutoff: 2400,
      resonance: 1.2,
      attack: 0.01,
      decay: 0.25,
      sustain: 0.55,
      release: 0.5,
      envAmount: 1200,
      lfoRate: 2,
      lfoDepth: 0,
      glide: 0,
      ...params,
    },
    source: 'builtin',
  };
}

function fmPreset(
  id: string,
  name: string,
  category: PresetCategory,
  tags: string[],
  params: Record<string, ParamValue>,
): Preset {
  return {
    id: `builtin:${id}`,
    name,
    device: 'synth.fm',
    category,
    tags,
    params: {
      harmonicity: 2,
      modulationIndex: 5,
      oscType: 'sine',
      attack: 0.01,
      decay: 0.3,
      sustain: 0.5,
      release: 0.6,
      volume: 0.8,
      ...params,
    },
    source: 'builtin',
  };
}

function drumPreset(
  id: string,
  name: string,
  tags: string[],
  params: Record<string, ParamValue>,
): Preset {
  return {
    id: `builtin:${id}`,
    name,
    device: 'drum.sampler',
    category: 'drums',
    tags,
    params: { kit: 'builtin:synth-kit', tune: 0, decay: 1, volume: 0.9, ...params },
    source: 'builtin',
  };
}

export const BUILTIN_PRESETS: Preset[] = [
  // ---------- Bass (8) ----------
  subPreset('sub-bass', 'Sub Bass', 'bass', ['sub', 'deep'], { osc1: 'sine', osc2: 'sine', cutoff: 420, envAmount: 200, attack: 0.005, decay: 0.2, sustain: 0.8, release: 0.25, resonance: 0.5 }),
  subPreset('lofi-bass', 'Lo-fi Bass', 'bass', ['lofi', 'warm'], { osc1: 'triangle', osc2: 'saw', cutoff: 780, envAmount: 500, attack: 0.01, decay: 0.3, sustain: 0.6, release: 0.35, resonance: 0.8 }),
  subPreset('house-bass', 'House Bass', 'bass', ['house', 'punchy'], { osc1: 'saw', osc2: 'square', cutoff: 1300, envAmount: 1600, attack: 0.004, decay: 0.16, sustain: 0.35, release: 0.18, resonance: 2.2 }),
  subPreset('trap-808', 'Trap 808', 'bass', ['trap', '808'], { osc1: 'sine', osc2: 'triangle', cutoff: 320, envAmount: 150, attack: 0.005, decay: 0.8, sustain: 0.9, release: 0.6, glide: 0.08, resonance: 0.4 }),
  subPreset('synthwave-bass', 'Synthwave Bass', 'bass', ['synthwave', 'retro'], { osc1: 'saw', osc2: 'saw', detune: 14, cutoff: 1500, envAmount: 2100, attack: 0.005, decay: 0.2, sustain: 0.4, release: 0.25, resonance: 1.8 }),
  subPreset('acid-bass', 'Acid Bass', 'bass', ['acid', '303'], { osc1: 'saw', osc2: 'square', cutoff: 1100, envAmount: 3800, attack: 0.003, decay: 0.18, sustain: 0.25, release: 0.15, resonance: 5.5 }),
  subPreset('warm-bass', 'Warm Bass', 'bass', ['warm', 'smooth'], { osc1: 'triangle', osc2: 'sine', cutoff: 900, envAmount: 600, attack: 0.02, decay: 0.4, sustain: 0.7, release: 0.4, resonance: 0.7 }),
  fmPreset('fm-bass', 'FM Bass', 'bass', ['fm', 'punchy'], { harmonicity: 1, modulationIndex: 4, attack: 0.005, decay: 0.2, sustain: 0.4, release: 0.2 }),

  // ---------- Keys (8) ----------
  subPreset('warm-keys', 'Warm Keys', 'keys', ['lofi', 'warm', 'keys'], { osc1: 'triangle', osc2: 'saw', cutoff: 1900, envAmount: 800, attack: 0.015, decay: 0.5, sustain: 0.45, release: 0.8, resonance: 0.9 }),
  subPreset('lofi-keys', 'Lo-fi Keys', 'keys', ['lofi', 'dusty'], { osc1: 'triangle', osc2: 'square', detune: 10, cutoff: 1400, envAmount: 600, attack: 0.02, decay: 0.6, sustain: 0.4, release: 0.9, resonance: 1.0 }),
  subPreset('ep-soft', 'Soft Electric Piano', 'keys', ['ep', 'soft'], { osc1: 'sine', osc2: 'triangle', cutoff: 2600, envAmount: 1100, attack: 0.008, decay: 0.7, sustain: 0.35, release: 0.9, resonance: 0.6 }),
  subPreset('bright-keys', 'Bright Keys', 'keys', ['bright', 'pop'], { osc1: 'saw', osc2: 'triangle', cutoff: 4200, envAmount: 1400, attack: 0.008, decay: 0.4, sustain: 0.5, release: 0.6, resonance: 1.1 }),
  subPreset('house-keys', 'House Keys', 'keys', ['house', 'stab'], { osc1: 'saw', osc2: 'square', cutoff: 2800, envAmount: 2000, attack: 0.005, decay: 0.22, sustain: 0.25, release: 0.3, resonance: 1.6 }),
  subPreset('organ-keys', 'Soft Organ', 'keys', ['organ', 'retro'], { osc1: 'sine', osc2: 'square', cutoff: 3000, envAmount: 300, attack: 0.01, decay: 0.1, sustain: 0.85, release: 0.2, resonance: 0.5 }),
  fmPreset('fm-keys', 'FM Electric Piano', 'keys', ['fm', 'ep'], { harmonicity: 3, modulationIndex: 3.5, attack: 0.008, decay: 0.7, sustain: 0.3, release: 0.8 }),
  fmPreset('glass-keys', 'Glass Keys', 'keys', ['glass', 'bright'], { harmonicity: 4, modulationIndex: 6, attack: 0.005, decay: 0.5, sustain: 0.25, release: 0.9 }),

  // ---------- Pad (8) ----------
  subPreset('warm-pad', 'Warm Pad', 'pad', ['warm', 'pad'], { osc1: 'saw', osc2: 'triangle', detune: 12, cutoff: 1600, envAmount: 500, attack: 0.6, decay: 1.0, sustain: 0.8, release: 1.8, resonance: 0.8 }),
  subPreset('lofi-pad', 'Lo-fi Pad', 'pad', ['lofi', 'pad'], { osc1: 'triangle', osc2: 'saw', cutoff: 1200, envAmount: 400, attack: 0.5, decay: 1.0, sustain: 0.75, release: 1.6, resonance: 0.9 }),
  subPreset('cinematic-pad', 'Cinematic Pad', 'pad', ['cinematic', 'wide'], { osc1: 'saw', osc2: 'saw', detune: 22, cutoff: 2200, envAmount: 700, attack: 0.9, decay: 1.5, sustain: 0.85, release: 2.4, resonance: 1.0 }),
  subPreset('house-pad', 'House Pad', 'pad', ['house', 'pad'], { osc1: 'saw', osc2: 'square', detune: 10, cutoff: 2000, envAmount: 900, attack: 0.3, decay: 0.8, sustain: 0.7, release: 1.2, resonance: 1.2 }),
  subPreset('synthwave-pad', 'Synthwave Pad', 'pad', ['synthwave', 'retro'], { osc1: 'saw', osc2: 'saw', detune: 16, cutoff: 2400, envAmount: 1200, attack: 0.4, decay: 1.2, sustain: 0.8, release: 2.0, resonance: 1.3 }),
  subPreset('ambient-pad', 'Ambient Pad', 'pad', ['ambient', 'soft'], { osc1: 'sine', osc2: 'triangle', cutoff: 1100, envAmount: 300, attack: 1.2, decay: 1.8, sustain: 0.9, release: 3.0, resonance: 0.6 }),
  fmPreset('fm-pad', 'FM Pad', 'pad', ['fm', 'pad'], { harmonicity: 1.5, modulationIndex: 2.5, attack: 0.8, decay: 1.4, sustain: 0.8, release: 2.2 }),
  fmPreset('glass-pad', 'Glass Pad', 'pad', ['glass', 'dreamy'], { harmonicity: 3, modulationIndex: 3, attack: 0.6, decay: 1.2, sustain: 0.7, release: 2.4 }),

  // ---------- Lead (8) ----------
  subPreset('saw-lead', 'Saw Lead', 'lead', ['lead', 'bright'], { osc1: 'saw', osc2: 'saw', detune: 14, cutoff: 3400, envAmount: 1800, attack: 0.005, decay: 0.2, sustain: 0.6, release: 0.3, resonance: 1.5 }),
  subPreset('square-lead', 'Square Lead', 'lead', ['lead', 'retro'], { osc1: 'square', osc2: 'square', detune: 8, cutoff: 2800, envAmount: 1200, attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.25, resonance: 1.4 }),
  subPreset('synthwave-lead', 'Synthwave Lead', 'lead', ['synthwave', 'lead'], { osc1: 'saw', osc2: 'square', detune: 12, cutoff: 3800, envAmount: 2200, attack: 0.01, decay: 0.3, sustain: 0.6, release: 0.5, resonance: 1.8 }),
  subPreset('soft-lead', 'Soft Lead', 'lead', ['soft', 'melodic'], { osc1: 'triangle', osc2: 'sine', cutoff: 2200, envAmount: 900, attack: 0.02, decay: 0.3, sustain: 0.6, release: 0.6, resonance: 1.0 }),
  subPreset('pluck-lead', 'Pluck Lead', 'lead', ['pluck', 'short'], { osc1: 'saw', osc2: 'triangle', cutoff: 2600, envAmount: 2600, attack: 0.003, decay: 0.16, sustain: 0.1, release: 0.2, resonance: 1.8 }),
  subPreset('mono-lead', 'Mono Lead', 'lead', ['mono', 'glide'], { osc1: 'square', osc2: 'saw', detune: 4, cutoff: 3000, envAmount: 1500, attack: 0.005, decay: 0.2, sustain: 0.6, release: 0.25, glide: 0.12, resonance: 1.6 }),
  fmPreset('fm-lead', 'FM Lead', 'lead', ['fm', 'lead'], { harmonicity: 2.5, modulationIndex: 7, attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.35 }),
  fmPreset('bell-lead', 'Bell Lead', 'lead', ['bell', 'bright'], { harmonicity: 5, modulationIndex: 8, attack: 0.003, decay: 0.6, sustain: 0.15, release: 0.8 }),

  // ---------- Pluck (6) ----------
  subPreset('lofi-pluck', 'Lo-fi Pluck', 'pluck', ['lofi', 'pluck'], { osc1: 'triangle', osc2: 'saw', cutoff: 1800, envAmount: 1800, attack: 0.004, decay: 0.18, sustain: 0.15, release: 0.3, resonance: 1.3 }),
  subPreset('house-pluck', 'House Pluck', 'pluck', ['house', 'pluck'], { osc1: 'saw', osc2: 'square', cutoff: 2400, envAmount: 2600, attack: 0.003, decay: 0.14, sustain: 0.1, release: 0.22, resonance: 2.0 }),
  subPreset('trap-pluck', 'Trap Pluck', 'pluck', ['trap', 'pluck'], { osc1: 'sine', osc2: 'triangle', cutoff: 2200, envAmount: 1600, attack: 0.003, decay: 0.22, sustain: 0.1, release: 0.35, resonance: 1.2 }),
  subPreset('glass-pluck', 'Glass Pluck', 'pluck', ['glass', 'pluck'], { osc1: 'sine', osc2: 'sine', detune: 20, cutoff: 3600, envAmount: 2200, attack: 0.002, decay: 0.3, sustain: 0.12, release: 0.5, resonance: 1.0 }),
  subPreset('arp-pluck', 'Arp Pluck', 'pluck', ['arp', 'short'], { osc1: 'saw', osc2: 'triangle', cutoff: 2800, envAmount: 2400, attack: 0.002, decay: 0.12, sustain: 0.08, release: 0.18, resonance: 1.7 }),
  fmPreset('fm-pluck', 'FM Pluck', 'pluck', ['fm', 'pluck'], { harmonicity: 3, modulationIndex: 6, attack: 0.002, decay: 0.2, sustain: 0.1, release: 0.3 }),

  // ---------- Drums (4) ----------
  drumPreset('synth-kit', 'Synth Kit', ['drums', 'starter'], { kit: 'builtin:synth-kit' }),
  drumPreset('house-kit', 'House Synth Kit', ['house', 'drums'], { kit: 'builtin:synth-kit', decay: 0.8, tune: 2 }),
  drumPreset('trap-kit', 'Trap Synth Kit', ['trap', 'drums'], { kit: 'builtin:synth-kit', tune: -3, decay: 1.2 }),
  drumPreset('lofi-kit', 'Lo-fi Synth Kit', ['lofi', 'drums'], { kit: 'builtin:synth-kit', tune: -1, decay: 1.1 }),

  // ---------- Sampler (1) ----------
  {
    id: 'builtin:sampler-keys',
    name: 'Sampled Keys',
    device: 'sampler.multi',
    category: 'sampler',
    tags: ['sampler', 'keys'],
    params: { sampleAssetId: 'starter-core:keys_ep_c4', rootNote: 60, attack: 0.005, release: 0.4, cutoff: 9000, volume: 0.9 },
    source: 'builtin',
  },
];

export const BUILTIN_PRESET_MAP: Map<string, Preset> = new Map(BUILTIN_PRESETS.map((p) => [p.id, p]));

export function getBuiltinPreset(id: string): Preset | undefined {
  return BUILTIN_PRESET_MAP.get(id);
}

/** Resolve a namespaced preset id against builtin, extra pack presets, and user presets. */
export function resolvePreset(
  id: string | undefined,
  extras: Preset[] = [],
): Preset | undefined {
  if (!id) return undefined;
  const builtin = BUILTIN_PRESET_MAP.get(id);
  if (builtin) return builtin;
  return extras.find((p) => p.id === id);
}

export function presetsForDevice(device: string, extras: Preset[] = []): Preset[] {
  return [...BUILTIN_PRESETS, ...extras].filter((p) => p.device === device);
}

export function categoriesOf(presets: Preset[]): PresetCategory[] {
  const set = new Set<PresetCategory>();
  presets.forEach((p) => set.add(p.category));
  return [...set];
}
