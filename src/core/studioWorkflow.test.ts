/* Hublot_Cheung */
import {it,expect} from 'vitest';
import {composeTake,melodyKey} from '../agent/deskComposer';
import {executeTool} from '../agent/tools';
import {editRegion,extendProject,regionProject} from './studioEdits';
import {captureSound,dressTake} from './soundProfile';
import {createMidiClip} from './project';
import {createEmptyProject} from './templates';
import {transcribeMelody} from '../audio/melodySketch';
import {pictureWindow} from './visualTrack';
import {ProjectSchema,type MidiClip} from './schema';
import {runAgentTurn} from '../agent/runner';
import {QuickComposer} from '../agent/providers/quick';
import {requestIntent} from '../agent/intent';
import type {ToolCall} from '../agent/types';
const source=()=>{const p=createEmptyProject('Source',120),t=p.tracks[1];const clip=createMidiClip(4,12,[{id:'hold',pitch:60,startBeat:0,durationBeats:8,velocity:.72},{id:'outside',pitch:67,startBeat:9,durationBeats:1,velocity:.81}]);t.clips=[clip];return {p,t,clip,r:{trackId:t.id,clipId:clip.id,from:2,to:6}};};
it('edits exactly the selected interval, retains both ends of a sustained note, and does not touch other tracks',()=>{
 const {p,t,r}=source(),out=editRegion(p,r,'transpose',10,2),clip=out.tracks[1].clips[0] as MidiClip;
 expect(clip.notes.map(n=>[n.pitch,n.startBeat,n.durationBeats])).toEqual([[60,0,2],[62,2,4],[60,6,2],[67,9,1]]);
 expect(p.tracks[1]).toBe(t);expect(out.tracks[0]).toBe(p.tracks[0]);expect(ProjectSchema.safeParse(out).success).toBe(true);
 expect(executeTool('edit_clip_range',{...r,mode:'transpose',semitones:2},p).result.ok).toBe(true);
});
it('creates a four-beat solo audition and rejects reversed or out-of-range time windows',()=>{
 const {p,r}=source(),out=regionProject(p,r);expect(out.lengthBeats).toBe(4);expect(out.tracks).toHaveLength(1);expect((out.tracks[0].clips[0] as MidiClip).notes[0]).toMatchObject({startBeat:0,durationBeats:4});
 expect(()=>regionProject(p,{...r,to:20})).toThrow();expect(()=>editRegion(p,{...r,from:6,to:3},'variation',7)).toThrow();
});
it('extends with new notes and IDs without changing any earlier bar; honors the project meter',()=>{
 const {p}=source();p.timeSignature=[3,4];const next=extendProject(p,4,9);
 expect(next.lengthBeats).toBe(p.lengthBeats+12);expect(next.sections.at(-1)).toMatchObject({startBeat:p.lengthBeats,lengthBeats:12});
 for(const [i,t] of p.tracks.entries())expect(next.tracks[i].clips.slice(0,t.clips.length)).toEqual(t.clips);
 const added=next.tracks[1].clips.at(-1)!;expect(added.startBeat).toBeGreaterThanOrEqual(p.lengthBeats);expect(added.id).not.toBe(p.tracks[1].clips[0].id);
});
it('makes distinct playable takes from one brief, without mutating the reference melody',async()=>{
 const brief={text:'Orange hour in D major',style:'house' as const,bpm:122,bars:8},ref=createMidiClip(0,8,[{id:'seed',pitch:62,velocity:.7,startBeat:0,durationBeats:2}]);
 const run=(i:number)=>composeTake(brief,i,123+i,'Orange hour','en',undefined,new AbortController().signal,ref);
 const [a,b]=await Promise.all([run(0),run(1)]);expect(a.id).not.toBe(b.id);expect(a).toMatchObject({key:'D',scale:'major',bpm:122,lengthBeats:32});expect(melodyKey(ref).key).toBe('D');
 expect((a.tracks.at(-1)!.clips[0] as MidiClip).notes[0]).toMatchObject({pitch:62,startBeat:0,durationBeats:2});expect(ref.notes[0].id).toBe('seed');
 const groove=(p:typeof a)=>(p.tracks[0].clips[0] as MidiClip).notes.map(n=>[n.pitch,n.startBeat,n.velocity]);expect(groove(a)).not.toEqual(groove(b));
 const profile=captureSound(a);a.tracks[0].instrument.preset='changed';expect(profile.voices.drums!.instrument.preset).not.toBe('changed');expect(dressTake(b,profile).tracks[0].instrument).toEqual(profile.voices.drums!.instrument);
});
it('transcribes a clean two-note recording and rejects silence',()=>{
 const sr=16000,samples=new Float32Array(sr);for(let i=0;i<sr;i++)samples[i]=.42*Math.sin(i/sr*2*Math.PI*(i<sr/2?261.625565:329.627557));
 expect(transcribeMelody(samples,sr,120).notes.map(n=>n.pitch)).toEqual([60,64]);expect(()=>transcribeMelody(new Float32Array(sr),sr,120)).toThrow();
});
it('clips picture offsets and preserves previously written lyrics when appending cues',()=>{
 const {p}=source();p.visuals=[{id:'v',assetId:'visual:1',kind:'video',name:'sky',startBeat:2,lengthBeats:8,offsetSec:1}];
 expect(pictureWindow(p,4,8)[0]).toMatchObject({startBeat:0,lengthBeats:4,offsetSec:2});
 const r=executeTool('write_section_cues',{lines:[{beat:0,text:'First line'},{beat:8,text:'Answer'}]},p);
 expect(r.project.cues?.map(c=>c.text)).toEqual(['First line','Answer']);expect(executeTool('write_section_cues',{lines:[{beat:50,text:'outside'}]},p).result.ok).toBe(false);
});
it('carries the actual clip selection into a turn and prefers explicit beat coordinates',async()=>{
 const {p,t,r}=source(),selection={...r,name:t.name,kind:'midi',lengthBeats:12};
 const run=(userText:string)=>runAgentTurn({project:p,selection,userText,history:[],locale:'zh-CN',provider:new QuickComposer()});
 const result=await run('让当前选区更有人性化');
 expect(result.complete&&result.changed).toBe(true);expect(result.toolLog[0]).toContain(`${r.clipId}, beats 2–6`);
 expect(result.draft.tracks[0]).toEqual(p.tracks[0]);
 expect((await run('Transpose this clip, beats 3 to 5')).toolLog[0]).toContain('beats 3–5');
 const reversed=await run('变奏第 5 至 1 拍');expect(reversed.changed||reversed.complete).toBe(false);
});
it.each(['track','window','arrangement'])('declines an entire local-edit batch with a mismatched %s',async(wrong)=>{
 const {p,t,r}=source(),selection={...r,name:t.name,kind:'midi',lengthBeats:12};
 const good:ToolCall={id:'1',name:'edit_clip_range',arguments:{...r,mode:'humanize'}},bad={...good,id:'2',arguments:{...good.arguments}};
 if(wrong==='track')bad.arguments.trackId=p.tracks[0].id;if(wrong==='window')bad.arguments.to=12;if(wrong==='arrangement')bad.name='generate_arrangement';
 const result=await runAgentTurn({project:p,userText:'Humanize the current selection',selection,locale:'en',history:[],provider:{id:'model',name:'fixture',async chat(req){
   expect(req.system).toContain(r.clipId);expect(req.selection).toEqual(selection);expect(req.tools.some(t=>t.name==='generate_arrangement')).toBe(false);return {toolCalls:[good,bad]};
 }}});expect(result.draft).toEqual(p);expect(result.complete||result.changed).toBe(false);expect(result.finalText).toMatch(/outside this selection/);
});
it('pins a literal lyric to the third bar of a waltz as one creative action',async()=>{
 const {p}=source();p.timeSignature=[3,4];const userText='第 3 小节歌词：海风吹过平台';
 expect(requestIntent(userText)).toBe('create');
 const out=await runAgentTurn({project:p,userText,locale:'zh-CN',history:[],provider:new QuickComposer()});
 expect(out.draft.cues?.[0]).toMatchObject({beat:6,text:'海风吹过平台'});expect(p.cues??[]).toEqual([]);
});
