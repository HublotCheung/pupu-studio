/* Hublot_Cheung */
import {afterEach,expect,it,vi} from 'vitest';
import {createProvider} from './providers';
import {capabilities,reasoning} from './capabilities';
import {createEmptyProject} from '../core/templates';
import {runAgentTurn} from './runner';
import type {ProviderConfig} from './types';
const cfg=(provider:string,model:string):ProviderConfig=>({provider,model,apiKey:'test-fixture',baseUrl:'https://fixture.invalid/v1'});
afterEach(()=>vi.unstubAllGlobals());
it.each(['openai','anthropic','gemini'])('applies a tool result through %s and preserves reasoning continuity',async provider=>{
 const config=cfg(provider,({openai:'o3',anthropic:'claude-sonnet-4-5',gemini:'gemini-2.5-flash'} as Record<string,string>)[provider]);
 const bodies:Record<string,any>[]=[];const replies:Record<string,unknown[]> = {
   openai:[{choices:[{message:{content:null,reasoning_content:'fixture',tool_calls:[{id:'aa',type:'function',function:{name:'update_project',arguments:'{"bpm":115}'}}]}}]},{choices:[{message:{content:'Preview ready'}}]}],
   anthropic:[{content:[{type:'thinking',thinking:'fixture',signature:'signature'},{type:'tool_use',id:'aa',name:'update_project',input:{bpm:115}}]},{content:[{type:'text',text:'Preview ready'}]}],
   gemini:[{candidates:[{content:{parts:[{thoughtSignature:'signature',functionCall:{name:'update_project',args:{bpm:115}}}]}}]},{candidates:[{content:{parts:[{text:'Preview ready'}]}}]}],
 };
 vi.stubGlobal('fetch',vi.fn(async (_url,init)=>{const i=bodies.length;bodies.push(JSON.parse(init.body));return Response.json(replies[provider][i]);}));
 const project=createEmptyProject();
 const out=await runAgentTurn({project,provider:createProvider(config),userText:'Adjust the tempo',history:[],locale:'en',depth:'high',
   attachments:[{kind:'skill',name:'SKILL.md',mime:'text/plain',data:'Target tempo: 115'}]});
 expect(out.draft.bpm).toBe(115);expect(project.bpm).not.toBe(115);expect(out.diff.length).toBeGreaterThan(0);
 expect(JSON.stringify(bodies[0])).toContain('Target tempo: 115');
 if(provider==='openai'){expect(bodies[0].reasoning_effort).toBe('high');expect(bodies[0]).not.toHaveProperty('temperature');expect(bodies[1].messages.at(-2).reasoning_content).toBe('fixture');}
 if(provider==='anthropic'){expect(bodies[0].max_tokens).toBeGreaterThan(bodies[0].thinking.budget_tokens);expect(bodies[1].messages.at(-2).content[0].signature).toBe('signature');}
 if(provider==='gemini'){expect(bodies[0].generationConfig.thinkingConfig.thinkingBudget).toBe(8192);expect(bodies[1].contents.at(-2).parts[0].thoughtSignature).toBe('signature');}
});
it('does not invent controls for an unknown deployment or forward reasoning to other vendors',()=>{
 expect(capabilities(cfg('openai-compatible','o3')).depths).toEqual(['auto']);
 expect(reasoning(cfg('openai','gpt-4o-mini'),'high')).toEqual({});
 expect(reasoning(cfg('gemini','gemini-3-pro-preview'),'medium')).toEqual({});
 expect(reasoning(cfg('anthropic','claude-sonnet-4-6'),'high')).toEqual({thinking:{type:'adaptive'},output_config:{effort:'high'}});
});
it('reports a service error without echoing the error body or key',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>new Response('sensitive account detail',{status:401})));
 await expect(createProvider(cfg('openai','o3')).chat({system:'',messages:[],tools:[],locale:'en'})).rejects.toThrow(/^401 · Access denied/);
});
it('passes actual PDF and audio bytes to Gemini as inline media rather than filenames',async()=>{
 const call=vi.fn(async (_url:unknown,init:RequestInit)=>{const d=JSON.parse(String(init.body));
   expect(d.contents[0].parts.slice(1)).toEqual([{inlineData:{mimeType:'application/pdf',data:'JVBERg=='}},{inlineData:{mimeType:'audio/wav',data:'UklGRg=='}}]);
   return Response.json({candidates:[{content:{parts:[{text:'References received'}]}}]});
 });
 vi.stubGlobal('fetch',call);
 const provider=createProvider(cfg('gemini','gemini-2.5-flash'));
 const out=await provider.chat({system:'',locale:'en',tools:[],messages:[{role:'user',content:'Use these',attachments:[
   {name:'sheet.pdf',mime:'application/pdf',kind:'pdf',data:'JVBERg=='},{name:'voice.wav',mime:'audio/wav',kind:'audio',data:'UklGRg=='}
 ]}]});expect(out.text).toBe('References received');
});
