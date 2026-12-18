/* Hublot_Cheung */
import { afterEach, expect, it, vi } from 'vitest';
import { defaultProviderConfig } from '../agent/providerPresets';
import { useAgentStore } from './useAgentStore';
import { useAppStore } from './useAppStore';

afterEach(() => {
  vi.unstubAllGlobals();
  useAppStore.setState(useAppStore.getInitialState());
  useAgentStore.setState(useAgentStore.getInitialState());
});

it('blocks unconfigured creative requests before transport or history, even with reminders disabled', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  useAppStore.setState({ providerConfig: { ...defaultProviderConfig(), provider: 'openai', model: 'example', baseUrl: 'https://example.org' } });
  for (const hideModelReminder of [false, true]) {
    useAppStore.getState().setModal(null);
    useAppStore.getState().updatePreferences({ hideModelReminder });
    await useAgentStore.getState().send({ prompt: 'Add a bass track' });
    expect(useAppStore.getState().modal).toBe(hideModelReminder ? null : 'modelReminder');
    expect(useAgentStore.getState().messages).toEqual([]);
    expect(useAgentStore.getState().busy).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  }
});
