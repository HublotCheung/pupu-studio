/* Hublot_Cheung */
import * as Tone from 'tone';
import { defaultParams, mergeParams } from '../core/devices';
import { resolvePreset, type Preset } from '../core/presets';
import type { EffectSlot, ParamValue, Track } from '../core/schema';
import { midiToFreq, noteNameToMidi } from '../core/theory';
import type { DrumKitDef, FxChainDef, InstrumentDef } from '../packs/manifest';
import { getDrumKit, getFxChain, getInstrumentDef, getRegistry } from '../packs/registry';

export interface DeviceContext {
  buffers: Map<string, AudioBuffer>;
  bpm: number;
  resolvePreset: (id: string | undefined) => Preset | undefined;
  resolveKit: (id: string | undefined) => DrumKitDef | undefined;
  resolveChain: (id: string | undefined) => FxChainDef | undefined;
  resolveInstrument: (id: string | undefined) => InstrumentDef | undefined;
}

export function createDeviceContext(buffers: Map<string, AudioBuffer>, bpm = 120): DeviceContext {
  const packPresets = getRegistry()?.presets ?? [];
  return {
    buffers,
    bpm,
    resolvePreset: (id) => resolvePreset(id, packPresets),
    resolveKit: (id) => (id && !id.startsWith('builtin:') ? getDrumKit(id) : undefined),
    resolveChain: (id) => (id ? getFxChain(id) : undefined),
    resolveInstrument: (id) => (id ? getInstrumentDef(id) : undefined),
  };
}

export interface InstrumentNode {
  output: Tone.ToneAudioNode;
  trigger: (pitch: number | string, velocity: number, time: number, durationSec: number) => void;
  dispose: () => void;
}

export interface EffectNode {
  input: Tone.ToneAudioNode;
  output: Tone.ToneAudioNode;
  dispose: () => void;
}

function mapOsc(type: string): 'sawtooth' | 'square' | 'sine' | 'triangle' {
  if (type === 'saw' || type === 'sawtooth') return 'sawtooth';
  if (type === 'square' || type === 'pulse') return 'square';
  if (type === 'triangle') return 'triangle';
  return 'sine';
}

function pitchToMidi(pitch: number | string): number {
  if (typeof pitch === 'number') return pitch;
  return noteNameToMidi(pitch);
}

// ---------------------------------------------------------------------------
// Impulse response generation (for reverb / convolver)
// ---------------------------------------------------------------------------

function createImpulseResponse(
  context: BaseAudioContext,
  decaySeconds: number,
  dampening: number,
  seed = 1337,
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * decaySeconds));
  const buffer = context.createBuffer(2, length, sampleRate);
  let state = seed >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
  const alpha = Math.exp((-2 * Math.PI * Math.max(100, dampening)) / sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / sampleRate;
      const env = Math.exp((-t * 6.9) / decaySeconds);
      const noise = rand();
      lp = (1 - alpha) * noise + alpha * lp;
      data[i] = lp * env * 0.6;
    }
  }
  return buffer;
}

// ---------------------------------------------------------------------------
// Instruments
// ---------------------------------------------------------------------------

