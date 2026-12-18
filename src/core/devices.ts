/* Hublot_Cheung */
import type { ParamValue } from './schema';

export type ParamType = 'number' | 'select' | 'string' | 'boolean';

export interface ParamSpec {
  key: string;
  type: ParamType;
  default: ParamValue;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  /** i18n key under `params.<key>` */
  labelKey: string;
}

export interface DeviceMeta {
  id: string;
  kind: 'instrument' | 'effect';
  nameKey: string;
  params: ParamSpec[];
}

const num = (
  key: string,
  def: number,
  min: number,
  max: number,
  step = 0.01,
): ParamSpec => ({ key, type: 'number', default: def, min, max, step, labelKey: `params.${key}` });

const sel = (key: string, def: string, options: string[]): ParamSpec => ({
  key,
  type: 'select',
  default: def,
  options,
  labelKey: `params.${key}`,
});

const str = (key: string, def = ''): ParamSpec => ({
  key,
  type: 'string',
  default: def,
  labelKey: `params.${key}`,
});

export const DEVICE_METAS: DeviceMeta[] = [
  {
    id: 'drum.sampler',
    kind: 'instrument',
    nameKey: 'devices.drumSampler',
    params: [
      str('kit', 'builtin:synth-kit'),
      num('tune', 0, -12, 12, 1),
      num('decay', 1, 0.3, 2, 0.05),
      num('volume', 0.9, 0, 1, 0.01),
    ],
  },
  {
    id: 'synth.subtractive',
    kind: 'instrument',
    nameKey: 'devices.subtractive',
    params: [
      sel('osc1', 'saw', ['saw', 'square', 'sine', 'triangle', 'pulse']),
      sel('osc2', 'square', ['saw', 'square', 'sine', 'triangle', 'pulse']),
      num('detune', 6, -50, 50, 1),
      num('cutoff', 2400, 100, 12000, 10),
      num('resonance', 1.2, 0, 8, 0.1),
      num('attack', 0.01, 0.001, 2, 0.001),
      num('decay', 0.25, 0.01, 2, 0.01),
      num('sustain', 0.55, 0, 1, 0.01),
      num('release', 0.5, 0.01, 3, 0.01),
      num('envAmount', 1200, 0, 8000, 50),
      num('lfoRate', 2, 0.1, 10, 0.1),
      num('lfoDepth', 0, 0, 1000, 10),
      num('glide', 0, 0, 0.5, 0.01),
    ],
  },
  {
    id: 'synth.fm',
    kind: 'instrument',
    nameKey: 'devices.fm',
    params: [
      num('harmonicity', 2, 0.5, 8, 0.1),
      num('modulationIndex', 5, 0, 20, 0.1),
      sel('oscType', 'sine', ['sine', 'triangle', 'sawtooth', 'square']),
      num('attack', 0.01, 0.001, 2, 0.001),
      num('decay', 0.3, 0.01, 2, 0.01),
      num('sustain', 0.5, 0, 1, 0.01),
      num('release', 0.6, 0.01, 3, 0.01),
      num('volume', 0.8, 0, 1, 0.01),
    ],
  },
  {
    id: 'sampler.multi',
    kind: 'instrument',
    nameKey: 'devices.multiSampler',
    params: [
      str('instrumentId', ''),
      str('sampleAssetId', ''),
      num('rootNote', 60, 36, 84, 1),
      num('attack', 0.01, 0, 1, 0.005),
      num('release', 0.3, 0.01, 2, 0.01),
      num('cutoff', 8000, 100, 12000, 10),
      num('volume', 0.9, 0, 1, 0.01),
    ],
  },
  {
    id: 'fx.eq3',
    kind: 'effect',
    nameKey: 'devices.eq3',
    params: [num('low', 0, -18, 18, 0.5), num('mid', 0, -18, 18, 0.5), num('high', 0, -18, 18, 0.5)],
  },
  {
    id: 'fx.filter',
    kind: 'effect',
    nameKey: 'devices.filter',
    params: [
      sel('type', 'lowpass', ['lowpass', 'highpass', 'bandpass']),
      num('cutoff', 2000, 40, 12000, 10),
      num('resonance', 1, 0, 10, 0.1),
    ],
  },
  {
    id: 'fx.compressor',
    kind: 'effect',
    nameKey: 'devices.compressor',
    params: [
      num('threshold', -18, -60, 0, 1),
      num('ratio', 3, 1, 20, 0.5),
      num('attack', 0.01, 0.001, 1, 0.001),
      num('release', 0.2, 0.01, 2, 0.01),
    ],
  },
  {
    id: 'fx.limiter',
    kind: 'effect',
    nameKey: 'devices.limiter',
    params: [num('threshold', -1, -30, 0, 0.5)],
  },
  {
    id: 'fx.reverb',
    kind: 'effect',
    nameKey: 'devices.reverb',
    params: [
      num('roomSize', 0.7, 0, 0.95, 0.01),
      num('dampening', 3000, 100, 12000, 50),
      num('wet', 0.25, 0, 1, 0.01),
    ],
  },
  {
    id: 'fx.delay',
    kind: 'effect',
    nameKey: 'devices.delay',
    params: [num('delayTime', 0.3, 0.02, 1, 0.01), num('feedback', 0.3, 0, 0.9, 0.01), num('wet', 0.25, 0, 1, 0.01)],
  },
  {
    id: 'fx.chorus',
    kind: 'effect',
    nameKey: 'devices.chorus',
    params: [
      num('frequency', 1.5, 0.1, 10, 0.1),
      num('delayTime', 3.5, 1, 20, 0.1),
      num('depth', 0.5, 0, 1, 0.01),
      num('wet', 0.5, 0, 1, 0.01),
    ],
  },
  {
    id: 'fx.saturation',
    kind: 'effect',
    nameKey: 'devices.saturation',
    params: [num('distortion', 0.3, 0, 1, 0.01), num('wet', 0.6, 0, 1, 0.01)],
  },
  {
    id: 'fx.bitcrusher',
    kind: 'effect',
    nameKey: 'devices.bitcrusher',
    params: [num('bits', 6, 1, 16, 1)],
  },
  {
    id: 'fx.phaser',
    kind: 'effect',
    nameKey: 'devices.phaser',
    params: [
      num('frequency', 0.5, 0.1, 10, 0.1),
      num('octaves', 3, 0, 6, 0.5),
      num('baseFrequency', 350, 50, 2000, 10),
      num('wet', 0.5, 0, 1, 0.01),
    ],
  },
  {
    id: 'fx.tremolo',
    kind: 'effect',
    nameKey: 'devices.tremolo',
    params: [num('frequency', 4, 0.1, 20, 0.1), num('depth', 0.5, 0, 1, 0.01), num('wet', 0.5, 0, 1, 0.01)],
  },
  {
    id: 'fx.stereo',
    kind: 'effect',
    nameKey: 'devices.stereo',
    params: [num('width', 0.7, 0, 1, 0.01)],
  },
  {
    id: 'fx.utility',
    kind: 'effect',
    nameKey: 'devices.utility',
    params: [num('gain', 0, -24, 24, 0.5), num('pan', 0, -1, 1, 0.01)],
  },
  {
    id: 'fx.convolver',
    kind: 'effect',
    nameKey: 'devices.convolver',
    params: [str('irAssetId', ''), num('wet', 0.3, 0, 1, 0.01)],
  },
  {
    id: 'fx.gate',
    kind: 'effect',
    nameKey: 'devices.gate',
    params: [num('threshold', -35, -60, 0, 1), num('smoothing', 0.1, 0, 0.5, 0.01)],
  },
  {
    id: 'fx.flanger',
    kind: 'effect',
    nameKey: 'devices.flanger',
    params: [
      num('frequency', 0.8, 0.1, 10, 0.1),
      num('delayTime', 2.5, 1, 10, 0.1),
      num('depth', 0.6, 0, 1, 0.01),
      num('feedback', 0.3, 0, 0.8, 0.01),
      num('wet', 0.5, 0, 1, 0.01),
    ],
  },
  {
    id: 'fx.autofilter',
    kind: 'effect',
    nameKey: 'devices.autofilter',
    params: [
      num('frequency', 1.5, 0.1, 10, 0.1),
      num('baseFrequency', 300, 50, 2000, 10),
      num('octaves', 2.5, 0, 5, 0.1),
      num('depth', 0.6, 0, 1, 0.01),
      num('wet', 0.7, 0, 1, 0.01),
    ],
  },
  {
    id: 'fx.sidechain',
    kind: 'effect',
    nameKey: 'devices.sidechain',
    params: [num('depth', 0.65, 0, 1, 0.01), sel('sync', 'beat', ['half', 'beat', 'double'])],
  },
  {
    id: 'fx.analyzer',
    kind: 'effect',
    nameKey: 'devices.analyzer',
    params: [num('smoothing', 0.8, 0, 1, 0.01)],
  },
  {
    id: 'fx.loudness',
    kind: 'effect',
    nameKey: 'devices.loudness',
    params: [sel('target', '-14', ['-14', '-16', '-23'])],
  },
  {
    id: 'fx.tuner',
    kind: 'effect',
    nameKey: 'devices.tuner',
    params: [num('reference', 440, 400, 480, 1)],
  },
];

const DEVICE_MAP = new Map(DEVICE_METAS.map((d) => [d.id, d]));

export function getDeviceMeta(deviceId: string): DeviceMeta | undefined {
  return DEVICE_MAP.get(deviceId);
}

export function defaultParams(deviceId: string): Record<string, ParamValue> {
  const meta = DEVICE_MAP.get(deviceId);
  if (!meta) return {};
  const out: Record<string, ParamValue> = {};
  for (const p of meta.params) out[p.key] = p.default;
  return out;
}

export function mergeParams(
  deviceId: string,
  params?: Record<string, ParamValue>,
): Record<string, ParamValue> {
  return { ...defaultParams(deviceId), ...(params ?? {}) };
}

export function effectDevices(): DeviceMeta[] {
  return DEVICE_METAS.filter((d) => d.kind === 'effect');
}

export function instrumentDevices(): DeviceMeta[] {
  return DEVICE_METAS.filter((d) => d.kind === 'instrument');
}
