/* Hublot_Cheung */
import { create } from 'zustand';
import { defaultProviderConfig } from '../agent/providerPresets';
import type { ProviderConfig } from '../agent/types';
import { detectLocale, isLocale, type Locale } from '../i18n';
import {
  applyPreferencesToDocument,
  defaultPreferences,
  LAYOUT_PRESETS,
  loadPreferences,
  savePreferences,
  type LayoutPrefs,
  type LayoutPresetId,
  type Preferences,
} from '../core/preferences';

const LOCALE_KEY = 'pupu.locale.v1';
const PROVIDER_KEY = 'pupu.provider.v1';
const TRANSPORT_KEY = 'pupu.transport.v1';

function loadLocale(): Locale {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(LOCALE_KEY);
      if (isLocale(stored)) return stored;
    }
  } catch {
    // ignore
  }
  return detectLocale();
}

function loadProvider(): ProviderConfig {
  const fallback = defaultProviderConfig();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(PROVIDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ProviderConfig>;
        const provider = typeof parsed.provider === 'string' ? parsed.provider : 'mock';
        return {
          provider,
          baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
          apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
          model: typeof parsed.model === 'string' ? parsed.model : '',
          proxyUrl: typeof parsed.proxyUrl === 'string' ? parsed.proxyUrl : '',
          localBridge: parsed.routingVersion===2&&parsed.localBridge===true,
          routingVersion:2,
          hostedRelay:parsed.routingVersion===2&&parsed.hostedRelay===true,
          ...(provider==='mock'?fallback:{}),
        };
      }
    }
  } catch {
    // ignore
  }
  return fallback;
}

function loadTransport(): { loop: boolean; metronome: boolean } {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(TRANSPORT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { loop?: boolean; metronome?: boolean };
        return { loop: Boolean(parsed.loop), metronome: Boolean(parsed.metronome) };
      }
    }
  } catch {
    // ignore
  }
  return { loop: true, metronome: false };
}

export type ActiveTab = 'arrangement' | 'pianoRoll' | 'mixer' | 'automation';
export type ModalKind = 'projects' | 'packs' | 'credits' | 'settings' | 'modelSettings' | 'modelReminder' | 'templates' | 'library' | null;

export interface ToastState {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error';
}

export interface AppState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  modal: ModalKind;
  setModal: (modal: ModalKind) => void;
  toast: ToastState | null;
  showToast: (message: string, kind?: ToastState['kind']) => void;
  clearToast: (id: number) => void;
  loop: boolean;
  setLoop: (value: boolean) => void;
  metronome: boolean;
  setMetronome: (value: boolean) => void;
  isPlaying: boolean;
  setPlaying: (value: boolean) => void;
  positionBeats: number;
  setPositionBeats: (value: number) => void;
  masterLevel: number;
  setMasterLevel: (value: number) => void;
  providerConfig: ProviderConfig;
  setProviderConfig: (config: ProviderConfig) => void;
  preferences: Preferences;
  setPreferences: (prefs: Preferences) => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  updateLayout: (patch: Partial<LayoutPrefs>) => void;
  applyLayoutPreset: (presetId: Exclude<LayoutPresetId, 'custom'>) => void;
  saveLayout: () => void;
  restoreSavedLayout: () => void;
  resetLayout: () => void;
  toggleAiPanel: () => void;
  resetPreferences: () => void;
}

const transportInitial = loadTransport();
const preferencesInitial = loadPreferences();
if (typeof document !== 'undefined') {
  applyPreferencesToDocument(preferencesInitial);
  document.documentElement.lang = loadLocale();
}
let toastCounter = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set, get) => {
  const persistPrefs = (prefs: Preferences) => {
    savePreferences(prefs);
    applyPreferencesToDocument(prefs);
    set({ preferences: prefs });
  };

  return {
    locale: loadLocale(),
    setLocale(locale) {
      set({ locale });
      try {
        localStorage.setItem(LOCALE_KEY, locale);
      } catch {
        // ignore
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = locale;
      }
    },
    activeTab: 'arrangement',
    setActiveTab(tab) {
      set({ activeTab: tab });
    },
    modal: null,
    setModal(modal) {
      set({ modal });
    },
    toast: null,
    showToast(message, kind = 'info') {
      if (toastTimer) clearTimeout(toastTimer);
      const toast: ToastState = { id: ++toastCounter, message, kind };
      set({ toast });
      toastTimer = setTimeout(() => {
        if (get().toast?.id === toast.id) set({ toast: null });
      }, 3200);
    },
    clearToast(id) {
      if (get().toast?.id === id) set({ toast: null });
    },
    loop: transportInitial.loop,
    setLoop(value) {
      set({ loop: value });
      persistTransport({ loop: value, metronome: get().metronome });
    },
    metronome: transportInitial.metronome,
    setMetronome(value) {
      set({ metronome: value });
      persistTransport({ loop: get().loop, metronome: value });
    },
    isPlaying: false,
    setPlaying(value) {
      set({ isPlaying: value });
    },
    positionBeats: 0,
    setPositionBeats(value) {
      set({ positionBeats: value });
    },
    masterLevel: -60,
    setMasterLevel(value) {
      set({ masterLevel: value });
    },
    providerConfig: loadProvider(),
    setProviderConfig(config) {
      set({ providerConfig: config });
      try {
        localStorage.setItem(PROVIDER_KEY, JSON.stringify(config));
      } catch {
        // ignore
      }
    },
    preferences: preferencesInitial,
    setPreferences(prefs) {
      persistPrefs(prefs);
    },
    updatePreferences(patch) {
      persistPrefs({ ...get().preferences, ...patch });
    },
    updateLayout(patch) {
      const current = get().preferences;
      const nextLayout: LayoutPrefs = {
        ...current.layout,
        ...patch,
        preset: patch.preset ?? 'custom',
      };
      persistPrefs({ ...current, layout: nextLayout });
    },
    applyLayoutPreset(presetId) {
      const preset = LAYOUT_PRESETS[presetId];
      if (!preset) return;
      const { activeTab: presetTab, ...layout } = preset;
      persistPrefs({
        ...get().preferences,
        layout: { ...layout, preset: presetId },
      });
      if (presetTab) set({ activeTab: presetTab });
    },
    saveLayout() {
      const current = get().preferences;
      persistPrefs({
        ...current,
        savedLayout: { ...current.layout },
      });
    },
    restoreSavedLayout() {
      const current = get().preferences;
      if (!current.savedLayout) return;
      persistPrefs({
        ...current,
        layout: { ...current.savedLayout },
      });
    },
    resetLayout() {
      const current = get().preferences;
      persistPrefs({
        ...current,
        layout: { ...defaultPreferences().layout },
      });
      set({ activeTab: 'arrangement' });
    },
    toggleAiPanel() {
      const current = get().preferences;
      get().updateLayout({ showAiPanel: !current.layout.showAiPanel, preset: 'custom' });
    },
    resetPreferences() {
      persistPrefs(defaultPreferences());
    },
  };
});

function persistTransport(state: { loop: boolean; metronome: boolean }): void {
  try {
    localStorage.setItem(TRANSPORT_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}
