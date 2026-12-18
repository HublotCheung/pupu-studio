/* Hublot_Cheung */
import { create } from 'zustand';
import { defaultProviderConfig } from '../agent/providerPresets';
import type { ProviderConfig } from '../agent/types';
import { detectLocale, isLocale, type Locale } from '../i18n';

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
export type ModalKind = 'packs' | 'credits' | 'settings' | 'templates' | 'library' | null;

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
}

const transportInitial = loadTransport();
let toastCounter = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set, get) => ({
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
}));

function persistTransport(state: { loop: boolean; metronome: boolean }): void {
  try {
    localStorage.setItem(TRANSPORT_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}