function createDrumSampler(params: Record<string, ParamValue>, ctx: DeviceContext): InstrumentNode {
  const output = new Tone.Gain(Number(params.volume ?? 0.9));
  const kitId = String(params.kit ?? 'builtin:synth-kit');
  const kit = ctx.resolveKit(kitId);
  const tune = Number(params.tune ?? 0);
  const pads = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc', 'tom'];

  const playerPools = new Map<string, { players: Tone.Player[]; index: number }>();
  const synths = new Map<string, Tone.MembraneSynth | Tone.NoiseSynth>();

  for (const pad of pads) {
    const assetId = kit?.pads[pad];
    const buffer = assetId ? ctx.buffers.get(assetId) : undefined;
    if (buffer) {
      const players: Tone.Player[] = [];
      for (let i = 0; i < 2; i += 1) {
        const player = new Tone.Player(new Tone.ToneAudioBuffer(buffer));
        player.playbackRate = Math.pow(2, tune / 12);
        player.connect(output);
        players.push(player);
      }
      playerPools.set(pad, { players, index: 0 });
    } else if (pad === 'kick' || pad === 'tom') {
      const synth = new Tone.MembraneSynth({
        pitchDecay: pad === 'kick' ? 0.045 : 0.08,
        octaves: pad === 'kick' ? 6 : 3,
        envelope: { attack: 0.001, decay: pad === 'kick' ? 0.32 : 0.2, sustain: 0, release: 0.08 },
      }).connect(output);
      synths.set(pad, synth);
    } else {
      const synth = new Tone.NoiseSynth({
        noise: { type: pad === 'hat' || pad === 'openhat' ? 'white' : 'pink' },
        envelope: {
          attack: 0.001,
          decay: pad === 'openhat' ? 0.28 : pad === 'clap' ? 0.13 : 0.07,
          sustain: 0,
          release: 0.02,
        },
      }).connect(output);
      synths.set(pad, synth);
    }
  }

  return {
    output,
    trigger(pitch, velocity, time) {
      const pad = typeof pitch === 'string' ? pitch : pitch===35||pitch===36?'kick':pitch===38||pitch===40?'snare':pitch===39?'clap':[46,49,51,57].includes(pitch)?'openhat':[42,44].includes(pitch)?'hat':pitch>=41&&pitch<=50?'tom':'perc';
      const pool = playerPools.get(pad);
      if (pool) {
        const player = pool.players[pool.index % pool.players.length];
        pool.index += 1;
        try {
          player.start(time);
        } catch {
          try {
            player.stop(time);
            player.start(time);
          } catch {
            // ignore scheduling conflicts
          }
        }
        return;
      }
      const synth = synths.get(pad) ?? synths.get('kick');
      if (!synth) return;
      try {
        if (synth instanceof Tone.MembraneSynth) {
          synth.triggerAttackRelease(pad === 'tom' ? 'G1' : 'C1', 0.25, time, velocity);
        } else {
          synth.triggerAttackRelease(pad === 'openhat' ? 0.25 : 0.09, time, velocity);
        }
      } catch {
        // ignore scheduling conflicts
      }
    },
    dispose() {
      playerPools.forEach((pool) => pool.players.forEach((p) => p.dispose()));
      synths.forEach((s) => s.dispose());
      output.dispose();
    },
  };
}

function createSubtractive(params: Record<string, ParamValue>): InstrumentNode {
  const output = new Tone.Gain(1);
  const synth = new Tone.PolySynth(Tone.MonoSynth, {
    oscillator: { type: mapOsc(String(params.osc1 ?? 'saw')) },
    filter: {
      type: 'lowpass',
      frequency: Number(params.cutoff ?? 2400),
      Q: Number(params.resonance ?? 1.2),
    },
    envelope: {
      attack: Number(params.attack ?? 0.01),
      decay: Number(params.decay ?? 0.25),
      sustain: Number(params.sustain ?? 0.55),
      release: Number(params.release ?? 0.5),
    },
    filterEnvelope: {
      attack: Number(params.attack ?? 0.01),
      decay: Number(params.decay ?? 0.25),
      sustain: Math.min(1, Number(params.sustain ?? 0.55) * 0.6),
      release: Number(params.release ?? 0.5),
      baseFrequency: Number(params.cutoff ?? 2400),
      octaves: Math.max(0, Number(params.envAmount ?? 1200) / 1200),
    },
    portamento: Number(params.glide ?? 0),
  });
  synth.maxPolyphony = 16;
  synth.volume.value = -5;
  synth.connect(output);

  return {
    output,
    trigger(pitch, velocity, time, durationSec) {
      try {
        const freq = midiToFreq(pitchToMidi(pitch));
        synth.triggerAttackRelease(freq, Math.max(0.03, durationSec), time, Math.max(0.05, Math.min(1, velocity)));
      } catch {
        // ignore
      }
    },
    dispose() {
      synth.dispose();
      output.dispose();
    },
  };
}

