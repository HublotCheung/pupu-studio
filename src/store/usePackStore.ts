/* Hublot_Cheung */
import { create } from 'zustand';
import { loadUserAssetMetas } from '../audio/userAssets';
import {
  installPack,
  loadRegistryFromNetwork,
  refreshInstalledFlags,
  uninstallPack,
} from '../packs/registry';

export interface PackState {
  loaded: boolean;
  loading: boolean;
  error: string | null;
  version: number;
  installing: Record<string, number>;
  load: () => Promise<void>;
  install: (packId: string) => Promise<void>;
  uninstall: (packId: string) => Promise<void>;
  refresh: () => void;
}

export const usePackStore = create<PackState>((set, get) => ({
  loaded: false,
  loading: false,
  error: null,
  version: 0,
  installing: {},

  async load() {
    if (get().loading) return;
    set({ loading: true, error: null });
    try {
      await loadUserAssetMetas();
      await loadRegistryFromNetwork();
      set({ loading: false, loaded: true, version: get().version + 1 });
    } catch (err) {
      console.warn('Failed to load asset registry', err);
      set({
        loading: false,
        loaded: true,
        error: err instanceof Error ? err.message : String(err),
        version: get().version + 1,
      });
    }
  },

  async install(packId) {
    set({ installing: { ...get().installing, [packId]: 0 } });
    try {
      await installPack(packId, (done, total) => {
        set({
          installing: {
            ...get().installing,
            [packId]: total > 0 ? done / total : 1,
          },
        });
      });
      refreshInstalledFlags();
      const installing = { ...get().installing };
      delete installing[packId];
      set({ installing, version: get().version + 1 });
    } catch (err) {
      const installing = { ...get().installing };
      delete installing[packId];
      set({ installing, error: err instanceof Error ? err.message : String(err) });
      throw err;
    }
  },

  async uninstall(packId) {
    await uninstallPack(packId);
    refreshInstalledFlags();
    set({ version: get().version + 1 });
  },

  refresh() {
    set({ version: get().version + 1 });
  },
}));
