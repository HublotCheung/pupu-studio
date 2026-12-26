/* Hublot_Cheung · Motif development, voice leading and section orchestration. */
import {createRng,type StyleId} from './generators';
import {createMidiClip} from './project';
import {makeId} from './id';
import {SCALES,keyToPitchClass,correctToScale} from './theory';
import type {Note,Project,Section} from './schema';
import type {MusicMap,Harmony} from '../audio/referenceAnalysis';
import type {FormSheet} from '../agent/productionSheet';
export interface ScoreChoices {motif?:number[];degrees?:number[];rhythm?:number[];texture?:'sparse'|'balanced'|'driving';arc?:'build'|'waves'|'release';form?:FormSheet}
const pick=<T,>(a:T[],r:()=>number)=>a[Math.floor(r()*a.length)];
const round=(x:number)=>Math.round(x*10000)/10000;
export function composeScore(p:Project,style:StyleId,bars:number,seed:number,brief:string='',choices:ScoreChoices={},reference?:MusicMap):Project{
  const sheet=reference?undefined:choices.form;if(sheet)bars=sheet.reduce((n,s)=>n+s.bars,0);
  const rng=createRng(seed),root=keyToPitchClass(reference?.key??p.key),scale=reference?.scale??p.scale,ints=SCALES[scale],
    meter=reference?.meter??p.timeSignature,bpb=meter[0]*4/meter[1],bpm=reference?.bpm??p.bpm,beats=reference?reference.duration*bpm/60:bars*bpb;
  bars=Math.ceil(beats/bpb);
  const texture=choices.texture??(/留白|稀疏|轻柔|輕柔|缓慢|緩慢|sparse|quiet|gentle|minimal|ambient/i.test(brief)?'sparse':/紧张|緊張|强烈|強烈|密集|driving|intense|energetic|dense/i.test(brief)?'driving':'balanced');
  const arc=choices.arc??(/渐弱|漸弱|fade|release/i.test(brief)?'release':/起伏|waves|contrast/i.test(brief)?'waves':'build');
  const pitchAt=(d:number,octave:number)=>12*(octave+1)+root+ints[(d%ints.length+ints.length)%ints.length]+Math.floor(d/ints.length)*12;
  const motif=choices.motif?.length?[...choices.motif]:[pick([0,2,4],rng)];
  if(!choices.motif?.length){const count=texture==='sparse'?4:6;for(let i=1;i<count;i++)motif.push(Math.max(-2,Math.min(9,motif[i-1]+pick([-2,-1,1,1,2,3],rng))));}
  const degrees=choices.degrees?.length?[...choices.degrees]:[0,pick([2,3,5],rng),pick([1,3,4,5],rng),pick([4,6,0],rng)];
  let cursor=0;const sections:Section[]=sheet?sheet.map(s=>{const at=cursor;cursor+=s.bars*bpb;return {id:makeId('sec'),name:s.name,startBeat:at,lengthBeats:s.bars*bpb};}):reference?reference.sections.map(s=>({id:makeId('sec'),name:s.label,startBeat:s.at*bpm/60,lengthBeats:(s.end-s.at)*bpm/60})):p.sections.map(s=>({...s}));
  const rhythms=texture==='sparse'?[[0,.5,.75],[0,.375,.875]]:texture==='driving'?[[0,.1875,.375,.5,.625,.8125],[0,.125,.375,.5625,.75,.875]]:[[0,.25,.4375,.75],[0,.1875,.5,.8125]];
  const rhythm=choices.rhythm?.length?[...new Set(choices.rhythm)].sort((a,b)=>a-b):pick(rhythms,rng),lead:Note[]=[],keys:Note[]=[],bass:Note[]=[],drums:Note[]=[],energy:number[]=[];let prevVoicing=[52,59,64];
  const note=(dst:Note[],pitch:number|string,at:number,len:number,v:number)=>{
    const start=round(Math.max(0,at)),duration=round(Math.min(len,beats-start));if(duration<=.003)return;
    dst.push({id:makeId('n'),pitch,startBeat:start,durationBeats:duration,velocity:round(Math.min(.99,Math.max(.18,v*(.94+rng()*.12))))});
  };
  const noBass=/无贝斯|無貝斯|不要贝斯|no bass|without bass/i.test(brief),noDrums=/无鼓|無鼓|不要鼓|no drums|without drums/i.test(brief);
  for(let b=0;b<bars;b++){
    const at=b*bpb,sec=sections.find(s=>s.startBeat<=at+.001&&s.startBeat+s.lengthBeats>at+.001),phase=b/Math.max(1,bars-1);
    let e=arc==='build'?.45+.44*phase:arc==='release'?.9-.42*phase:.55+.32*(.5-.5*Math.cos(phase*Math.PI*4));
    if(sec?.name==='chorus')e+=.12;if(sec?.name==='intro')e-=.16;
    if(reference){const row=reference.sections.find(s=>s.at<=at*60/bpm&&s.end>at*60/bpm);if(row)e=.35+.57*Math.min(1,row.energy);}
    const row=sec?sheet?.[sections.indexOf(sec)]:undefined;
    e=row?.energy??Math.max(.2,Math.min(1,e+(texture==='sparse'?-.17:texture==='driving'?.12:0)));energy.push(round(e));
    const degree=degrees[(b+(sec?.name==='bridge'?2:0))%degrees.length],ch=reference?.chords.find(c=>c.at<=at*60/bpm+.025&&c.end>at*60/bpm) as Harmony|undefined;
    const triad=ch?[ch.root,(ch.root+(ch.minor?3:4))%12,(ch.root+7)%12]:[0,2,4].map(n=>pitchAt(degree+n,3)%12);
    let best:number[]=[];let cost=Infinity;
    for(let inv=0;inv<3;inv++){for(const oct of [3,4]){const v=Array.from({length:3},(_,i)=>{const k=(i+inv)%3;return 12*(oct+1)+triad[k];});for(let i=1;i<3;i++)while(v[i]<=v[i-1])v[i]+=12;
      const c=v.reduce((s,x,i)=>s+Math.abs(x-prevVoicing[i]),0);if(c<cost){cost=c;best=v;}}}prevVoicing=best;
    const chordHits=style==='house'||style==='world'?[.125,.625]:texture==='driving'?[0,.375,.75]:[0];
    if(!row||row.parts.includes('keys'))chordHits.forEach(f=>best.forEach((pitch,i)=>note(keys,pitch,at+f*bpb+i*(style==='lofi'?.018:0),bpb*(chordHits.length>1?.19:.90),.42+e*.30)));
    const bassRoot=36+triad[0],bassHits=texture==='sparse'?[0]:style==='house'?[.125,.375,.625,.875]:e>.68?[0,.375,.625,.875]:[0,.625];
    if(row?row.parts.includes('bass'):!noBass)bassHits.forEach((f,i)=>note(bass,i===bassHits.length-1&&b%2===1?bassRoot+7:bassRoot,at+f*bpb,Math.min(bpb*(bassHits.length===1?.77:.17),bpb*(1-f)),.52+e*.31));
    // A, A′, B, answer: keep the hook recognisable while changing rhythm, register and cadence.
    if((!row||row.parts.includes('lead'))&&!(sec?.name==='intro'&&b>0&&b%2===1)){
      const response=b%4===3,chorus=sec?.name==='chorus',n=texture==='sparse'?Math.max(2,rhythm.length-1):rhythm.length;
      for(let k=0;k<n;k++){if(e<.5&&k===1&&b%2)continue;const idx=(response?motif.length-1-k:k+(b%4===2?1:0)+motif.length)%motif.length;
        let d=motif[(idx+motif.length)%motif.length]+(chorus?2:0)+(b%4===2?1:0);
        let pitch=pitchAt(d,4);if(k===0||response&&k===n-1){const options=triad.flatMap(pc=>[48+pc,60+pc,72+pc,84+pc]);pitch=options.reduce((best,x)=>Math.abs(x-pitch)<Math.abs(best-pitch)?x:best,options[0]);}
        if(!ch)pitch=correctToScale(pitch,root,scale);
        const start=rhythm[k]*bpb,len=((rhythm[k+1]??1)-rhythm[k])*bpb*(response?.88:.68);note(lead,pitch,at+start,len,.52+e*.28);}
    }
    if(row?row.parts.includes('drums'):!noDrums){const n=meter[0],unit=bpb/n;for(let k=0;k<n;k++){
      if(k===0||style==='house'||k%2===0&&e>.53)note(drums,'kick',at+k*unit,.12,.63+e*.29);
      if(k%2===1&&e>.36)note(drums,style==='house'?'clap':'snare',at+k*unit,.12,.48+e*.32);
      if(e>.42){note(drums,'hat',at+(k+.5)*unit,.1,.33+e*.18);if(e>.72)note(drums,'hat',at+k*unit,.09,.36);}
    }if((b+1)%4===0&&e>.55)for(const d of [.75,.875,.9375])note(drums,'tom',at+d*bpb,.11,.48+e*.19);}
  }
  const notes=[drums,keys,bass,lead],byName=['Drums','Keys','Bass','Lead'];
  let arrangement=p.tracks.slice(0,4).map((t,i)=>{const k=byName.indexOf(t.name);return {...t,clips:[createMidiClip(0,beats,notes[k<0?i:k].sort((a,b)=>a.startBeat-b.startBeat))]};});
  if(!sheet&&/(?:solo (?:piano|keys)|piano solo|钢琴独奏|鋼琴獨奏|独奏钢琴|獨奏鋼琴|独奏电钢|獨奏電鋼)/i.test(brief)){
    const piano=arrangement.find(t=>t.name==='Keys')!;arrangement=[{...piano,name:'Piano',instrument:{device:'synth.subtractive',preset:'builtin:warm-keys'},clips:[createMidiClip(0,beats,[...keys,...lead].sort((a,b)=>a.startBeat-b.startBeat))]}];
  }
  return {...p,bpm,key:reference?.key??p.key,scale,timeSignature:meter,lengthBeats:beats,sections,composition:{motif,degrees,texture,energy,seed},
    tracks:arrangement};
}
