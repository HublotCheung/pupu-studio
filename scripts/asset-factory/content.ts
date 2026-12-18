/* Hublot_Cheung */
export interface PackPresetSeed {
  id: string;
  name: string;
  device: string;
  category: string;
  tags: string[];
  params: Record<string, number | string | boolean>;
}

export interface PackChainSeed {
  id: string;
  name: string;
  category: string;
  tags: string[];
  chain: { device: string; params: Record<string, number | string | boolean> }[];
}

export interface PackMidiSeed {
  id: string;
  name: string;
  bars: number;
  bpm?: number;
  key?: string;
  notes: { pitch: number | string; startBeat: number; durationBeats: number; velocity: number }[];
}

export interface PackKitSeed {
  id: string;
  name: string;
  pads: Record<string, string>;
}

export interface PackTemplateSeed {
  id: string;
  name: string;
  style: 'lofi' | 'house' | 'trap' | 'synthwave';
  bars: number;
  seed: number;
  bpm?: number;
  key?: string;
}

export const STARTER_PRESETS: PackPresetSeed[] = [
  // 14 subtractive
  { id: 'velvet_bass', name: 'Velvet Bass', device: 'synth.subtractive', category: 'bass', tags: ['lofi', 'warm'], params: { osc1: 'triangle', osc2: 'sine', cutoff: 760, envAmount: 480, attack: 0.012, decay: 0.32, sustain: 0.62, release: 0.36, resonance: 0.8 } },
  { id: 'deep_sub', name: 'Deep Sub', device: 'synth.subtractive', category: 'bass', tags: ['sub', 'deep'], params: { osc1: 'sine', osc2: 'sine', cutoff: 380, envAmount: 180, attack: 0.006, decay: 0.24, sustain: 0.85, release: 0.3, resonance: 0.4 } },
  { id: 'wobble_bass', name: 'Wobble Bass', device: 'synth.subtractive', category: 'bass', tags: ['house', 'punchy'], params: { osc1: 'saw', osc2: 'square', cutoff: 980, envAmount: 2200, attack: 0.004, decay: 0.18, sustain: 0.3, release: 0.2, resonance: 3.2 } },
  { id: 'retro_bass', name: 'Retro Bass', device: 'synth.subtractive', category: 'bass', tags: ['synthwave', 'retro'], params: { osc1: 'saw', osc2: 'saw', detune: 16, cutoff: 1400, envAmount: 1900, attack: 0.005, decay: 0.22, sustain: 0.4, release: 0.24, resonance: 1.6 } },
  { id: 'dust_keys', name: 'Dusty Keys', device: 'synth.subtractive', category: 'keys', tags: ['lofi', 'keys'], params: { osc1: 'triangle', osc2: 'saw', cutoff: 1500, envAmount: 700, attack: 0.018, decay: 0.55, sustain: 0.42, release: 0.9, resonance: 1.0 } },
  { id: 'studio_ep', name: 'Studio EP', device: 'synth.subtractive', category: 'keys', tags: ['ep', 'soft'], params: { osc1: 'sine', osc2: 'triangle', cutoff: 2900, envAmount: 1200, attack: 0.008, decay: 0.7, sustain: 0.34, release: 0.95, resonance: 0.6 } },
  { id: 'stab_keys', name: 'Stab Keys', device: 'synth.subtractive', category: 'keys', tags: ['house', 'stab'], params: { osc1: 'saw', osc2: 'square', cutoff: 3000, envAmount: 2100, attack: 0.004, decay: 0.2, sustain: 0.22, release: 0.28, resonance: 1.7 } },
  { id: 'dream_pad', name: 'Dream Pad', device: 'synth.subtractive', category: 'pad', tags: ['pad', 'ambient'], params: { osc1: 'sine', osc2: 'triangle', cutoff: 1300, envAmount: 350, attack: 1.1, decay: 1.6, sustain: 0.9, release: 2.8, resonance: 0.6 } },
  { id: 'neon_pad', name: 'Neon Pad', device: 'synth.subtractive', category: 'pad', tags: ['synthwave', 'pad'], params: { osc1: 'saw', osc2: 'saw', detune: 18, cutoff: 2500, envAmount: 1300, attack: 0.45, decay: 1.2, sustain: 0.8, release: 2.1, resonance: 1.3 } },
  { id: 'wide_pad', name: 'Wide Pad', device: 'synth.subtractive', category: 'pad', tags: ['cinematic', 'wide'], params: { osc1: 'saw', osc2: 'saw', detune: 24, cutoff: 2100, envAmount: 650, attack: 0.85, decay: 1.5, sustain: 0.85, release: 2.4, resonance: 1.0 } },
  { id: 'retro_lead', name: 'Retro Lead', device: 'synth.subtractive', category: 'lead', tags: ['synthwave', 'lead'], params: { osc1: 'saw', osc2: 'square', detune: 12, cutoff: 3600, envAmount: 2100, attack: 0.008, decay: 0.28, sustain: 0.58, release: 0.45, resonance: 1.7 } },
  { id: 'air_lead', name: 'Air Lead', device: 'synth.subtractive', category: 'lead', tags: ['soft', 'melodic'], params: { osc1: 'triangle', osc2: 'sine', cutoff: 2400, envAmount: 1000, attack: 0.02, decay: 0.32, sustain: 0.62, release: 0.65, resonance: 1.0 } },
  { id: 'dust_pluck', name: 'Dusty Pluck', device: 'synth.subtractive', category: 'pluck', tags: ['lofi', 'pluck'], params: { osc1: 'triangle', osc2: 'saw', cutoff: 1700, envAmount: 1700, attack: 0.004, decay: 0.2, sustain: 0.14, release: 0.32, resonance: 1.4 } },
  { id: 'arp_pluck', name: 'Arp Pluck', device: 'synth.subtractive', category: 'pluck', tags: ['arp', 'short'], params: { osc1: 'saw', osc2: 'triangle', cutoff: 2900, envAmount: 2500, attack: 0.002, decay: 0.13, sustain: 0.08, release: 0.2, resonance: 1.8 } },
  // 6 FM
  { id: 'fm_bell_keys', name: 'FM Bell Keys', device: 'synth.fm', category: 'keys', tags: ['fm', 'bell'], params: { harmonicity: 3.5, modulationIndex: 5, oscType: 'sine', attack: 0.005, decay: 0.65, sustain: 0.28, release: 0.9, volume: 0.8 } },
  { id: 'fm_dark_pad', name: 'FM Dark Pad', device: 'synth.fm', category: 'pad', tags: ['fm', 'dark'], params: { harmonicity: 1.5, modulationIndex: 2.2, oscType: 'sine', attack: 0.75, decay: 1.4, sustain: 0.8, release: 2.2, volume: 0.78 } },
  { id: 'fm_brass_lead', name: 'FM Brass Lead', device: 'synth.fm', category: 'lead', tags: ['fm', 'lead'], params: { harmonicity: 2, modulationIndex: 8, oscType: 'sawtooth', attack: 0.01, decay: 0.25, sustain: 0.6, release: 0.4, volume: 0.72 } },
  { id: 'fm_pluck', name: 'FM Pluck', device: 'synth.fm', category: 'pluck', tags: ['fm', 'pluck'], params: { harmonicity: 3, modulationIndex: 6, oscType: 'sine', attack: 0.002, decay: 0.2, sustain: 0.1, release: 0.3, volume: 0.82 } },
  { id: 'fm_808_bass', name: 'FM 808 Bass', device: 'synth.fm', category: 'bass', tags: ['trap', 'fm'], params: { harmonicity: 1, modulationIndex: 3.5, oscType: 'sine', attack: 0.004, decay: 0.7, sustain: 0.7, release: 0.5, volume: 0.85 } },
  { id: 'fm_glass', name: 'FM Glass', device: 'synth.fm', category: 'pluck', tags: ['fm', 'glass'], params: { harmonicity: 5, modulationIndex: 7, oscType: 'sine', attack: 0.003, decay: 0.45, sustain: 0.12, release: 0.7, volume: 0.78 } },
  // 4 drum kits (sample based)
  { id: 'kit_lofi', name: 'Lo-fi Kit (Sampled)', device: 'drum.sampler', category: 'drums', tags: ['lofi', 'drums'], params: { kit: 'starter-core:drumkit_lofi_01', tune: -1, decay: 1, volume: 0.92 } },
  { id: 'kit_house', name: 'House Kit (Sampled)', device: 'drum.sampler', category: 'drums', tags: ['house', 'drums'], params: { kit: 'starter-core:drumkit_house_01', tune: 0, decay: 0.9, volume: 0.92 } },
  { id: 'kit_trap', name: 'Trap Kit (Sampled)', device: 'drum.sampler', category: 'drums', tags: ['trap', 'drums'], params: { kit: 'starter-core:drumkit_trap_01', tune: -2, decay: 1.15, volume: 0.92 } },
  { id: 'kit_synthwave', name: 'Synthwave Kit (Sampled)', device: 'drum.sampler', category: 'drums', tags: ['synthwave', 'drums'], params: { kit: 'starter-core:drumkit_synthwave_01', tune: 1, decay: 1, volume: 0.92 } },
  // 2 sampler presets
  { id: 'ep_warm', name: 'Warm EP (Sampled)', device: 'sampler.multi', category: 'sampler', tags: ['ep', 'sampled', 'keys'], params: { sampleAssetId: 'starter-core:keys_ep_c4', rootNote: 60, attack: 0.005, release: 0.45, cutoff: 9000, volume: 0.9 } },
  { id: 'ep_soft', name: 'Soft EP (Sampled)', device: 'sampler.multi', category: 'sampler', tags: ['ep', 'soft'], params: { sampleAssetId: 'starter-core:keys_ep_c4', rootNote: 60, attack: 0.02, release: 0.8, cutoff: 6000, volume: 0.82 } },
  // 4 effect presets
  { id: 'fx_warm_filter', name: 'Warm Lowpass', device: 'fx.filter', category: 'fx', tags: ['filter', 'warm'], params: { type: 'lowpass', cutoff: 3200, resonance: 0.8 } },
  { id: 'fx_plate_reverb', name: 'Plate Reverb', device: 'fx.reverb', category: 'fx', tags: ['reverb', 'space'], params: { roomSize: 0.82, dampening: 4200, wet: 0.28 } },
  { id: 'fx_dotted_delay', name: 'Dotted Delay', device: 'fx.delay', category: 'fx', tags: ['delay', 'synthwave'], params: { delayTime: 0.34, feedback: 0.38, wet: 0.26 } },
  { id: 'fx_glue_comp', name: 'Glue Compressor', device: 'fx.compressor', category: 'fx', tags: ['compressor', 'master'], params: { threshold: -16, ratio: 2.5, attack: 0.02, release: 0.25 } },
];

