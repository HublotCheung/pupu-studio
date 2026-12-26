/* Hublot_Cheung */
import { afterEach, expect, it, vi } from 'vitest';
import { defaultProviderConfig } from '../agent/providerPresets';
import { useAgentStore } from './useAgentStore';
import { useAppStore } from './useAppStore';
import {performanceBundle} from '../audio/performanceDelivery';
import {strFromU8,unzipSync} from 'fflate';
import {Midi} from '@tonejs/midi';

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

it('delivers the actual score locally with an unconfigured model and does not queue a vocal job',async()=>{
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  useAppStore.setState({providerConfig:{...defaultProviderConfig(),provider:'openai',apiKey:'',model:'unconfigured'}});
  await useAgentStore.getState().send({prompt:'Prepare a vocal performance of this song'});
  const m=useAgentStore.getState().messages.at(-1);expect(m?.performance).toBeDefined();expect(fetch).not.toHaveBeenCalled();expect(m?.draft).toBeUndefined();
  const item=m!.performance!,files=unzipSync(performanceBundle(item)),score=new Midi(files['score.mid']),brief=JSON.parse(strFromU8(files['brief.json']));
  expect(Object.keys(files).sort()).toEqual(['brief.json','lyrics.txt','score.mid']);
  expect(score.tracks.reduce((s,t)=>s+t.notes.length,0)).toBe(item.notes);expect(brief.tempoBpm).toBeCloseTo(score.header.tempos[0].bpm,2);
  expect(strFromU8(files['lyrics.txt'])).toBe(item.lyrics);
});
