/* Hublot_Cheung */
import {DEPTHS,type Depth} from '../agent/capabilities';
export type ThemeId = 'light' | 'dark' | 'system' | 'midnight' | 'sunset' | 'forest' | 'graphite';
export const MATERIALS = ['glass', 'metal', 'paper', 'solid'] as const;
export type Material = (typeof MATERIALS)[number];
export type AccentId = 'theme' | 'blue' | 'violet' | 'green' | 'orange' | 'pink' | 'graphite';
export type MotionPref = 'system' | 'full' | 'reduced';
export type Density = 'comfortable' | 'compact';
export type LayoutPresetId = 'classic' | 'focus' | 'mixer' | 'minimal' | 'custom';
export type LatencyHint = 'interactive' | 'balanced' | 'playback';

export interface ThemeMeta {
  id: ThemeId;
  preview: { bg: string; surface: string; muted: string; text: string; accent: string };
  dark?: boolean;
}

export const THEMES: ThemeMeta[] = [
  { id: 'light', preview: { bg: '#f5f5f7', surface: '#ffffff', muted: '#e8e8ed', text: '#1d1d1f', accent: '#0071e3' } },
  { id: 'dark', preview: { bg: '#0c0c10', surface: '#18181d', muted: '#2c2c34', text: '#f5f5f7', accent: '#0a84ff' }, dark: true },
  { id: 'system', preview: { bg: 'linear-gradient(135deg,#f5f5f7 0 50%,#0c0c10 50% 100%)', surface: '#ffffff', muted: '#d2d2d7', text: '#1d1d1f', accent: '#0071e3' } },
  { id: 'midnight', preview: { bg: '#080b1a', surface: '#10152b', muted: '#1c2444', text: '#eef2ff', accent: '#818cf8' }, dark: true },
  { id: 'sunset', preview: { bg: '#fbf4ee', surface: '#fffdfa', muted: '#efe0d3', text: '#2b1d16', accent: '#b34e16' } },
  { id: 'forest', preview: { bg: '#f1f6f1', surface: '#ffffff', muted: '#dce9dc', text: '#14251b', accent: '#1f7a54' } },
  { id: 'graphite', preview: { bg: '#f2f2f4', surface: '#ffffff', muted: '#e0e0e4', text: '#1d1d1f', accent: '#48484a' } },
];

export interface AccentMeta {
  id: AccentId;
  color: string;
  hover: string;
  soft: string;
  accent2: string;
}

export const ACCENTS: AccentMeta[] = [
  { id: 'theme', color: '', hover: '', soft: '', accent2: '' },
  { id: 'blue', color: '#0071e3', hover: '#0077ed', soft: 'rgba(0,113,227,0.10)', accent2: '#0a84ff' },
  { id: 'violet', color: '#6d5ce7', hover: '#7c6cf0', soft: 'rgba(109,92,231,0.12)', accent2: '#8b7cff' },
  { id: 'green', color: '#1f8a5b', hover: '#24996a', soft: 'rgba(31,138,91,0.12)', accent2: '#34c759' },
  { id: 'orange', color: '#c2571a', hover: '#d46625', soft: 'rgba(194,87,26,0.12)', accent2: '#ff9f0a' },
  { id: 'pink', color: '#c2185b', hover: '#d6226a', soft: 'rgba(194,24,91,0.12)', accent2: '#ff375f' },
  { id: 'graphite', color: '#48484a', hover: '#5a5a5e', soft: 'rgba(72,72,74,0.12)', accent2: '#8e8e93' },
];

export interface LayoutPrefs {
  preset: LayoutPresetId;
  showTrackPanel: boolean;
  showAiPanel: boolean;
  showTransport: boolean;
  aiPanelSide: 'right' | 'left';
  trackPanelWidth: number;
  aiPanelWidth: number;
  density: Density;
}

export const DEFAULT_LAYOUT: LayoutPrefs = {
  preset: 'classic',
  showTrackPanel: true,
  showAiPanel: true,
  showTransport: true,
  aiPanelSide: 'right',
  trackPanelWidth: 260,
  aiPanelWidth: 352,
  density: 'comfortable',
};

export const LAYOUT_PRESETS: Record<
  Exclude<LayoutPresetId, 'custom'>,
  LayoutPrefs & { activeTab?: 'arrangement' | 'pianoRoll' | 'mixer' | 'automation' }