export const STARTER_CHAINS: PackChainSeed[] = [
  { id: 'chain_lofi_strip', name: 'Lo-fi Channel Strip', category: 'channel-strip', tags: ['lofi', 'warm'], chain: [
    { device: 'fx.filter', params: { type: 'lowpass', cutoff: 4200, resonance: 0.4 } },
    { device: 'fx.saturation', params: { distortion: 0.32, wet: 0.55 } },
    { device: 'fx.compressor', params: { threshold: -18, ratio: 3, attack: 0.01, release: 0.16 } },
    { device: 'fx.chorus', params: { frequency: 0.6, delayTime: 4, depth: 0.32, wet: 0.22 } },
    { device: 'fx.delay', params: { delayTime: 0.32, feedback: 0.22, wet: 0.14 } },
  ] },
  { id: 'chain_vocal', name: 'Vocal Chain', category: 'channel-strip', tags: ['vocal', 'clean'], chain: [
    { device: 'fx.eq3', params: { low: -3, mid: 1.5, high: 3 } },
    { device: 'fx.compressor', params: { threshold: -20, ratio: 4, attack: 0.006, release: 0.14 } },
    { device: 'fx.reverb', params: { roomSize: 0.55, dampening: 5000, wet: 0.18 } },
  ] },
  { id: 'chain_edm_drop', name: 'EDM Drop Chain', category: 'channel-strip', tags: ['edm', 'drop'], chain: [
    { device: 'fx.eq3', params: { low: 2, mid: -1, high: 2 } },
    { device: 'fx.compressor', params: { threshold: -16, ratio: 4.5, attack: 0.004, release: 0.12 } },
    { device: 'fx.saturation', params: { distortion: 0.4, wet: 0.45 } },
    { device: 'fx.limiter', params: { threshold: -1 } },
  ] },
  { id: 'chain_master_warm', name: 'Warm Master Chain', category: 'master', tags: ['master', 'warm'], chain: [
    { device: 'fx.eq3', params: { low: 1.5, mid: -0.5, high: 1 } },
    { device: 'fx.saturation', params: { distortion: 0.18, wet: 0.3 } },
    { device: 'fx.compressor', params: { threshold: -14, ratio: 2, attack: 0.02, release: 0.25 } },
    { device: 'fx.limiter', params: { threshold: -1 } },
  ] },
  { id: 'chain_master_streaming', name: 'Streaming Master Chain', category: 'master', tags: ['master', 'loud'], chain: [
    { device: 'fx.eq3', params: { low: 0.5, mid: 0, high: 1.5 } },
    { device: 'fx.compressor', params: { threshold: -12, ratio: 2.5, attack: 0.01, release: 0.18 } },
    { device: 'fx.limiter', params: { threshold: -0.8 } },
  ] },
  { id: 'chain_house_bus', name: 'House Bus Glue', category: 'bus', tags: ['house', 'bus'], chain: [
    { device: 'fx.eq3', params: { low: 1, mid: 0, high: 1.5 } },
    { device: 'fx.compressor', params: { threshold: -15, ratio: 2.5, attack: 0.015, release: 0.2 } },
  ] },
  { id: 'chain_808', name: '808 Bass Chain', category: 'channel-strip', tags: ['trap', '808'], chain: [
    { device: 'fx.saturation', params: { distortion: 0.45, wet: 0.55 } },
    { device: 'fx.compressor', params: { threshold: -16, ratio: 4, attack: 0.01, release: 0.18 } },
    { device: 'fx.eq3', params: { low: 3, mid: -2, high: -3 } },
  ] },
  { id: 'chain_synthwave_pad', name: 'Synthwave Pad Chain', category: 'channel-strip', tags: ['synthwave', 'pad'], chain: [
    { device: 'fx.chorus', params: { frequency: 0.8, delayTime: 6, depth: 0.55, wet: 0.45 } },
    { device: 'fx.delay', params: { delayTime: 0.41, feedback: 0.32, wet: 0.2 } },
    { device: 'fx.reverb', params: { roomSize: 0.85, dampening: 4800, wet: 0.3 } },
  ] },
  { id: 'chain_drum_punch', name: 'Drum Punch Chain', category: 'channel-strip', tags: ['drums', 'punchy'], chain: [
    { device: 'fx.eq3', params: { low: 2, mid: -1, high: 2.5 } },
    { device: 'fx.saturation', params: { distortion: 0.25, wet: 0.4 } },
    { device: 'fx.compressor', params: { threshold: -16, ratio: 3.5, attack: 0.003, release: 0.1 } },
  ] },
  { id: 'chain_ambient_space', name: 'Ambient Space', category: 'channel-strip', tags: ['ambient', 'space'], chain: [
    { device: 'fx.phaser', params: { frequency: 0.25, octaves: 2, baseFrequency: 300, wet: 0.35 } },
    { device: 'fx.reverb', params: { roomSize: 0.92, dampening: 5200, wet: 0.42 } },
  ] },
  { id: 'chain_tape_wobble', name: 'Tape Wobble', category: 'channel-strip', tags: ['lofi', 'tape'], chain: [
    { device: 'fx.tremolo', params: { frequency: 0.8, depth: 0.25, wet: 0.5 } },
    { device: 'fx.saturation', params: { distortion: 0.22, wet: 0.4 } },
    { device: 'fx.filter', params: { type: 'lowpass', cutoff: 5200, resonance: 0.5 } },
  ] },
  { id: 'chain_radio', name: 'Radio Lo-fi', category: 'channel-strip', tags: ['lofi', 'radio'], chain: [
    { device: 'fx.filter', params: { type: 'bandpass', cutoff: 1400, resonance: 2.2 } },
    { device: 'fx.saturation', params: { distortion: 0.35, wet: 0.5 } },
    { device: 'fx.tremolo', params: { frequency: 3, depth: 0.2, wet: 0.4 } },
  ] },
];