function createFmSynth(params: Record<string, ParamValue>): InstrumentNode {
  const output = new Tone.Gain(Number(params.volume ?? 0.8));
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: Number(params.harmonicity ?? 2),
    modulationIndex: Number(params.modulationIndex ?? 5),
    oscillator: { type: mapOsc(String(params.oscType ?? 'sine')) as 'sine' },
    envelope: {
      attack: Number(params.attack ?? 0.01),
      decay: Number(params.decay ?? 0.3),
      sustain: Number(params.sustain ?? 0.5),
      release: Number(params.release ?? 0.6),
    },
  });
  synth.maxPolyphony = 16;
  synth.volume.value = -5;
  synth.connect(output);

  return {
    output,
    trigger(pitch, velocity, time, durationSec) {
      try {
        const freq = midiToFreq(pitchToMidi(pitch));
        synth.triggerAttackRelease(freq, Math.max(0.03, durationSec), time, Math.max(0.05, Math.min(1, velocity)));
      } catch {
        // ignore
      }
    },
    dispose() {
      synth.dispose();
      output.dispose();
    },
  };
}

function createMultiSampler(params: Record<string, ParamValue>, ctx: DeviceContext): InstrumentNode {
  const output = new Tone.Gain(Number(params.volume ?? 0.9));
  const instrumentId = String(params.instrumentId ?? '');
  const instrument = ctx.resolveInstrument(instrumentId);
  const zones =
    instrument?.zones && instrument.zones.length > 0
      ? instrument.zones
      : instrument
        ? [
            {
              sampleAssetId: instrument.sampleAssetId,
              rootNote: instrument.rootNote,
              lowNote: 0,
              highNote: 127,
              velocityLow: 0,
              velocityHigh: 127,
            },
          ]
        : [];

  if (zones.length > 0) {
    const zonePools = zones
      .map((zone) => {
        const zoneBuffer = ctx.buffers.get(zone.sampleAssetId);
        if (!zoneBuffer) return null;
        const players: Tone.Player[] = [];
        for (let i = 0; i < 2; i += 1) {
          const player = new Tone.Player(new Tone.ToneAudioBuffer(zoneBuffer));
          player.connect(output);
          players.push(player);
        }
        return { zone, players, index: 0 };
      })
      .filter((pool): pool is NonNullable<typeof pool> => pool !== null);

    if (zonePools.length > 0) {
      return {
        output,
        trigger(pitch, velocity, time, durationSec) {
          const midi = pitchToMidi(pitch);
          const vel = Math.round(Math.max(0, Math.min(1, velocity)) * 127);
          let pool =
            zonePools.find(
              (candidate) =>
                midi >= candidate.zone.lowNote &&
                midi <= candidate.zone.highNote &&
                vel >= candidate.zone.velocityLow &&
                vel <= candidate.zone.velocityHigh,
            ) ?? zonePools.find((candidate) => midi >= candidate.zone.lowNote && midi <= candidate.zone.highNote);
          if (!pool) {
            pool = zonePools.reduce((best, current) =>
              Math.abs(current.zone.rootNote - midi) < Math.abs(best.zone.rootNote - midi) ? current : best,
            );
          }
          const rate = Math.pow(2, (midi - pool.zone.rootNote) / 12);
          const player = pool.players[pool.index % pool.players.length];
          pool.index += 1;
          try {
            player.playbackRate = Math.max(0.25, Math.min(4, rate));
            player.volume.value = Tone.gainToDb(Math.max(0.05, Math.min(1, velocity)));
            player.start(time, 0, Math.max(0.05, durationSec + 0.4));
          } catch {
            // ignore scheduling conflicts
          }
        },
        dispose() {
          zonePools.forEach((pool) => pool.players.forEach((p) => p.dispose()));
          output.dispose();
        },
      };
    }
  }

  const sampleId = String(params.sampleAssetId ?? '');
  const buffer = sampleId ? ctx.buffers.get(sampleId) : undefined;
  const rootNote = Number(params.rootNote ?? 60);

  if (buffer) {
    const players: Tone.Player[] = [];
    for (let i = 0; i < 6; i += 1) {
      const player = new Tone.Player(new Tone.ToneAudioBuffer(buffer));
      player.connect(output);
      players.push(player);
    }
    let index = 0;
    return {
      output,
      trigger(pitch, velocity, time, durationSec) {
        const midi = pitchToMidi(pitch);
        const rate = Math.pow(2, (midi - rootNote) / 12);
        const player = players[index % players.length];
        index += 1;
        try {
          player.playbackRate = Math.max(0.25, Math.min(4, rate));
          player.volume.value = Tone.gainToDb(Math.max(0.05, Math.min(1, velocity)));
          player.start(time, 0, Math.max(0.05, durationSec + 0.4));
        } catch {
          // ignore
        }
      },
      dispose() {
        players.forEach((p) => p.dispose());
        output.dispose();
      },
    };
  }

  // Fallback: soft poly synth when the sample asset is not available.
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: {
      attack: Number(params.attack ?? 0.01),
      decay: 0.3,
      sustain: 0.5,
      release: Number(params.release ?? 0.3),
    },
  });
  synth.maxPolyphony = 16;
  synth.volume.value = -6;
  synth.connect(output);
  return {
    output,
    trigger(pitch, velocity, time, durationSec) {
      try {
        synth.triggerAttackRelease(midiToFreq(pitchToMidi(pitch)), Math.max(0.03, durationSec), time, velocity);
      } catch {
        // ignore
      }
    },
    dispose() {
      synth.dispose();
      output.dispose();
    },
  };
}

