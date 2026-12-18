/* Hublot_Cheung */
import {describe,it,expect,vi,afterEach} from 'vitest';
import {runAgentTurn} from './runner';
import {createEmptyProject} from '../core/templates';
import {QuickComposer} from './providers/quick';
import {executeTool} from './tools';
import {checkSize,MAX_FILE_BYTES} from './fileVault';
import {wavInfo} from './fileExtract';
import {readReference} from './attachments';
import type {ChatProvider} from './types';
import {canUploadOriginal,uploadOriginal,validRemote} from './geminiFiles';
import {toGeminiContents} from './providers/gemini';
afterEach(()=>vi.unstubAllGlobals());
const project=createEmptyProject(),core={project,locale:'en' as const,history:[]};
const model=(chat:ChatProvider['chat']):ChatProvider=>({id:'model',name:'fixture',chat});

describe('verified creative actions',()=>{
 it('recovers from an all-prose promise, including after a tempo-only edit, and does not report prose as notes',async()=>{
   let turns=0;const res=await runAgentTurn({...core,userText:'Create an 8-bar house backing track in D major, 123 BPM',provider:model(async()=>{
     if(turns++===0)return {toolCalls:[{name:'update_project',id:'t',arguments:{bpm:123}}]};
     return {text:'I will write all four parts.',toolCalls:[]};
   })});
   expect(res.steps.map(s=>s.kind)).toEqual(expect.arrayContaining(['brief','retry','fallback','verify']));
   expect(res.draft).toMatchObject({bpm:123,scale:'major',key:'D',lengthBeats:32});expect(res.draft.tracks).toHaveLength(4);
   expect(res.draft.tracks.every(t=>t.clips.some(c=>c.kind==='midi'&&c.notes.length))).toBe(true);
   expect(project.tracks).toHaveLength(2);
 });
 it('writes a model-composed phrase at the requested beat and leaves other tracks alone',()=>{
   const q={trackId:project.tracks[1].id,startBeat:16,lengthBeats:2,notes:[{pitch:62,beat:0,length:.25,velocity:.65},{pitch:69,beat:.75,length:1.25,velocity:.9}]};
   const {project:p,result}=executeTool('write_phrase',q,project);expect(result.ok).toBe(true);expect(p.tracks[0]).toEqual(project.tracks[0]);expect(p.lengthBeats).toBe(18);
   expect(p.tracks[1].clips.at(-1)).toMatchObject({startBeat:16,notes:[{pitch:62,startBeat:0,velocity:.65},{pitch:69,startBeat:.75,durationBeats:1.25}]});
   expect(executeTool('write_phrase',{...q,lengthBeats:.75},project).project).toBe(project);
 });
 it('enforces advice-only even if a provider attempts to mutate the project',async()=>{
   let n=0;const out=await runAgentTurn({...core,userText:'Give advice only, do not edit my music.',provider:model(async(req)=>{
     expect(req.tools.some(t=>t.name==='update_project')).toBe(false);return n++===0?{toolCalls:[{name:'update_project',id:'x',arguments:{bpm:199}}]}:{text:'Try a wider stereo field.',toolCalls:[]};
   })});expect(out.changed).toBe(false);expect(out.complete).toBe(false);
 });
 it('keeps the public musical brief and execution results, not internal reasoning blocks',async()=>{
   let n=0;const out=await runAgentTurn({...core,userText:'Change the tempo to 120 BPM',provider:model(async()=>n++===0?{replay:{reasoning:'private fixture'},toolCalls:[
     {id:'a',name:'share_creative_brief',arguments:{choice:'Raise tempo to 120',effect:'A brighter pulse'}},{id:'b',name:'update_project',arguments:{bpm:120}}]}:{text:'<think>private fixture</think>Tempo is now 120.',toolCalls:[]})});
   expect(out.steps.find(s=>s.kind==='brief')?.detail).toContain('brighter pulse');expect(JSON.stringify(out)).not.toContain('private fixture');
 });
 it('does not substitute a stock arrangement for an unsupported precise edit',async()=>{
   const out=await runAgentTurn({...core,userText:'Transpose the exact clip; change only its fourth note.',provider:model(async()=>({text:'Done.',toolCalls:[]}))});expect(out.changed).toBe(false);expect(out.finalText).not.toContain('Done');
 });
 it('handles compound requests for parts without replacing existing instruments',async()=>{
   const out=await runAgentTurn({...core,userText:'Add drums, bass, chords and melody, then mix.',provider:new QuickComposer()});
   expect(out.steps.filter(s=>s.kind==='tool').map(s=>s.detail?.split(' · ')[0])).toEqual(['generate_drum_pattern','generate_bassline','generate_chord_progression','generate_melody','suggest_mix']);
   expect(out.draft.tracks[0].id).toBe(project.tracks[0].id);
 });
});
describe('large references',()=>{
 it('accepts exactly four GiB and rejects one extra byte before reading',()=>{
   expect(()=>checkSize(MAX_FILE_BYTES)).not.toThrow();expect(()=>checkSize(MAX_FILE_BYTES+1)).toThrow('chat.size');expect(()=>checkSize(0)).toThrow();
 });
 it('uploads original bytes in chunks only to the official service and sends a file URI instead of base64',async()=>{
   const s=8*1024**2,a={name:'session.wav',kind:'reference' as const,mime:'text/plain',data:'WAV info',sourceId:'fixture',size:s+3},cfg={provider:'gemini',baseUrl:'https://generativelanguage.googleapis.com/v1beta',model:'gemini-2.5-flash',apiKey:'fixture'};
   const session='https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=test',uri='https://generativelanguage.googleapis.com/v1beta/files/fixture';
   const chunks:number[]=[];const fetcher=vi.fn(async(url:string,init:RequestInit)=>{
     const h=new Headers(init.headers);if(url!==session)return new Response('{}',{headers:{'x-goog-upload-url':session}});
     expect(h.has('x-goog-api-key')).toBe(false);expect(Number(h.get('x-goog-upload-offset'))).toBe(chunks.reduce((acc,n)=>acc+n,0));chunks.push((init.body as Blob).size);
     return h.get('x-goog-upload-command')==='upload'?new Response(''):Response.json({file:{state:'ACTIVE',uri}});
   });vi.stubGlobal('fetch',fetcher);
   const out=await uploadOriginal(a,cfg,new AbortController().signal,()=>{},async(_id,start,end)=>new Blob([new Uint8Array(end!-start!)]));
   expect(chunks).toEqual([s,3]);expect(validRemote(out)).toBe(true);expect(toGeminiContents([{role:'user',content:'Use it',attachments:[out]}])[0].parts[1]).toEqual({fileData:{mimeType:'audio/wav',fileUri:uri}});
   expect(canUploadOriginal({...a,size:MAX_FILE_BYTES},cfg)).toBe(false);expect(canUploadOriginal(a,{...cfg,proxyUrl:'/proxy'})).toBe(false);
 });
 it('derives WAV measurements from bounded ranges rather than decoding the full recording',async()=>{
   const bytes=new Uint8Array(48),v=new DataView(bytes.buffer);const tag=(s:string,i:number)=>bytes.set(new TextEncoder().encode(s),i);
   tag('RIFF',0);tag('WAVE',8);tag('fmt ',12);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag('data',36);v.setUint32(40,4,true);v.setInt16(44,16384,true);v.setInt16(46,-16384,true);
   const blob=new Blob([bytes]);expect(await wavInfo(blob)).toContain('RMS 0.5000, peak 0.5000');expect((await readReference({sourceId:'not-attached'},[])).ok).toBe(false);
 });
});