> = {
  classic: { ...DEFAULT_LAYOUT, preset: 'classic' },
  focus: {
    ...DEFAULT_LAYOUT,
    preset: 'focus',
    showTrackPanel: false,
    showAiPanel: false,
    activeTab: 'arrangement',
  },
  mixer: {
    ...DEFAULT_LAYOUT,
    preset: 'mixer',
    showTrackPanel: true,
    showAiPanel: false,
    trackPanelWidth: 240,
    activeTab: 'mixer',
  },
  minimal: {
    ...DEFAULT_LAYOUT,
    preset: 'minimal',
    showTrackPanel: false,
    showAiPanel: false,
    density: 'compact',
    activeTab: 'arrangement',
  },
};

export interface AudioPrefs {
  outputDeviceId: string;
  bufferSize: number;
  latencyHint: LatencyHint;
}

export interface MidiPrefs {
  enabled: boolean;
  inputId: string; // 'all' or device id
  channel: 'all' | number;
}

export interface Preferences {
  producerTexture:'auto'|'sparse'|'balanced'|'driving';
  producerArc:'auto'|'build'|'waves'|'release';
  directCreate:boolean;
  modelDepths:Record<string,Depth>;
  theme: ThemeId;
  material: Material;
  hideModelReminder: boolean;
  accent: AccentId;
  motion: MotionPref;
  layout: LayoutPrefs;
  savedLayout: LayoutPrefs | null;
  region: string;
  autosaveIntervalSec: number;
  defaultBpm: number;
  quantize: number;
  audio: AudioPrefs;
  midi: MidiPrefs;
  shortcutsEnabled: boolean;
}

export const PREFS_KEY = 'pupu.preferences.v1';

export function defaultPreferences(): Preferences {
  return {
    producerTexture:'auto',producerArc:'auto',
    directCreate:true,
    modelDepths:{},
    theme: 'system',
    material: 'glass',
    hideModelReminder: false,
    accent: 'theme',
    motion: 'system',
    layout: { ...DEFAULT_LAYOUT },
    savedLayout: null,
    region: 'auto',
    autosaveIntervalSec: 15,
    defaultBpm: 100,
    quantize: 0.25,
    audio: { outputDeviceId: '', bufferSize: 512, latencyHint: 'interactive' },
    midi: { enabled: false, inputId: 'all', channel: 'all' },
    shortcutsEnabled: true,
  };
}

function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

function isAccentId(value: unknown): value is AccentId {
  return ACCENTS.some((accent) => accent.id === value);
}

function normalizeLayout(input: Partial<LayoutPrefs> | undefined, fallback: LayoutPrefs): LayoutPrefs {
  if (!input) return { ...fallback };
  const clamp = (value: unknown, min: number, max: number, def: number) => {
    const num = Number(value);
    return Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : def;
  };
  return {
    preset:
      input.preset === 'classic' ||
      input.preset === 'focus' ||
      input.preset === 'mixer' ||
      input.preset === 'minimal' ||
      input.preset === 'custom'
        ? input.preset
        : fallback.preset,
    showTrackPanel: typeof input.showTrackPanel === 'boolean' ? input.showTrackPanel : fallback.showTrackPanel,
    showAiPanel: typeof input.showAiPanel === 'boolean' ? input.showAiPanel : fallback.showAiPanel,
    showTransport: typeof input.showTransport === 'boolean' ? input.showTransport : fallback.showTransport,
    aiPanelSide: input.aiPanelSide === 'left' ? 'left' : 'right',
    trackPanelWidth: clamp(input.trackPanelWidth, 200, 340, fallback.trackPanelWidth),
    aiPanelWidth: clamp(input.aiPanelWidth, 280, 460, fallback.aiPanelWidth),
    density: input.density === 'compact' ? 'compact' : 'comfortable',
  };
}

