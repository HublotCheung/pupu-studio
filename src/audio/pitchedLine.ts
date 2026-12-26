/* Hublot_Cheung · Frame positions and note boundaries use seconds on the source clock. */
import type {EventNote,MusicMap} from './referenceAnalysis';
const cap=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
type Frame={pitch:number;rms:number;quality:number};

/** Normalized difference over several periods, independent of which harmonic is loudest. */
export function pitchedLine(input:Float32Array,rate:number,progress?:(n:number)=>void){
  const sr=Math.min(rate,22050),hop=Math.round(sr*.01),width=Math.round(sr*.028),maxLag=Math.ceil(sr/34),pad=width+maxLag;
  const size=Math.floor(input.length*sr/rate),samples=new Float32Array(size+2*pad);
  for(let i=0;i<size;i++){
    const a=Math.floor(i*rate/sr),b=Math.min(input.length,Math.max(a+1,Math.floor((i+1)*rate/sr)));let sum=0;
    for(let j=a;j<b;j++)sum+=input[j];samples[pad+i]=sum/(b-a);
  }
  const energy=(pos:number,len:number)=>{let e=0;for(let j=0;j<len;j++)e+=samples[pos+j]**2;return Math.sqrt(e/len);};
  const frames:Frame[]=[],diff=new Float64Array(maxLag+1);
  let peak=0;for(let i=0;i<size;i+=hop){const rms=energy(pad+i,hop);frames.push({pitch:-1,rms,quality:0});peak=Math.max(peak,rms);}
  let sounding=0,periodic=0,reliable=0;
  for(let i=0;i<frames.length;i++){
    const f=frames[i];if(i%100===0)progress?.(i/frames.length);
    if(f.rms<Math.max(.00035,peak*.009))continue;sounding++;
    const pos=pad+i*hop+Math.floor((hop-width)/2);
    let acc=0,chosen=0,best=1,bestLag=0;diff[0]=1;
    for(let lag=1;lag<=maxLag;lag++){
      let d=0;const start=pos-(lag>>1);for(let k=start;k<start+width;k++){const v=samples[k]-samples[k+lag];d+=v*v;}
      acc+=d;diff[lag]=acc?d*lag/acc:1;
      const k=lag-1;if(k<4||diff[k]>diff[k-1]||diff[k]>=diff[lag])continue;
      const dx=cap((diff[k-1]-diff[k+1])/(2*(diff[k-1]+diff[k+1]-2*diff[k])||1),-.5,.5);
      const trough=Math.max(0,diff[k]-.25*(diff[k-1]-diff[k+1])*dx);
      if(trough<best){best=trough;bestLag=k;}
      if(trough<.065){chosen=k;break;}
    }
    const k=chosen||bestLag;if(!k||diff[k]>.23)continue;
    const a=diff[k-1],b=diff[k],c=diff[k+1],period=k+cap((a-c)/(2*(a+c-2*b)||1),-.5,.5);
    f.pitch=69+12*Math.log2(sr/(440*period));f.quality=1-b;periodic++;
    if(b<.08){
      // A chord can repeat at the period of an inaudible common subharmonic.
      // Check for energy at that candidate before calling the passage monophonic.
      const w=2*Math.PI/period,c=2*Math.cos(w),count=Math.round(Math.max(3,Math.round(width/period))*period);
      let prev=0,older=0;const begin=pad+i*hop-Math.floor(count/2);
      for(let j=0;j<count;j++){const v=samples[begin+j]+c*prev-older;older=prev;prev=v;}
      const amplitude=2*Math.sqrt(Math.max(0,prev*prev+older*older-c*prev*older))/count;
      if(amplitude>f.rms*.10)reliable++;
    }
  }
  // Median removes isolated octave slips without moving a rest or erasing a reattack.
  const pitches=frames.map((f,i)=>{if(f.pitch<0)return -1;const nearby=frames.slice(Math.max(0,i-1),i+2).filter(g=>g.pitch>=0).map(g=>g.pitch).sort((a,b)=>a-b);
    return Math.round(nearby.length===3?nearby[1]:f.pitch);});
  const starts=new Set<number>();
  for(let i=3;i+2<frames.length;i++){
    const valley=frames[i-1].rms,prior=Math.max(...frames.slice(Math.max(0,i-9),i-1).map(f=>f.rms));
    if(valley<prior*.32&&frames[i].rms>valley*1.8&&frames[i+1].rms>prior*.44&&pitches[i]>=0)starts.add(i);
  }
  const notes:EventNote[]=[];
  for(let i=0;i<pitches.length;){const p=pitches[i];let j=i+1;
    while(j<pitches.length&&pitches[j]===p&&!starts.has(j))j++;
    if(p>=0&&j-i>=4){const at=i*hop/sr,end=Math.min(j*hop/sr,input.length/rate);
      let rms=0;for(let q=i;q<j;q++)rms+=frames[q].rms;
      notes.push({pitch:p,at,len:end-at,velocity:cap(Math.sqrt(rms/((j-i)*(peak||1))),.15,1)});}
    i=j;
  }
  return {notes,solo:notes.length>0&&reliable/Math.max(1,sounding)>.76&&periodic/Math.max(1,sounding)>.82};
}

