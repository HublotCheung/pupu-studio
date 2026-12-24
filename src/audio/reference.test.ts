/* Hublot_Cheung */
import {it,expect,vi,afterEach} from 'vitest';
import {Midi} from '@tonejs/midi';
import {analyzePcm,chordLabel} from './referenceAnalysis';
import {midiMap,reconstruct} from './referenceScore';
import {multitrackMidi} from './referenceMidi';
import {produceReference} from '../agent/referenceProducer';
import {runAgentTurn} from '../agent/runner';
import {QuickComposer} from '../agent/providers/quick';
import {createEmptyProject,createStyleTemplate} from '../core/templates';
import {composeScore} from '../core/composition';
import {ProjectSchema,type MidiClip} from '../core/schema';
import {SoundverseClient,publicOutput} from '../agent/soundverse';
import {learnGrammar,sampleGrammar} from '../core/styleLearning';
import {matchingPart,sessionMap} from '../agent/sessionMusician';
import {compareMusic} from '../core/musicComparison';
const fixture=(bpm:number,key:number)=>{
  const sr=11025,beat=60/bpm,total=beat*16,x=new Float32Array(Math.ceil(total*sr));
  const trig=(f:number,at:number,len:number,amp:number,decay:number)=>{for(let i=0;i<len*sr;i++){const j=Math.round(at*sr)+i;if(j>=x.length)break;const t=i/sr;x[j]+=Math.sin(2*Math.PI*f*t)*Math.min(1,t/.004,(len-t)/.012)*amp*Math.exp(-decay*t);}};
  for(let bar=0;bar<4;bar++){const root=key+[0,5,7,0][bar];for(const n of [0,4,7])trig(440*2**((60+root+n-69)/12),bar*beat*4,beat*3.86,.15,1.2);
    for(let b=0;b<4;b++)trig(70,(bar*4+b)*beat,.11,.75,32);}
  return analyzePcm(x,sr,'test.wav');
};
afterEach(()=>vi.unstubAllGlobals());
it.each([[90,2],[120,0],[136,5]])('recovers pulse, tonal center and a cadence from PCM at %i BPM', (bpm,k)=>{
  const r=fixture(bpm,k);expect(Math.abs(r.bpm-bpm)).toBeLessThan(3);expect(r.key).toBe(['C','C#','D','D#','E','F'][k]);expect(r.scale).toBe('major');
  expect(r.chords.slice(0,4).map(c=>c.root)).toEqual([k,(k+5)%12,(k+7)%12,k]);expect(r.sections[0].at).toBe(0);expect(r.sections.at(-1)?.end).toBe(r.duration);
});
it('declines silence and preserves a source MIDI tempo change, meter, GM program, channel, leading rest and drum pitch through re-export',()=>{
  expect(()=>analyzePcm(new Float32Array(22050),22050,'silence')).toThrow('music.silent');
  const m=new Midi();m.header.tempos=[{ticks:0,bpm:100},{ticks:960,bpm:150}];m.header.timeSignatures=[{ticks:0,timeSignature:[3,4]}];m.header.update();
  const a=m.addTrack();a.name='Strings';a.channel=3;a.instrument.number=48;a.addNote({midi:64,ticks:480,durationTicks:1440,velocity:.7});
  const d=m.addTrack();d.name='Ride';d.channel=9;d.addNote({midi:51,ticks:1680,durationTicks:240,velocity:.8});
  const map=midiMap(new Uint8Array(m.toArray()).buffer,'test.mid'),score=reconstruct(map);expect(map.tempoEvents).toBe(2);expect(score.timeSignature).toEqual([3,4]);
  const read=new Midi(multitrackMidi(score));expect(read.tracks.map(t=>t.name)).toEqual(['Strings','Ride']);
  expect(read.tracks[0].instrument.number).toBe(48);expect(read.tracks[0].channel).toBe(3);expect(read.tracks[1].notes[0].midi).toBe(51);
  expect(read.tracks[0].notes[0].time).toBeCloseTo(.6,3);expect(read.tracks[0].notes[0].duration).toBeCloseTo(1.4,3);
});
it('uses musical evidence in chat, rebuilds the analyzed notes and writes a distinct melody from the same harmony',async()=>{
  const ref=fixture(120,0),p=createEmptyProject('old');const common={project:p,musicReference:ref,history:[],locale:'en' as const,provider:new QuickComposer()};
  const read=await runAgentTurn({...common,userText:'Analyze this reference'});expect(read.changed).toBe(false);expect(read.finalText).toContain(chordLabel(ref.chords[0]));
  const copy=await runAgentTurn({...common,userText:'Recreate this reference'});expect(copy.complete&&copy.changed).toBe(true);expect(copy.draft.tracks[0].clips[0]).toMatchObject({notes:ref.parts[0].notes.map(n=>expect.objectContaining({pitch:n.pitch}))});
  const alt=produceReference(ref,'inspire',222,'house');expect(ProjectSchema.safeParse(alt).success).toBe(true);expect(alt.lengthBeats).toBeCloseTo(copy.draft.lengthBeats);expect(alt.composition?.motif.length).toBeGreaterThan(2);expect(alt.tracks.map(t=>t.kind)).not.toContain('audio');
});
it('executes model-selected motif and harmony; texture changes the actual accompaniment',()=>{
  const p=createStyleTemplate('house',12),choices={motif:[0,2,4,2],degrees:[0,3,4,0]},run=(texture:'sparse'|'driving')=>composeScore(p,'house',12,832,'',{...choices,texture});
  const a=run('sparse'),b=run('driving');expect(a.composition).toMatchObject(choices);expect((a.tracks[2].clips[0] as MidiClip).notes.length).toBeLessThan((b.tracks[2].clips[0] as MidiClip).notes.length);
  expect(composeScore(p,'house',12,71,'no bass, without drums').tracks.filter(t=>t.name==='Drums'||t.name==='Bass').every(t=>(t.clips[0] as MidiClip).notes.length===0)).toBe(true);
});
it('discovers account tools, submits the native contract, resolves durable file IDs without exposing a trace or storage URL',async()=>{
  const calls:{url:string;init:RequestInit}[]=[];vi.stubGlobal('fetch',vi.fn(async(url:string,init:RequestInit)=>{calls.push({url,init});if(url.includes('/tools'))return Response.json({tools:[{id:'account-tool',model:'standard',operation:'agent',input_schema:{properties:{prompt:{type:'string'}}}}]});
    if(url.endsWith('/url'))return Response.json({url:'https://fixture.invalid/signed',mime_type:'audio/mpeg'});return Response.json(url.endsWith('/generations')?{task_id:'job',status:'queued'}:{status:'completed',output:{text:'OK',metadata_json:'{"steps":[{"file_id":"audio1","private_reasoning":"never display"}]}'}});}));
  const c=new SoundverseClient('fixture','direct'),s=new AbortController().signal,t=(await c.tools(s))[0],job=await c.submit(t,{prompt:'Music'},'royalty_free','once',s),o=publicOutput(await c.wait(job.id,s,()=>{}));expect(o.files).toEqual(['audio1']);expect(JSON.stringify(o)).not.toContain('never display');expect((await c.resolve('audio1',s)).mime).toBe('audio/mpeg');
  const create=calls[1].init;expect(JSON.parse(String(create.body))).toEqual({tool_id:'account-tool',license:'royalty_free',payload_json:'{"prompt":"Music"}'});
});
it('learns transition and accent statistics from notes and uses them for reproducible variations without storing the performance',()=>{
  const m=fixture(120,0),g=learnGrammar('Cadence',[m]),alt=sampleGrammar(g,13);expect(g.events).toBeGreaterThan(4);expect(g.accents).toHaveLength(16);expect(JSON.stringify(g)).not.toContain('velocity');expect(alt).toEqual(sampleGrammar(g,13));expect(sampleGrammar(g,27)).not.toEqual(alt);expect(alt.motif).toHaveLength(6);
});
it('writes a playable piano solo rather than soloing an existing empty lane',async()=>{
  const r=await runAgentTurn({project:createEmptyProject(),history:[],userText:'写一段 8 小节钢琴独奏',locale:'zh-CN',provider:new QuickComposer()});
  expect(r.complete&&r.changed).toBe(true);expect(r.draft.tracks).toHaveLength(1);expect(r.draft.tracks[0].name).toBe('Piano');expect((r.draft.tracks[0].clips[0] as MidiClip).notes.length).toBeGreaterThan(12);
});
it('bases a new part on existing notes without replacing the source and compares measured score attributes',()=>{
  const p=createStyleTemplate('house',8),base=sessionMap(p),out=matchingPart(p,'bass',252);expect(out.tracks.slice(0,-1)).toEqual(p.tracks);expect(out.tracks.at(-1)?.name).toContain('Bass');
  const distance=compareMusic(base,base);expect(distance.chords).toBe(1);expect(distance.bpmDelta).toBe(0);expect(distance.leadIntervals).toBeCloseTo(1);
});
it('uses the separate Trace job contract rather than sending a generation payload',async()=>{
  let body:Record<string,unknown>={};vi.stubGlobal('fetch',vi.fn(async(url:string,init:RequestInit)=>{if(init.method==='POST'){body=JSON.parse(String(init.body));return Response.json({success:true,data:{job_id:'trace001'}});}
    expect(url).toMatch(/\/trace\/v3\/jobs\/trace001$/);return Response.json({data:{status:'completed',results:{score:.80}}});}));
  const c=new SoundverseClient('fixture','direct'),s=new AbortController().signal,r=await c.submit({id:'trace:search',route:'/trace/v3/search',operation:'search',model:'Trace'}, {search_type:'1:1',query_file_id:'userA',candidate_file_id:'userB',depth:['track']},'royalty_free','same',s);
  expect(r.id).toBe('trace:trace001');expect(body).not.toHaveProperty('license');expect(publicOutput(await c.wait(r.id,s,()=>{})).text).toContain('0.8');
});