export function sanitizePreferences(input: unknown): Preferences {
  const defaults = defaultPreferences();
  if (!input || typeof input !== 'object') return defaults;
  const parsed = input as Partial<Preferences>;
  return {
    producerTexture:parsed.producerTexture&&['sparse','balanced','driving'].includes(parsed.producerTexture)?parsed.producerTexture:'auto',
    producerArc:parsed.producerArc&&['build','waves','release'].includes(parsed.producerArc)?parsed.producerArc:'auto',
    directCreate:parsed.directCreate!==false,
    modelDepths:Object.fromEntries(Object.entries(parsed.modelDepths??{}).filter(([k,v])=>k.startsWith('[')&&DEPTHS.includes(v))),
    theme: isThemeId(parsed.theme) ? parsed.theme : defaults.theme,
    material: MATERIALS.find((id) => id === parsed.material) ?? defaults.material,
    hideModelReminder: parsed.hideModelReminder === true,
    accent: isAccentId(parsed.accent) ? parsed.accent : defaults.accent,
    motion: parsed.motion === 'full' || parsed.motion === 'reduced' ? parsed.motion : 'system',
    layout: normalizeLayout(parsed.layout, defaults.layout),
    savedLayout: parsed.savedLayout ? normalizeLayout(parsed.savedLayout, defaults.layout) : null,
    region: typeof parsed.region === 'string' ? parsed.region : defaults.region,
    autosaveIntervalSec:
      typeof parsed.autosaveIntervalSec === 'number' && parsed.autosaveIntervalSec >= 0
        ? parsed.autosaveIntervalSec
        : defaults.autosaveIntervalSec,
    defaultBpm:
      typeof parsed.defaultBpm === 'number' && parsed.defaultBpm >= 40 && parsed.defaultBpm <= 240
        ? Math.round(parsed.defaultBpm)
        : defaults.defaultBpm,
    quantize:
      parsed.quantize === 0.25 || parsed.quantize === 0.5 || parsed.quantize === 1
        ? parsed.quantize
        : defaults.quantize,
    audio: {
      outputDeviceId: typeof parsed.audio?.outputDeviceId === 'string' ? parsed.audio.outputDeviceId : '',
      bufferSize:
        typeof parsed.audio?.bufferSize === 'number' ? parsed.audio.bufferSize : defaults.audio.bufferSize,
      latencyHint:
        parsed.audio?.latencyHint === 'balanced' || parsed.audio?.latencyHint === 'playback'
          ? parsed.audio.latencyHint
          : 'interactive',
    },
    midi: {
      enabled: Boolean(parsed.midi?.enabled),
      inputId: typeof parsed.midi?.inputId === 'string' ? parsed.midi.inputId : 'all',
      channel:
        typeof parsed.midi?.channel === 'number' && parsed.midi.channel >= 1 && parsed.midi.channel <= 16
          ? Math.round(parsed.midi.channel)
          : 'all',
    },
    shortcutsEnabled: parsed.shortcutsEnabled !== false,
  };
}

export function loadPreferences(): Preferences {
  try {
    if (typeof localStorage === 'undefined') return defaultPreferences();
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaultPreferences();
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return defaultPreferences();
  }
}

export function savePreferences(prefs: Preferences): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    }
  } catch {
    // ignore storage errors
  }
}

export function getAutosaveIntervalSec(): number {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Preferences>;
        if (typeof parsed.autosaveIntervalSec === 'number' && parsed.autosaveIntervalSec >= 0) {
          return parsed.autosaveIntervalSec;
        }
      }
    }
  } catch {
    // ignore
  }
  return 15;
}

export function resolveTheme(theme: ThemeId): Exclude<ThemeId, 'system'> {
  if (theme === 'system') {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  }
  return theme;
}

export function getAccentMeta(id: AccentId): AccentMeta | undefined {
  return ACCENTS.find((accent) => accent.id === id);
}

export function applyPreferencesToDocument(prefs: Preferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(prefs.theme);
  root.dataset.themePref = prefs.theme;
  root.dataset.material = prefs.material;
  root.dataset.density = prefs.layout.density;
  root.dataset.motion = prefs.motion;
  const accent = getAccentMeta(prefs.accent);
  if (accent && accent.id !== 'theme') {
    root.style.setProperty('--accent', accent.color);
    root.style.setProperty('--accent-hover', accent.hover);
    root.style.setProperty('--accent-soft', accent.soft);
    root.style.setProperty('--accent-2', accent.accent2);
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-hover');
    root.style.removeProperty('--accent-soft');
    root.style.removeProperty('--accent-2');
  }
  root.style.setProperty('--track-w', `${prefs.layout.trackPanelWidth}px`);
  root.style.setProperty('--ai-w', `${prefs.layout.aiPanelWidth}px`);
  root.style.setProperty('--density', prefs.layout.density === 'compact' ? '0.85' : '1');
}
