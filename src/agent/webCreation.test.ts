/* Hublot_Cheung */
import {afterEach,expect,it,vi} from 'vitest';
import {runAgentTurn} from './runner';
import {createProvider} from './providers';
import {defaultProviderConfig,providerSetupIssue} from './providerPresets';
import {createEmptyProject} from '../core/templates';
import {STUDIO_RELAY} from './webRelay';
afterEach(()=>vi.unstubAllGlobals());
it('creates editable notes without network or credentials and adjusts tempo without rebuilding tracks',async()=>{
 const net=vi.fn();vi.stubGlobal('fetch',net);const config={...defaultProviderConfig(),provider:'quick',model:'Quick composer'},provider=createProvider(config);expect(providerSetupIssue(config)).toBeNull();
 const project=createEmptyProject(),input={project,provider,locale:'zh-CN' as const,history:[]};
 const first=await runAgentTurn({...input,userText:'写一段 8 小节海滩伴奏，118 BPM'});expect(first.draft.bpm).toBe(118);expect(first.draft.lengthBeats).toBe(32);expect(first.draft.tracks).toHaveLength(4);
 expect(first.draft.tracks.every(t=>t.clips.some(c=>c.kind==='midi'&&c.notes.length>0))).toBe(true);expect(first.finalText).toContain('118');
 const next=await runAgentTurn({...input,project:first.draft,userText:'再慢一点'});expect(next.draft.bpm).toBe(110);expect(next.draft.tracks).toEqual(first.draft.tracks);expect(net).not.toHaveBeenCalled();
});
it('forwards to the official ECNU endpoint only after consent and never relays a custom endpoint',async()=>{
 const fetcher=vi.fn(async()=>Response.json({choices:[{message:{content:'ok'}}]}));vi.stubGlobal('fetch',fetcher);
 const config={provider:'ecnu',baseUrl:'https://chat.ecnu.edu.cn/open/api/v1',model:'ecnu-max',apiKey:'fixture',routingVersion:2 as const,hostedRelay:true};
 const req={system:'',messages:[],tools:[],locale:'zh-CN' as const};
 await createProvider(config).chat(req);
 expect(fetcher.mock.calls[0]).toEqual([STUDIO_RELAY,expect.objectContaining({headers:expect.objectContaining({'x-pupu-target':config.baseUrl+'/chat/completions'})})]);
 await createProvider({...config,baseUrl:'https://custom.example/v1'}).chat(req);
 expect(fetcher.mock.calls[1]).toEqual(['https://custom.example/v1/chat/completions',expect.anything()]);
});
it('does not invent a composition for an unsupported quick command',async()=>{
 const r=await runAgentTurn({project:createEmptyProject(),provider:createProvider({...defaultProviderConfig(),provider:'quick',model:'Quick composer'}),locale:'en',userText:'How tall is a tree?',history:[]});
 expect(r.diff).toEqual([]);expect(r.finalText).toContain('Ask for');
});
it.each([[undefined,false],[2,true]] as const)('only routes to localhost after an explicit new opt-in (%s)',async(version,bridge)=>{
 const fetcher=vi.fn(async()=>Response.json({choices:[{message:{content:'ok'}}]}));vi.stubGlobal('fetch',fetcher);
 await createProvider({provider:'openai',apiKey:'fixture',model:'test',baseUrl:'https://example.test/v1',localBridge:true,routingVersion:version}).chat({messages:[],system:'',tools:[],locale:'en'});
 expect(fetcher.mock.calls[0]).toEqual([bridge?'http://127.0.0.1:8788/api/studio-link':'https://example.test/v1/chat/completions',expect.anything()]);
});