export const STARTER_KITS: PackKitSeed[] = [
  { id: 'drumkit_lofi_01', name: 'Lo-fi Kit 01', pads: { kick: 'kick_soft_01', snare: 'snare_dusty_01', clap: 'clap_wide_01', hat: 'hat_closed_01', openhat: 'hat_open_01', perc: 'perc_click_01', tom: 'tom_low_01' } },
  { id: 'drumkit_house_01', name: 'House Kit 01', pads: { kick: 'kick_punch_01', snare: 'snare_tight_01', clap: 'clap_tight_01', hat: 'hat_closed_02', openhat: 'hat_open_02', perc: 'perc_shaker_01', tom: 'tom_high_01' } },
  { id: 'drumkit_trap_01', name: 'Trap Kit 01', pads: { kick: 'kick_sub_01', snare: 'snare_tight_02', clap: 'clap_tight_02', hat: 'hat_closed_03', openhat: 'hat_open_03', perc: 'perc_click_02', tom: 'tom_low_02' } },
  { id: 'drumkit_synthwave_01', name: 'Synthwave Kit 01', pads: { kick: 'kick_punch_02', snare: 'snare_fat_01', clap: 'clap_wide_02', hat: 'hat_closed_04', openhat: 'hat_open_04', perc: 'perc_tom_01', tom: 'tom_high_02' } },
];

