/* Hublot_Cheung */
import {afterEach,expect,it,vi} from 'vitest';
import {runAgentTurn} from './runner';
import type {ChatProvider,ToolCall} from './types';
import {capabilities,loadRouterLevels,parseRouterLevels,reasoning} from './capabilities';
import {createEmptyProject} from '../core/templates';
import {createProvider} from './providers';
const common={project:createEmptyProject(),userText:'Arrange and revise the tempo map',history:[],locale:'en' as const};
const tempo=(n:number):ToolCall=>({name:'update_project',id:`t-${n}`,arguments:{bpm:n}});
const agent=(chat:ChatProvider['chat']):ChatProvider=>({id:'fixture',name:'fixture',chat});
afterEach(()=>vi.unstubAllGlobals());
it('returns every result from large parallel batches and continues after round six',async()=>{
 let rounds=0,total=0,lastCalls:ToolCall[]=[];
 const r=await runAgentTurn({...common,depth:'high',provider:agent(async req=>{
   expect(req.depth).toBe('high');
   if(lastCalls.length)expect(req.messages.slice(-lastCalls.length).map(m=>m.toolCallId)).toEqual(lastCalls.map(c=>c.id));
   if(++rounds===10)return {text:'Finished the entire arrangement',toolCalls:[]};
   lastCalls=Array.from({length:rounds===1?24:2},()=>tempo(101+total++));return {toolCalls:lastCalls};
 })});
 expect(r.toolLog).toHaveLength(40);expect(r.draft.bpm).toBe(140);expect(r.finalText).toBe('Finished the entire arrangement');
});
it('compacts only complete exchanges and continues from the current draft',async()=>{
 let turns=0;await runAgentTurn({...common,provider:agent(async req=>{
   if(turns++===0)return {text:'a'.repeat(100000),toolCalls:[tempo(121)]};
   expect(req.messages[0].content).toBe(common.userText);expect(req.system).toContain('"bpm":121');expect(req.messages.some(m=>m.role==='tool')).toBe(false);
   expect(req.messages.some(m=>m.content.includes('bpm=121'))).toBe(true);return {text:'done',toolCalls:[]};
 })});
});
it('pauses repeated no-op calls and retains the draft without updating the actual project',async()=>{
 const r=await runAgentTurn({...common,provider:agent(async()=>({toolCalls:[tempo(125)]}))});
 expect(r.finalText).toMatch(/no new result/);expect(r.draft.bpm).toBe(125);expect(common.project.bpm).not.toBe(125);
});
it.each(['stop','quota'])('retains completed edits after %s, without resending',async(kind)=>{
 const c=new AbortController();let calls=0;
 const r=await runAgentTurn({...common,signal:c.signal,provider:agent(async()=>{
   if(calls++===0)return {toolCalls:[tempo(121)]};if(kind==='stop')c.abort();throw Error('429 · quota');
 })});expect(calls).toBe(2);expect(r.toolLog).toHaveLength(1);expect(r.draft.bpm).toBe(121);expect(r.finalText).toContain(kind==='stop'?'Stopped':'429');
});
it('uses each named model’s real values and omits unsupported settings',()=>{
 const e={provider:'ecnu',model:'ecnu-max'};expect(reasoning(e,'max')).toEqual({thinking:{type:'enabled'},reasoning_effort:'max'});
 expect(reasoning(e,'none')).toEqual({thinking:{type:'disabled'}});expect(reasoning(e,'xhigh')).toEqual({});
 expect(capabilities({...e,model:'ecnu-plus'}).depths).toContain('xhigh');expect(reasoning({...e,model:'ecnu-plus'},'max')).toEqual({});
 expect(reasoning({provider:'openai',model:'gpt-5.4-2026-03-05'},'xhigh')).toEqual({reasoning_effort:'xhigh'});
 expect(reasoning({provider:'gemini',model:'models/gemini-3.1-pro-preview'},'medium')).toEqual({thinkingConfig:{thinkingLevel:'MEDIUM'}});
 expect(reasoning({provider:'gemini',model:'gemini-2.5-pro'},'none')).toEqual({});expect(reasoning({provider:'gemini',model:'gemini-2.5-flash'},'none')).toEqual({thinkingConfig:{thinkingBudget:0}});
 expect(capabilities({provider:'openai-compatible',baseUrl:'https://chat.ecnu.edu.cn/open/api/v1/',model:e.model})).toEqual(capabilities(e));
 expect(reasoning({provider:'deepseek',model:'deepseek-flash'},'max')).toEqual({thinking:{type:'enabled'},reasoning_effort:'max'});
 expect(reasoning({provider:'xai',model:'grok-3-mini'},'medium')).toEqual({});
 expect(reasoning({provider:'qwen',model:'qwen-plus'},'medium')).toEqual({enable_thinking:true,thinking_budget:4096});
 expect(reasoning({provider:'zhipu',model:'glm-4.7'},'on')).toEqual({thinking:{type:'enabled'}});
 expect(reasoning({provider:'kimi',model:'kimi-k3.1-pro'},'max')).toEqual({reasoning_effort:'max'});
});
it('uses only declared OpenRouter efforts and preserves reasoning_details across tools',async()=>{
 const data=[{id:'fixture/effort',reasoning:{mandatory:true,supported_efforts:['none','low','xhigh','bogus']}},{id:'fixture/default',reasoning:{mandatory:false}}];
 expect(parseRouterLevels(data).get('fixture/effort')).toEqual(['low','xhigh']);expect(parseRouterLevels(data).has('fixture/default')).toBe(false);
 const bodies:Record<string,any>[]=[];const detail=[{type:'reasoning.encrypted',data:'fixture'}];
 vi.stubGlobal('fetch',vi.fn(async(url,init)=>{
   if(url.endsWith('/models'))return Response.json({data});
   bodies.push(JSON.parse(init.body));return Response.json({choices:[{message:bodies.length===1?{reasoning_details:detail,tool_calls:[{id:'a',function:{name:'update_project',arguments:'{"bpm":119}'}}]}:{content:'Done'}}]});
 }));
 await loadRouterLevels();
 const provider=createProvider({provider:'openrouter',model:'fixture/effort',baseUrl:'https://fixture.invalid',apiKey:'fixture'});
 const r=await runAgentTurn({...common,depth:'xhigh',provider});expect(r.draft.bpm).toBe(119);
 expect(bodies.map(b=>b.reasoning)).toEqual([{effort:'xhigh'},{effort:'xhigh'}]);expect(bodies[1].messages.at(-2).reasoning_details).toEqual(detail);
});