/** Decode a single continuous voice through polyphonic events. Never manufacture a note
 * or extend a note beyond its source; silence divides independent phrases. */
export function prominentLine(parts:MusicMap['parts']):EventNote[]{
  const named=parts.filter(p=>p.role!=='drums'&&/\b(melody|vocal|lead)\b|主旋律/i.test(p.name));
  const candidates=(named.length===1?named:parts.filter(p=>p.role!=='drums')).flatMap(p=>p.notes).filter(n=>n.len>=.035);
  const peaks=new Map<number,number>();
  for(const n of candidates)for(let i=Math.floor(n.at*10);i<Math.ceil((n.at+n.len)*10);i++)peaks.set(i,Math.max(n.velocity,peaks.get(i)??0));
  const events=candidates.filter(n=>{let loud=0,total=0;for(let i=Math.floor(n.at*10);i<Math.ceil((n.at+n.len)*10);i++){total++;if(n.velocity>=(peaks.get(i)??0)*.25)loud++;}return loud/total>.4;}).sort((a,b)=>a.at-b.at);
  if(!events.length)return [];
  const times=[...new Set(events.flatMap(n=>[n.at,n.at+n.len]))].sort((a,b)=>a-b);
  let at=0,held:EventNote[]=[],prev=new Map<EventNote,{cost:number;path:Path}>();type Path={n:EventNote;a:number;b:number;prev?:Path};
  const out:EventNote[]=[];
  const flush=()=>{let path:Path|undefined=[...prev.values()].sort((a,b)=>b.cost-a.cost)[0]?.path;const segments:Path[]=[];
    while(path){segments.push(path);path=path.prev;}let last:EventNote|undefined;
    for(const s of segments.reverse()){if(last===s.n)out[out.length-1].len=s.b-out[out.length-1].at;
      else out.push({...s.n,at:s.a,len:s.b-s.a});last=s.n;}prev.clear();};
  for(let i=0;i+1<times.length;i++){const a=times[i],b=times[i+1];
    held=held.filter(n=>n.at+n.len>a);while(at<events.length&&events[at].at<=a)held.push(events[at++]);
    if(!held.length){flush();continue;}const next=new Map<EventNote,{cost:number;path:Path}>();
    for(const n of held){let best=-Infinity,back:Path|undefined;
      for(const [old,v] of prev){const score=v.cost-(old===n?0:.06+Math.min(24,Math.abs(old.pitch-n.pitch))*.008+(old.at+old.len>a+.035?.08:0));if(score>best){best=score;back=v.path;}}
      const weight=n.velocity*1.5+cap((n.pitch-45)/24,-.5,1.4)+Math.min(.3,n.len)*.5;
      next.set(n,{cost:(back?best:0)+(b-a)*weight,path:{n,a,b,prev:back}});}
    prev=next;
  }
  flush();return out.filter(n=>n.len>=.035);
}
export function melodyMap(m:MusicMap,notes=prominentLine(m.parts)):MusicMap{
  if(!notes.length)throw Error('desk.noMelody');
  return {...m,voice:'melody',parts:[{name:'Melody',role:'lead',notes}],chords:m.chords};
}
export const noteLabel=(p:number)=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1);