function chordBar(root: number, intervals: number[], bar: number, velocity = 0.68) {
  return intervals.map((i) => ({
    pitch: root + i,
    startBeat: bar * 4,
    durationBeats: 3.8,
    velocity,
  }));
}

function drumPattern(bpm: number, style: 'lofi' | 'house' | 'trap' | 'synthwave') {
  const notes: PackMidiSeed['notes'] = [];
  const patterns: Record<string, Record<string, number[]>> = {
    lofi: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
    house: { kick: [0, 4, 8, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [2, 6, 10, 14] },
    trap: { kick: [0, 6, 10, 11], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
    synthwave: { kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  };
  const p = patterns[style];
  for (let bar = 0; bar < 2; bar += 1) {
    for (const [pad, steps] of Object.entries(p)) {
      for (const step of steps) {
        notes.push({ pitch: pad, startBeat: bar * 4 + step * 0.25, durationBeats: 0.25, velocity: step % 4 === 0 ? 0.9 : 0.72 });
      }
    }
  }
  return { bpm, notes };
}

function melodySeed(root: number, scaleSteps: number[], bars = 2) {
  const notes: PackMidiSeed['notes'] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    const steps = [0, 0.75, 1.5, 2.25, 3, 3.5];
    steps.forEach((step, i) => {
      const deg = scaleSteps[(i + bar * 2) % scaleSteps.length];
      notes.push({
        pitch: root + deg,
        startBeat: bar * 4 + step,
        durationBeats: i % 3 === 0 ? 0.65 : 0.35,
        velocity: 0.66 + (i % 2) * 0.08,
      });
    });
  }
  return notes;
}

function bassSeed(root: number, mode: 'sustain' | 'offbeat' | 'eighth', bars = 2) {
  const notes: PackMidiSeed['notes'] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    const start = bar * 4;
    if (mode === 'offbeat') {
      for (const o of [0.5, 1.5, 2.5, 3.5]) notes.push({ pitch: root, startBeat: start + o, durationBeats: 0.4, velocity: 0.85 });
    } else if (mode === 'eighth') {
      for (let i = 0; i < 8; i += 1) notes.push({ pitch: root + (i === 7 ? 7 : 0), startBeat: start + i * 0.5, durationBeats: 0.42, velocity: i % 2 === 0 ? 0.85 : 0.7 });
    } else {
      notes.push({ pitch: root, startBeat: start, durationBeats: 2.4, velocity: 0.85 });
      notes.push({ pitch: root + 7, startBeat: start + 2.5, durationBeats: 1.2, velocity: 0.7 });
    }
  }
  return notes;
}

export const STARTER_MIDI: PackMidiSeed[] = [
  {
    id: 'midi_chords_lofi', name: 'Lo-fi 7th Chords (Cm)', bars: 4, bpm: 90, key: 'Cm',
    notes: [...chordBar(60, [0, 3, 7, 10], 0), ...chordBar(63, [0, 4, 7, 11], 1), ...chordBar(68, [0, 4, 7, 11], 2), ...chordBar(65, [0, 3, 7, 10], 3)],
  },
  {
    id: 'midi_chords_house', name: 'House Chords (Am)', bars: 4, bpm: 124, key: 'Am',
    notes: [...chordBar(57, [0, 3, 7], 0, 0.62), ...chordBar(53, [0, 4, 7], 1, 0.62), ...chordBar(60, [0, 4, 7], 2, 0.62), ...chordBar(55, [0, 4, 7], 3, 0.62)],
  },
  {
    id: 'midi_chords_trap', name: 'Trap Chords (Fm)', bars: 4, bpm: 140, key: 'Fm',
    notes: [...chordBar(65, [0, 3, 7], 0), ...chordBar(60, [0, 3, 7], 1), ...chordBar(56, [0, 4, 7], 2), ...chordBar(58, [0, 4, 7], 3)],
  },
  {
    id: 'midi_chords_synthwave', name: 'Synthwave Chords (Dm)', bars: 4, bpm: 110, key: 'Dm',
    notes: [...chordBar(62, [0, 3, 7], 0), ...chordBar(58, [0, 4, 7], 1), ...chordBar(65, [0, 4, 7], 2), ...chordBar(60, [0, 4, 7], 3)],
  },
  { id: 'midi_drums_lofi', name: 'Lo-fi Drum Pattern', bars: 2, ...drumPattern(90, 'lofi') },
  { id: 'midi_drums_house', name: 'House Drum Pattern', bars: 2, ...drumPattern(124, 'house') },
  { id: 'midi_drums_trap', name: 'Trap Drum Pattern', bars: 2, ...drumPattern(140, 'trap') },
  { id: 'midi_drums_synthwave', name: 'Synthwave Drum Pattern', bars: 2, ...drumPattern(110, 'synthwave') },
  { id: 'midi_melody_lofi', name: 'Lo-fi Melody (Cm)', bars: 2, bpm: 90, key: 'Cm', notes: melodySeed(72, [0, 3, 5, 7, 10, 12, 7, 5]) },
  { id: 'midi_melody_house', name: 'House Hook (Am)', bars: 2, bpm: 124, key: 'Am', notes: melodySeed(69, [0, 3, 7, 10, 12, 10, 7, 3]) },
  { id: 'midi_melody_trap', name: 'Trap Bell Line (Fm)', bars: 2, bpm: 140, key: 'Fm', notes: melodySeed(77, [0, 3, 7, 10, 12, 15, 12, 10]) },
  { id: 'midi_melody_synthwave', name: 'Synthwave Arp Lead (Dm)', bars: 2, bpm: 110, key: 'Dm', notes: melodySeed(74, [0, 3, 7, 12, 10, 7, 5, 3]) },
  { id: 'midi_bass_lofi', name: 'Lo-fi Bass Line (Cm)', bars: 2, bpm: 90, key: 'Cm', notes: bassSeed(36, 'sustain') },
  { id: 'midi_bass_house', name: 'House Offbeat Bass (Am)', bars: 2, bpm: 124, key: 'Am', notes: bassSeed(33, 'offbeat') },
  { id: 'midi_bass_trap', name: 'Trap 808 Line (Fm)', bars: 2, bpm: 140, key: 'Fm', notes: bassSeed(29, 'sustain') },
  { id: 'midi_bass_synthwave', name: 'Synthwave Eighth Bass (Dm)', bars: 2, bpm: 110, key: 'Dm', notes: bassSeed(38, 'eighth') },
];

export const STARTER_TEMPLATES: PackTemplateSeed[] = [
  { id: 'template_lofi', name: 'Lo-fi Starter (16 bars)', style: 'lofi', bars: 16, seed: 42 },
  { id: 'template_house', name: 'House Starter (16 bars)', style: 'house', bars: 16, seed: 42 },
  { id: 'template_trap', name: 'Trap Starter (16 bars)', style: 'trap', bars: 16, seed: 42 },
  { id: 'template_synthwave', name: 'Synthwave Starter (16 bars)', style: 'synthwave', bars: 16, seed: 42 },
];

// Optional downloadable pack
export const LOFI_PRESETS: PackPresetSeed[] = [
  { id: 'ess_tape_keys', name: 'Tape Keys', device: 'synth.subtractive', category: 'keys', tags: ['lofi', 'tape'], params: { osc1: 'triangle', osc2: 'saw', cutoff: 1350, envAmount: 650, attack: 0.02, decay: 0.6, sustain: 0.4, release: 0.95, resonance: 1.0 } },
  { id: 'ess_dusty_bass', name: 'Dusty Bass', device: 'synth.subtractive', category: 'bass', tags: ['lofi', 'bass'], params: { osc1: 'triangle', osc2: 'sine', cutoff: 700, envAmount: 420, attack: 0.015, decay: 0.34, sustain: 0.6, release: 0.38, resonance: 0.8 } },
];

export const LOFI_CHAINS: PackChainSeed[] = [
  { id: 'ess_lofi_room', name: 'Lo-fi Room', category: 'channel-strip', tags: ['lofi', 'space'], chain: [
    { device: 'fx.reverb', params: { roomSize: 0.62, dampening: 2800, wet: 0.22 } },
    { device: 'fx.delay', params: { delayTime: 0.33, feedback: 0.2, wet: 0.12 } },
  ] },
  { id: 'ess_warm_master', name: 'Warm Lo-fi Master', category: 'master', tags: ['lofi', 'master'], chain: [
    { device: 'fx.saturation', params: { distortion: 0.2, wet: 0.32 } },
    { device: 'fx.limiter', params: { threshold: -1 } },
  ] },
];

export const LOFI_KIT: PackKitSeed = {
  id: 'ess_drumkit_02',
  name: 'Lo-fi Dust Kit 02',
  pads: { kick: 'ess_kick_01', snare: 'ess_snare_01', clap: 'ess_clap_01', hat: 'ess_hat_01', openhat: 'ess_openhat_01', perc: 'ess_perc_01', tom: 'ess_perc_01' },
};

export const LOFI_MIDI: PackMidiSeed[] = [
  { id: 'ess_midi_drums', name: 'Dusty Drum Loop', bars: 2, ...drumPattern(88, 'lofi') },
];

export const LOFI_TEMPLATES: PackTemplateSeed[] = [
  { id: 'ess_template_lofi', name: 'Lo-fi Essentials (8 bars)', style: 'lofi', bars: 8, seed: 77 },
];
