/* Hublot_Cheung */
import {describe,it,expect} from 'vitest';
import {sing} from 'klatt-lf-synth';
import {exampleVoiceSource,planGuide,voiceLine,type GuideLane,type GuideSource} from './vocalScore';
import {placeGuide,type VocalTake} from './vocalTakes';
import {createEmptyProject} from '../core/templates';
import {attachedLyrics,guideRequest} from '../agent/performance';
import {vocalMidi} from './vocalMidi';
import {parseMidi} from 'midi-file';
const note=(at:number,pitch:number,len=1)=>({at,pitch,len,velocity:.75});
const lane:GuideLane={id:'s',name:'Solo',notes:[note(8.5,57),note(10,61),note(11.5,65),note(13,62)]};
const src:GuideSource={bpm:96,meter:[4,4],lanes:[lane],cues:[]};
// Estimate the period in a voiced window from the waveform only (no engine curves or labels).
function periodPitch(x:Float32Array,sr:number,center:number){
  const pos=Math.round((center-.03)*sr),n=Math.round(.06*sr),lo=Math.floor(sr/900),hi=Math.ceil(sr/95),r=[0];let best=0;
  for(let lag=1;lag<=hi;lag++){let xy=0,xx=0,yy=0;for(let i=0;i<n;i++){const a=x[pos+i],b=x[pos+i+lag];xy+=a*b;xx+=a*a;yy+=b*b;}r[lag]=xy/(Math.sqrt(xx*yy)||1);if(lag>=lo)best=Math.max(best,r[lag]);}
  for(let k=lo+1;k<hi;k++)if(r[k]>=best*.95&&r[k]>=r[k-1]&&r[k]>r[k+1])return 69+12*Math.log2((sr/k)/440);
  throw Error('No acoustic period');
}
describe('score-conditioned singing',()=>{
 it('retains rests, note lengths, cue times and distinct repeated notes; rejects unassignable lyrics',()=>{
   const a=planGuide(src,lane,'[00:05.25] 晚风\n[00:08.12] 岸');
   expect(a.originBeat).toBe(8);expect(a.rows.map(r=>r.index)).toEqual([1,2,4]);
   expect(a.score.notes.map(n=>[n.pitch,n.beats])).toEqual([[null,.5],[57,1],[null,.5],[61,1],[null,2],[62,1]]);
   expect(()=>planGuide(src,lane,'海面上的晚风')).toThrow('sing.tooMany');
   expect(()=>planGuide(src,lane,'[00:05.25]晚风\n[00:05.25]岸')).toThrow('sing.cueOverlap');
   expect(()=>planGuide(src,lane,'-')).toThrow('sing.continuation');expect(()=>planGuide(src,lane,'123')).toThrow('sing.badLyrics');
   const same={...lane,notes:[note(0,60),note(1,60)]};expect(voiceLine(same).notes).toHaveLength(2);
 });
 it('requires intentional reduction of chords; a sustained top note is not restruck beneath other notes',()=>{
   const poly={...lane,notes:[note(0,60,3),note(0,67,2),note(1,62,.5)]};
   expect(()=>planGuide(src,poly,'晚 风')).toThrow('sing.chord');
   const a=planGuide(src,poly,'晚 风',{upper:true});expect(a.rows.map(n=>[n.pitch,n.at,n.len])).toEqual([[67,0,2],[60,2,1]]);
 });
 it('measures two different melodic contours in actual PCM for identical lyrics',()=>{
   const example=exampleVoiceSource();
   for(const voice of example.lanes){const a=planGuide(example,voice,'晚风掠过'),r=sing(a.score,{sampleRate:24000,clearNoiseFloor:true});
     expect(r.duration).toBeCloseTo(a.duration,2);
     for(const n of a.rows){const sec=(n.at+n.len*.5-a.originBeat)*60/a.bpm;
       expect(Math.abs(periodPitch(r.pcm,r.sampleRate,sec)-n.pitch)).toBeLessThan(.48);}
   }
 });
 it('renders different articulation for different words on the same score and supports an English syllable continuation',()=>{
   const a=sing(planGuide(src,lane,'海 岸').score,{sampleRate:24000}),b=sing(planGuide(src,lane,'山 林').score,{sampleRate:24000});
   const phones=(m:typeof a)=>m.groundTruth.phones.filter(p=>p.role==='vowel').map(p=>p.text);expect(phones(a)).not.toEqual(phones(b));
   let diff=0;for(let i=0;i<a.pcm.length;i++)diff+=Math.abs(a.pcm[i]-b.pcm[i]);expect(diff/a.pcm.length).toBeGreaterThan(.007);
   const e=sing(planGuide(src,lane,'morning + sun -').score,{sampleRate:24000});
   expect(e.groundTruth.syllables.filter(n=>!n.isRest).map(n=>n.midi)).toEqual([57,61,65,62]);
 });
 it('places a saved take at its original bar and protects against duplicate, wrong-project or stale-tempo insertion',()=>{
   const project=createEmptyProject('Test',96),t:VocalTake={asset:'user:test',owner:project.id,name:'Guide',lane:'Solo',bpm:96,originBeat:8,duration:2.5,voice:'male_bright',rows:[],anchor:'project'};
   const {project:after}=placeGuide(project,t);expect(after.tracks.slice(0,-1)).toEqual(project.tracks);
   expect(after.tracks.at(-1)?.clips[0]).toMatchObject({startBeat:8,lengthBeats:4,assetId:t.asset});
   expect(()=>placeGuide(after,t)).toThrow('sing.already');expect(()=>placeGuide({...project,bpm:110},t)).toThrow('sing.changed');
   expect(()=>placeGuide({...project,id:'other'},t)).toThrow('sing.changed');
 });
 it('routes real sing requests separately from advice and score handoff, including lyrics that look like instructions',()=>{
   expect(guideRequest('试唱这段录音，歌词：不要改 晚风').active).toBe(true);expect(guideRequest('怎么试唱旋律？').active).toBe(false);
   expect(guideRequest('不要试唱').active).toBe(false);expect(guideRequest('Prepare a vocal performance of this song').active).toBe(false);
  expect(guideRequest('制作这首歌的演唱版，歌词：晚风').active).toBe(true);
 });
 it('uses a named LRC attachment, rejects ambiguous files and keeps UTF-8 lyric events on their note ticks',()=>{
   const lrc={name:'verse.lrc',kind:'text' as const,data:'[ti:private]\n[00:05.25]海岸',mime:'text/plain'};
   expect(attachedLyrics([lrc], '')).toBe('[00:05.25]海岸');expect(()=>attachedLyrics([lrc,{...lrc,name:'other.txt'}],'')).toThrow('sing.chooseLyrics');
   const a=planGuide(src,lane,attachedLyrics([lrc],'')!),rows=a.rows.map(n=>({...n,phonetic:''}));
   const data=parseMidi(vocalMidi({asset:'stub',owner:'p',name:'s',lane:'主唱',bpm:96,originBeat:a.originBeat,duration:a.duration,voice:'female_warm',rows,anchor:'project'}));
   let tick=0;const word:(string|number)[][]=[],notes:number[][]=[];for(const e of data.tracks[0]){tick+=e.deltaTime;if(e.type==='lyrics')word.push([tick,Buffer.from(e.text,'latin1').toString('utf8')]);if(e.type==='noteOn'&&e.velocity)notes.push([tick,e.noteNumber]);}
   expect(word).toEqual([[480,'海'],[1920,'岸']]);expect(notes).toEqual([[480,57],[1920,61]]);
 });
});