export function createInstrument(
  device: string,
  params: Record<string, ParamValue>,
  ctx: DeviceContext,
): InstrumentNode {
  switch (device) {
    case 'drum.sampler':
      return createDrumSampler(mergeParams('drum.sampler', params), ctx);
    case 'synth.fm':
      return createFmSynth(mergeParams('synth.fm', params));
    case 'sampler.multi':
      return createMultiSampler(mergeParams('sampler.multi', params), ctx);
    case 'synth.subtractive':
    default:
      return createSubtractive(mergeParams('synth.subtractive', params));
  }
}

export function createInstrumentForTrack(track: Track, ctx: DeviceContext): InstrumentNode {
  const preset = ctx.resolvePreset(track.instrument.preset);
  const device = track.instrument.device || preset?.device || 'synth.subtractive';
  const params: Record<string, ParamValue> = {
    ...(preset?.params ?? {}),
    ...(track.instrument.params ?? {}),
  };
  return createInstrument(device, params, ctx);
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

function wrapWetEffect(node: Tone.ToneAudioNode & { wet?: Tone.Signal<'normalRange'> }): EffectNode {
  return {
    input: node,
    output: node,
    dispose: () => node.dispose(),
  };
}

export function createEffectNode(slot: EffectSlot, ctx: DeviceContext): EffectNode {
  const device = slot.device;
  const params = mergeParams(device, slot.params);
  const context = Tone.getContext().rawContext as BaseAudioContext;

  switch (device) {
    case 'fx.eq3': {
      const node = new Tone.EQ3({
        low: Number(params.low ?? 0),
        mid: Number(params.mid ?? 0),
        high: Number(params.high ?? 0),
      });
      return wrapWetEffect(node);
    }
    case 'fx.filter': {
      const node = new Tone.Filter({
        type: String(params.type ?? 'lowpass') as BiquadFilterType,
        frequency: Number(params.cutoff ?? 2000),
        Q: Number(params.resonance ?? 1),
      });
      return wrapWetEffect(node);
    }
    case 'fx.compressor': {
      const node = new Tone.Compressor({
        threshold: Number(params.threshold ?? -18),
        ratio: Number(params.ratio ?? 3),
        attack: Number(params.attack ?? 0.01),
        release: Number(params.release ?? 0.2),
      });
      return wrapWetEffect(node);
    }
    case 'fx.limiter': {
      const node = new Tone.Limiter(Number(params.threshold ?? -1));
      return wrapWetEffect(node);
    }
    case 'fx.reverb': {
      const decay = 0.8 + Number(params.roomSize ?? 0.7) * 4;
      const ir = createImpulseResponse(context, decay, Number(params.dampening ?? 3000));
      const input = new Tone.Gain(1);
      const output = new Tone.Gain(1);
      const dry = new Tone.Gain(1);
      const wetGain = new Tone.Gain(Number(params.wet ?? 0.25));
      const convolver = new Tone.Convolver(ir);
      input.connect(dry);
      dry.connect(output);
      input.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(output);
      return {
        input,
        output,
        dispose() {
          convolver.dispose();
          dry.dispose();
          wetGain.dispose();
          input.dispose();
          output.dispose();
        },
      };
    }
    case 'fx.convolver': {
      const irId = String(params.irAssetId ?? '');
      const irBuffer = irId ? ctx.buffers.get(irId) : undefined;
      const ir = irBuffer ?? createImpulseResponse(context, 2.2, 4000, 4242);
      const input = new Tone.Gain(1);
      const output = new Tone.Gain(1);
      const dry = new Tone.Gain(1);
      const wetGain = new Tone.Gain(Number(params.wet ?? 0.3));
      const convolver = new Tone.Convolver(ir);
      input.connect(dry);
      dry.connect(output);
      input.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(output);
      return {
        input,
        output,
        dispose() {
          convolver.dispose();
          dry.dispose();
          wetGain.dispose();
          input.dispose();
          output.dispose();
        },
      };
    }
    case 'fx.delay': {
      const node = new Tone.FeedbackDelay({
        delayTime: Number(params.delayTime ?? 0.3),
        feedback: Number(params.feedback ?? 0.3),
        wet: Number(params.wet ?? 0.25),
      });
      return wrapWetEffect(node);
    }
    case 'fx.chorus': {
      const node = new Tone.Chorus({
        frequency: Number(params.frequency ?? 1.5),
        delayTime: Number(params.delayTime ?? 3.5),
        depth: Number(params.depth ?? 0.5),
        wet: Number(params.wet ?? 0.5),
      }).start();
      return wrapWetEffect(node);
    }
    case 'fx.saturation': {
      const node = new Tone.Distortion({
        distortion: Number(params.distortion ?? 0.3),
        wet: Number(params.wet ?? 0.6),
      });
      return wrapWetEffect(node);
    }
    case 'fx.bitcrusher': {
      const node = new Tone.BitCrusher({ bits: Math.round(Number(params.bits ?? 6)) });
      return wrapWetEffect(node);
    }
    case 'fx.phaser': {
      const node = new Tone.Phaser({
        frequency: Number(params.frequency ?? 0.5),
        octaves: Number(params.octaves ?? 3),
        baseFrequency: Number(params.baseFrequency ?? 350),
        wet: Number(params.wet ?? 0.5),
      });
      return wrapWetEffect(node);
    }
    case 'fx.tremolo': {
      const node = new Tone.Tremolo({
        frequency: Number(params.frequency ?? 4),
        depth: Number(params.depth ?? 0.5),
        wet: Number(params.wet ?? 0.5),
      }).start();
      return wrapWetEffect(node);
    }
    case 'fx.stereo': {
      const node = new Tone.StereoWidener(Number(params.width ?? 0.7));
      return wrapWetEffect(node);
    }
    case 'fx.utility': {
      const node = new Tone.PanVol({
        pan: Number(params.pan ?? 0),
        volume: Number(params.gain ?? 0),
      });
      return wrapWetEffect(node);
    }
    case 'fx.gate': {
      const node = new Tone.Gate({
        threshold: Number(params.threshold ?? -35),
        smoothing: Number(params.smoothing ?? 0.1),
      });
      return wrapWetEffect(node);
    }
    case 'fx.flanger': {
      const node = new Tone.Chorus({
        frequency: Number(params.frequency ?? 0.8),
        delayTime: Number(params.delayTime ?? 2.5),
        depth: Number(params.depth ?? 0.6),
        feedback: Number(params.feedback ?? 0.3),
        wet: Number(params.wet ?? 0.5),
      }).start();
      return wrapWetEffect(node);
    }
    case 'fx.autofilter': {
      const node = new Tone.AutoFilter({
        frequency: Number(params.frequency ?? 1.5),
        baseFrequency: Number(params.baseFrequency ?? 300),
        octaves: Number(params.octaves ?? 2.5),
        depth: Number(params.depth ?? 0.6),
        wet: Number(params.wet ?? 0.7),
      }).start();
      return wrapWetEffect(node);
    }
    case 'fx.sidechain': {
      const depth = Math.max(0, Math.min(1, Number(params.depth ?? 0.65)));
      const sync = String(params.sync ?? 'beat');
      const cyclesPerBeat = sync === 'half' ? 0.5 : sync === 'double' ? 2 : 1;
      const input = new Tone.Gain(1);
      const gain = new Tone.Gain(1);
      const output = new Tone.Gain(1);
      input.connect(gain);
      gain.connect(output);
      const lfo = new Tone.LFO({
        frequency: (ctx.bpm / 60) * cyclesPerBeat,
        min: 1 - depth,
        max: 1,
        type: 'sine',
      });
      lfo.connect(gain.gain);
      lfo.start();
      return {
        input,
        output,
        dispose() {
          lfo.dispose();
          gain.dispose();
          input.dispose();
          output.dispose();
        },
      };
    }
    case 'fx.analyzer':
    case 'fx.loudness':
    case 'fx.tuner': {
      // Analysis-oriented devices are transparent pass-through inserts; metering is
      // shown on the master channel strip.
      const node = new Tone.Gain(1);
      return wrapWetEffect(node);
    }
    default: {
      const node = new Tone.Gain(1);
      return wrapWetEffect(node);
    }
  }
}

export interface EffectChainNode {
  input: Tone.ToneAudioNode;
  output: Tone.ToneAudioNode;
  dispose: () => void;
}

export function buildEffectChain(slots: EffectSlot[], ctx: DeviceContext): EffectChainNode {
  const input = new Tone.Gain(1);
  const output = new Tone.Gain(1);
  const nodes: EffectNode[] = [];
  let prev: Tone.ToneAudioNode = input;
  for (const slot of slots) {
    if (slot.bypass) continue;
    try {
      const fx = createEffectNode(slot, ctx);
      nodes.push(fx);
      prev.connect(fx.input);
      prev = fx.output;
    } catch (err) {
      console.warn(`Failed to create effect ${slot.device}`, err);
    }
  }
  prev.connect(output);
  return {
    input,
    output,
    dispose() {
      nodes.forEach((n) => {
        try {
          n.dispose();
        } catch {
          // ignore dispose errors
        }
      });
      input.dispose();
      output.dispose();
    },
  };
}

export function chainSlotsFromDef(chain: FxChainDef): EffectSlot[] {
  return chain.chain.map((entry, index) => ({
    id: `chain_${index}_${entry.device}`,
    device: entry.device,
    params: { ...defaultParams(entry.device), ...entry.params },
    bypass: false,
  }));
}

/** Collect every audio asset id referenced by a project (for preloading). */
export function collectAssetIds(project: {
  tracks: Track[];
  master: { inserts: EffectSlot[] };
}): string[] {
  const ids = new Set<string>();
  const registry = getRegistry();
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      if (clip.kind === 'audio') ids.add(clip.assetId);
    }
    const preset = resolvePreset(track.instrument.preset, registry?.presets ?? []);
    const params: Record<string, ParamValue> = {
      ...(preset?.params ?? {}),
      ...(track.instrument.params ?? {}),
    };
    const device = track.instrument.device || preset?.device;
    if (device === 'drum.sampler') {
      const kitId = String(params.kit ?? '');
      if (kitId && !kitId.startsWith('builtin:')) {
        const kit = getDrumKit(kitId);
        if (kit) Object.values(kit.pads).forEach((id) => ids.add(id));
      }
    }
    if (device === 'sampler.multi') {
      const instrumentId = String(params.instrumentId ?? '');
      if (instrumentId) {
        const instrument = getInstrumentDef(instrumentId);
        if (instrument?.zones) {
          instrument.zones.forEach((zone) => ids.add(zone.sampleAssetId));
        } else if (instrument) {
          ids.add(instrument.sampleAssetId);
        }
      }
      const sampleId = String(params.sampleAssetId ?? '');
      if (sampleId) ids.add(sampleId);
    }
    for (const slot of track.inserts) {
      if (slot.device === 'fx.convolver') {
        const irId = String(slot.params.irAssetId ?? '');
        if (irId) ids.add(irId);
      }
    }
  }
  for (const slot of project.master.inserts) {
    if (slot.device === 'fx.convolver') {
      const irId = String(slot.params.irAssetId ?? '');
      if (irId) ids.add(irId);
    }
  }
  return [...ids];
}
