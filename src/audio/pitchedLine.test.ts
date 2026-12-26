/* Hublot_Cheung */
import {describe,it,expect,vi} from 'vitest';
import {pitchedLine,prominentLine,melodyMap} from './pitchedLine';
import {analyzePcm,type EventNote} from './referenceAnalysis';
import {reconstruct} from './referenceScore';
import {Midi} from '@tonejs/midi';
import {multitrackMidi} from './referenceMidi';
import {referenceTurn,produceReference} from '../agent/referenceProducer';
import {searchIntent,fetchRecording} from '../agent/onlineAudio';
const seq=[38,50,51,51,73,61,84,83,96,64];
function signal(rate:number,detune:number){
  const starts=[.24,.61,1.04,1.39,1.83,2.39,2.82,3.18,3.61,4.02],lens=[.26,.31,.27,.29,.43,.27,.24,.26,.19,.34],x=new Float32Array(Math.ceil(4.55*rate));
  starts.forEach((a,i)=>{const hz=440*2**((seq[i]-69+detune)/12),n=Math.floor(lens[i]*rate);
    for(let k=0;k<n;k++){const t=k/rate,p=2*Math.PI*hz*t+.13*Math.sin(2*Math.PI*5*t),env=Math.min(1,t/.012,(lens[i]-t)/.016)*Math.exp(-1.2*t);
      x[Math.round(a*rate)+k]=env*(.18*Math.sin(p)+.42*Math.sin(2*p)+.13*Math.sin(3*p));}});
  return {x,starts,lens};
}
describe('pitch is reconstructed from the waveform',()=>{
 it.each([[22050,-.14],[44100,.16]])('retains bass, chromatic notes, octaves, rests and repeated strikes at %i Hz', (rate,cents)=>{
   const {x,starts,lens}=signal(rate,cents),line=pitchedLine(x,rate);expect(line.solo).toBe(true);
   const map=melodyMap({...analyzePcm(x,rate,'untitled'),source:'periodicity'},line.notes),decoded=new Midi(multitrackMidi(reconstruct(map)));
   expect(decoded.tracks).toHaveLength(1);const notes=decoded.tracks[0].notes;expect(notes.map(n=>n.midi)).toEqual(seq);
   notes.forEach((n,i)=>{expect(Math.abs(n.time-starts[i])).toBeLessThan(.035);expect(Math.abs(n.duration-lens[i])).toBeLessThan(.045);});
 });
 it('retains a late phrase beyond thirty seconds and does not transcribe silence',()=>{
   const rate=22050,x=new Float32Array(rate*36);x.set(signal(rate,0).x,rate*31);const line=pitchedLine(x,rate);
   expect(line.notes.map(n=>n.pitch)).toEqual(seq);expect(line.notes[0].at).toBeGreaterThan(31);expect(pitchedLine(new Float32Array(rate*2),rate).notes).toEqual([]);
 });
 it('routes a sustained major triad to polyphonic inference instead of an inaudible subharmonic',()=>{
   const rate=22050,x=Float32Array.from({length:rate*2},(_,i)=>[60,64,67].reduce((s,n)=>s+.23*Math.sin(i*2*Math.PI*440*2**((n-69)/12)/rate),0));expect(pitchedLine(x,rate).solo).toBe(false);
 });
 it('adds accompaniment without moving, transposing or replacing any lead event',()=>{
   const {x}=signal(22050,0),m=melodyMap({...analyzePcm(x,22050,'take'),source:'periodicity'},pitchedLine(x,22050).notes);
   expect(referenceTurn('给刚才的旋律配伴奏',false)).toBe('accompany');
   const song=new Midi(multitrackMidi(produceReference(m,'accompany',28,'house'))),solo=new Midi(multitrackMidi(reconstruct(m)));
   expect(song.tracks.map(t=>t.name)).toEqual(['Melody','Drums','Keys','Bass']);
   expect(song.tracks[0].notes.map(n=>[n.midi,n.ticks,n.durationTicks])).toEqual(solo.tracks[0].notes.map(n=>[n.midi,n.ticks,n.durationTicks]));
 });
 it('preserves event boundaries in a melody below a quiet upper chord and ignores percussion',()=>{
   const note=(pitch:number,at:number,len:number,velocity:number):EventNote=>({pitch,at,len,velocity});
   const wanted=[note(66,.23,.3,.95),note(65,.57,.29,.96),note(65,.92,.31,.91)];
   const line=prominentLine([{role:'harmony',name:'keys',notes:[note(75,.23,1,.14)]},{role:'lead',name:'reeds',notes:wanted},{role:'drums',name:'kit',notes:[note(86,.1,.1,1)]}]);
   expect(line.filter(n=>n.len>.2).map(n=>n.pitch)).toEqual([66,65,65]);expect(line.every(n=>n.pitch!==86)).toBe(true);
 });
 it.each(['复刻附件的音调','把这段录音扒谱','照着弹','把这个片段转成 MIDI','复刻旋律，不要加伴奏','Extract the melody from this recording'])('routes %s to measured single-voice transcription',s=>expect(referenceTurn(s,true)).toBe('melody'));
 it('keeps advice, arranging and searches distinct',()=>{expect(referenceTurn('只分析参考曲，不要改',true)).toBe('analyze');expect(referenceTurn('沿用参考和声另写新旋律',true)).toBe('inspire');expect(searchIntent('搜索长笛录音并复刻旋律')?.trim()).toBe('长笛');});
 it('does not treat HTML as a recording even if served at a WAV URL',async()=>{
   vi.stubGlobal('fetch',vi.fn(async()=>new Response('<!DOCTYPE html><title>Player</title>',{headers:{'Content-Type':'audio/wav'}})));
   try{await expect(fetchRecording('https://example.org/song.wav',new AbortController().signal)).rejects.toThrow('music.webPage');}finally{vi.unstubAllGlobals();}
 });
});
