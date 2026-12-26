/* Hublot_Cheung */
import {expect,it} from 'vitest';
import {createEmptyProject} from '../core/templates';
import {runAgentTurn} from './runner';
import {QuickComposer} from './providers/quick';
import {parseSheet,auditSheet,shapeSection,focusRequest} from './productionSheet';
import {recoverTurn,lastFocus} from './turnCheckpoint';
import type {AgentChatMessage} from '../store/useAgentStore';
import type {ChatProvider} from './types';
import {defaultProviderConfig} from './providerPresets';
import {sameScore} from '../core/sameScore';
import {createStyleTemplate} from '../core/templates';
import {makePerformance} from './performance';
const text='Compose a 12-bar backing track in D minor at 96 BPM. Intro 4 bars piano only; verse 4 bars add bass; chorus 4 bars full band.';
const sheet=parseSheet(text)!,input={project:createEmptyProject(),history:[],locale:'en' as const,userText:text,provider:new QuickComposer()};
it('starts a fresh workspace with an actual language model; a local arranger remains available',()=>{expect(defaultProviderConfig()).toMatchObject({provider:'browser',model:'Qwen2.5-0.5B'});});
it('executes an explicit arrangement sheet in Chinese and English rather than trusting a completion message',async()=>{
  const cn='写一段 12 小节、96 BPM 的 D 小调伴奏。前奏 4 小节只有钢琴；主歌 4 小节加入贝斯；副歌 4 小节全乐队。';
  expect(parseSheet(cn)).toEqual(sheet);expect(sheet.map(r=>r.parts)).toEqual([['keys'],['keys','bass'],['keys','bass','drums','lead']]);
  for(const userText of [text,cn]){const r=await runAgentTurn({...input,userText});expect(r.complete).toBe(true);expect(r.draft).toMatchObject({bpm:96,key:'D',scale:'minor',lengthBeats:48});expect(auditSheet(r.draft,sheet)).toEqual([]);}
});
it('requires and verifies a missing tempo repair even when playable tracks already exist',async()=>{
  let round=0,observed=false;const model:ChatProvider={id:'model',name:'actual tool-protocol fixture',async chat(req){
    round++;if(round===1)return {toolCalls:[{id:'a',name:'generate_arrangement',arguments:{style:'lofi',bars:8,key:'D',scale:'minor'}}]};
    if(round===2)return {text:'All done',toolCalls:[]};if(round===3){observed=req.messages.some(m=>m.content.includes('BPM=96'));return {toolCalls:[{id:'b',name:'update_project',arguments:{bpm:96}}]};}return {toolCalls:[],text:'Finished'};}};
  const result=await runAgentTurn({...input,userText:'Compose an 8-bar backing track in D minor at 96 BPM',provider:model});expect(observed).toBe(true);expect(result.complete).toBe(true);expect(result.draft.bpm).toBe(96);expect(result.draft.lengthBeats).toBe(32);
});
it('preserves every other track and carries a committed section target through a follow-up',async()=>{
  const {draft:p}=await runAgentTurn(input);const first=await runAgentTurn({...input,project:p,userText:'把副歌的鼓再轻一点'});
  expect(first.complete&&first.changed).toBe(true);const f=first.focus!;expect(f.trackName).toBe('Drums');expect(f.sectionName).toBe('chorus');
  const committed:AgentChatMessage={id:'m',role:'assistant',content:'done',status:'applied',draft:first.draft,focus:f};
  expect(lastFocus([{...committed,status:'pending'}],first.draft)).toBeUndefined();expect(lastFocus([committed],{...first.draft,id:'other'})).toBeUndefined();
  const next=await runAgentTurn({...input,project:first.draft,userText:'再轻一点',previousFocus:lastFocus([committed],first.draft)});
  expect(next.focus).toEqual(f);expect(next.complete&&next.changed).toBe(true);expect(next.draft.tracks.filter(t=>t.id!==f.trackId)).toEqual(p.tracks.filter(t=>t.id!==f.trackId));
  const wrong=await runAgentTurn({...input,project:p,userText:'Make the chorus drums softer',provider:{id:'fixture',name:'fixture',chat:async()=>({toolCalls:[{id:'out',name:'update_track',arguments:{trackId:f.trackId,volume:0}}]})}});expect(wrong.changed||wrong.complete).toBe(false);
});
it('restores a stopped batch only as a draft for its own user turn and never twice',async()=>{
  let saved=false;const {draft}=await runAgentTurn({...input,onCheckpoint:async()=>{saved=true;}});expect(saved).toBe(true);
  const s={turn:'user',thread:'thread1',model:'fixture',base:input.project,draft,steps:[],toolLog:['notes']},user:AgentChatMessage={role:'user',id:'user',content:text};
  const msg=recoverTurn(s,'thread1',draft.id,[user],'Recovered')!;expect(msg.status).toBe('pending');expect(msg.draft).toEqual(draft);
  expect(recoverTurn(s,'thread2',draft.id,[user],'unused')).toBeUndefined();expect(recoverTurn(s,'thread1',draft.id,[user,msg],'unused')).toBeUndefined();
});
it('keeps orthogonal constraints under model control errors and accepts a valid correction',async()=>{
  let n=0;const provider:ChatProvider={id:'case',name:'fixture',chat:async()=>{n++;
    if(n===1)return {toolCalls:[{name:'generate_arrangement',id:'gen',arguments:{style:'house',bars:4,key:'A',scale:'major',bpm:120,form:[{name:'verse',bars:4,parts:['bass']}]}}]};
    if(n===2)return {toolCalls:[{name:'update_project',id:'wrong',arguments:{lengthBeats:12,bpm:90,key:'F'}}]};
    return {text:'Finished',toolCalls:[]};
  }};const out=await runAgentTurn({...input,provider});expect(out.complete).toBe(true);expect(out.draft).toMatchObject({bpm:96,key:'D',scale:'minor',lengthBeats:48});expect(auditSheet(out.draft,sheet)).toEqual([]);
});
it('runs a sequential brief on the previous stage’s draft and totals the actual new bars',async()=>{
  const out=await runAgentTurn({...input,userText:'Create an 8-bar house backing track at 110 BPM, then extend by 4 bars, then mix the tracks.'});
  expect(out.complete).toBe(true);expect(out.draft.lengthBeats).toBe(48);expect(out.draft.bpm).toBe(110);expect(out.toolLog.length).toBeGreaterThanOrEqual(4);expect(input.project.lengthBeats).toBe(16);
});
it('does not damage the rest of a drum lane that also plays in earlier verses',()=>{
  const p=createStyleTemplate('house',16),t=p.tracks.find(t=>t.kind==='drum')!,s=p.sections.find(s=>s.name==='chorus')!,before=t.clips[0];if(before.kind!=='midi')throw Error();
  const r=shapeSection(p,t.id,s.id,'softer'),after=r.tracks.find(v=>v.id===t.id)!.clips[0];if(after.kind!=='midi')throw Error();
  const early=(n:typeof before.notes[number])=>n.startBeat+n.durationBeats<=s.startBeat;expect(before.notes.filter(early).length).toBeGreaterThan(0);expect(after.notes.filter(early)).toEqual(before.notes.filter(early));
  expect(focusRequest(p,'Make the chorus drums softer').focus?.trackId).toBe(t.id);expect(focusRequest(p,'Even softer again').unresolved).toBe(true);
});
it('creates an actual local performance asset and compares older checkpoint field order by value',()=>{
  const p=createStyleTemplate('lofi',4);const handoff=makePerformance(p,'Make this score a sung performance');
  expect(String.fromCharCode(...handoff.midi.slice(0,4))).toBe('MThd');expect(handoff.notes).toBeGreaterThan(0);expect(handoff.style).toContain('BPM');
  const reordered=Object.fromEntries(Object.entries(p).reverse());expect(sameScore(p,reordered)).toBe(true);expect(sameScore(p,{...reordered,bpm:p.bpm+1})).toBe(false);
});
