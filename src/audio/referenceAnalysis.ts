/* Hublot_Cheung · Music information retrieval on decoded PCM. All times are seconds. */
import {NOTE_NAMES} from '../core/theory';
export type EventNote={pitch:number;at:number;len:number;velocity:number};
export type Part={name:string;role:'lead'|'bass'|'harmony'|'drums';notes:EventNote[];program?:number;channel?:number};
export type Harmony={at:number;end:number;root:number;minor:boolean;confidence:number};
export type Region={at:number;end:number;label:'intro'|'verse'|'chorus'|'bridge'|'outro';energy:number};
export interface MusicMap{
  source:'midi'|'spectrum'|'basic-pitch'|'periodicity';name:string;duration:number;bpm:number;tempoConfidence:number;beatOffset:number;
  voice?:'melody';origin?:{url:string;page?:string;credit?:string;license?:string};
  meter:[number,number];key:string;scale:'major'|'minor';keyCandidates:string[];keyConfidence:number;parts:Part[];chords:Harmony[];sections:Region[];wave:number[];
  tempoEvents?:number; sourceId?:string; referenceId?:string;sourceStart?:number;originalDuration?:number;
}
type Frame={at:number;energy:number;chroma:number[];bass:number;lead:number;flux:number;bands:number[]};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const corr=(a:number[],b:number[])=>{const ma=a.reduce((x,y)=>x+y,0)/a.length,mb=b.reduce((x,y)=>x+y,0)/b.length;let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;ab+=x*y;aa+=x*x;bb+=y*y;}return ab/Math.sqrt(aa*bb||1);};
export function inferKey(chroma:number[],harmony:Harmony[]=[]){
  const profiles=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]];
  const ranks=profiles.flatMap((p,mode)=>NOTE_NAMES.map((key,root)=>{
    let support=0,weight=0;harmony.forEach((c,i)=>{const w=(c.end-c.at)*(.15+c.confidence)*(i===harmony.length-1?1.6:1);weight+=w;const deg=(12+c.root-root)%12;
      support+=w*(deg===0&&c.minor===!!mode?1:deg===7||deg===5?.38:0);});
    return {key,scale:(mode?'minor':'major') as 'major'|'minor',score:corr(chroma,p.map((_,i)=>p[(12+i-root)%12]))+.4*(weight?support/weight:0)};})).sort((a,b)=>b.score-a.score);
  return {key:ranks[0].key,scale:ranks[0].scale,keyCandidates:ranks.slice(0,3).map(r=>r.key+' '+r.scale),keyConfidence:clamp(ranks[0].score*.65+(ranks[0].score-ranks[1].score),0,1)};
}
function spectrum(n:number){
  const re=new Float64Array(n),im=new Float64Array(n),rev=new Uint16Array(n),cs=new Float64Array(n/2),sn=new Float64Array(n/2),w=new Float64Array(n);
  for(let i=0;i<n;i++){rev[i]=(rev[i>>1]>>1)|((i&1)*n/2);w[i]=.5-.5*Math.cos(2*Math.PI*i/n);if(i<n/2){cs[i]=Math.cos(-2*Math.PI*i/n);sn[i]=Math.sin(-2*Math.PI*i/n);}}
  return (pcm:Float32Array,offset:number,stride:number)=>{
    for(let i=0;i<n;i++){re[rev[i]]=(pcm[offset+i*stride]??0)*w[i];im[rev[i]]=0;}
    for(let span=2;span<=n;span*=2){const half=span/2;for(let a=0;a<n;a+=span)for(let j=0;j<half;j++){const l=a+j,r=l+half,k=j*n/span,x=re[r]*cs[k]-im[r]*sn[k],y=re[r]*sn[k]+im[r]*cs[k];re[r]=re[l]-x;im[r]=im[l]-y;re[l]+=x;im[l]+=y;}}
    const mag=new Float32Array(n/2);for(let i=1;i<mag.length;i++)mag[i]=Math.hypot(re[i],im[i])/n;return mag;
  };
}
function grid(frames:Frame[],hop:number){
  const env=frames.map(f=>f.flux),mean=env.reduce((a,b)=>a+b,0)/(env.length||1),peaks:number[]=[];
  for(let i=1;i+1<env.length;i++)if(env[i]>mean*.65&&env[i]>env[i-1]&&env[i]>=env[i+1])peaks.push(i);
  const l0=Math.floor(60/(210*hop)),l1=Math.min(Math.ceil(60/(48*hop)),Math.floor(env.length/3));
  const scores=new Map<number,number>();for(let lag=l0;lag<=l1;lag++){
    let xy=0,xx=0,yy=0;for(let i=lag;i<env.length;i++){xy+=env[i]*env[i-lag];xx+=env[i]**2;yy+=env[i-lag]**2;}
    scores.set(lag,xy/Math.sqrt(xx*yy||1));}
  let lag=l0,score=0;for(const [l,c] of scores){const bpm=60/(l*hop),v=c*(.90+.1*Math.exp(-(Math.log2(bpm/115)**2)))+.13*(scores.get(l*2)??0);if(v>score){score=v;lag=l;}}
  if(60/(lag*hop)<82){const half=[Math.floor(lag/2),Math.ceil(lag/2)].sort((a,b)=>(scores.get(b)??0)-(scores.get(a)??0))[0];if((scores.get(half)??0)>.63*(scores.get(lag)??1))lag=half;}
  const intervals:number[]=[];for(let i=0;i<peaks.length;i++)for(let j=i+1;j<Math.min(i+10,peaks.length);j++){const d=peaks[j]-peaks[i],n=Math.round(d/lag);if(n>=1&&n<=8&&Math.abs(d/n-lag)<1.8)intervals.push(d/n);}
  intervals.sort((a,b)=>a-b);const period=(intervals.length?intervals[Math.floor(intervals.length/2)]:lag)*hop;
  const bpm=clamp(Math.round(600/period)/10,40,240),hist=new Float64Array(Math.max(4,Math.round(period/hop)));
  for(const f of frames)hist[Math.round((f.at%period)/period*hist.length)%hist.length]+=f.flux;
  const phase=hist.indexOf(Math.max(...hist))*period/hist.length;
  return {bpm,tempoConfidence:peaks.length>=3?clamp(score,0,1):0,beatOffset:phase>period-2*hop?0:phase};
}
export function inferChord(values:number[],at:number,end:number):Harmony{
  let root=0,minor=false,top=-Infinity,second=-Infinity;const sum=values.reduce((a,b)=>a+b,0);
  for(let r=0;r<12;r++)for(const m of [false,true]){
    const triad=[values[r],values[(r+(m?3:4))%12],values[(r+7)%12]],score=triad[0]+triad[1]+triad[2]+Math.min(...triad)*.7;
    if(score>top){second=top;top=score;root=r;minor=m;}else second=Math.max(second,score);
  }return {at,end,root,minor,confidence:sum?clamp((top-second)/sum*3,0,1):0};
}
function runs(frames:Frame[],field:'lead'|'bass',hop:number):EventNote[]{
  const out:EventNote[]=[];for(let i=0;i<frames.length;){const pitch=frames[i][field];let j=i+1;while(j<frames.length&&frames[j][field]===pitch)j++;
    if(pitch>0&&(j-i)*hop>=.08)out.push({at:Math.max(0,frames[i].at-.035),len:(j-i)*hop,pitch,velocity:clamp(Math.sqrt(frames[i].energy)*1.7,.22,1)});i=j;}return out;
}
export function form(energies:number[],chromas:number[][],barSec:number,duration:number):Region[]{
  const max=Math.max(.00001,...energies),min=Math.min(...energies),cuts=[0];let last=0;
  const novelty=energies.map((e,i)=>{if(i===0||i+1>=energies.length)return 0;
    const left=(energies[i-1]+energies[Math.max(0,i-2)])/2,right=(e+energies[i+1])/2;
    return (.75*Math.abs(e-energies[i-1])+.55*Math.abs(right-left))/max+.16*(1-Math.max(0,corr(chromas[i],chromas[i-1])));});
  for(let i=2;i<energies.length-1;i++){
    if(i-last>=2&&(novelty[i]>.34&&novelty[i]>=novelty[i-1]&&novelty[i]>=novelty[i+1]||i-last>=8)){cuts.push(i);last=i;}
  }
  cuts.push(energies.length);
  const result:Region[]=[];cuts.slice(0,-1).forEach((s,i)=>{const e=cuts[i+1],energy=energies.slice(s,e).reduce((a,b)=>a+b,0)/(e-s)/max;
    const label=i===0&&cuts.length>2&&energy<.74?'intro':i===cuts.length-2&&i>0&&energy<.62?'outro':max-min>max*.16&&energy>.79?'chorus':i>1&&energy<.55?'bridge':'verse';
    const end=Math.min(duration,e*barSec),last=result.at(-1);if(last&&last.label===label){last.energy=(last.energy*(last.end-last.at)+energy*(end-last.end))/(end-last.at);last.end=end;}else result.push({at:s*barSec,end,label,energy});});return result;
}
export function analyzePcm(pcm:Float32Array,rate:number,name:string,onProgress?:(v:number)=>void):MusicMap{
  if(!Number.isFinite(rate)||rate<8000||pcm.length<rate*.35)throw Error('music.tooShort');
  const stride=Math.max(1,Math.round(rate/11025)),sr=rate/stride,n=2048,step=Math.round(.02322*rate),hop=step/rate,fft=spectrum(n),frames:Frame[]=[];
  const global=Array(12).fill(0) as number[],dur=pcm.length/rate;
  let prev=new Float32Array(n/2),total=0;const wave=Array(160).fill(0) as number[];
  for(let pos=0;pos<pcm.length;pos+=step){
    const at=pos/rate,mag=fft(pcm,pos-Math.floor(n/2)*stride,stride),chroma=Array(12).fill(0) as number[],bands=[0,0,0],fluxBand=[0,0,0];let energy=0,flux=0,bass=0,lead=0,lo=0,hi=0;
    for(let j=pos;j<Math.min(pos+step,pcm.length);j+=stride)energy+=pcm[j]**2;energy=Math.sqrt(energy/(step/stride));total+=energy;
    const idx=Math.min(159,Math.floor(at/dur*160));wave[idx]=Math.max(wave[idx],energy);
    for(let k=2;k<mag.length-1;k++){
      const f=k*sr/n,b=f<180?0:f<1800?1:2,log=Math.log1p(mag[k]*1000),diff=Math.max(0,log-prev[k]);flux+=diff;fluxBand[b]+=diff;prev[k]=log;bands[b]+=mag[k];
      if(f<48||f>3300||mag[k]<.00022||mag[k]<mag[k-1]||mag[k]<=mag[k+1])continue;
      const l=Math.log(mag[k-1]+1e-10),m=Math.log(mag[k]+1e-10),r=Math.log(mag[k+1]+1e-10),delta=clamp(.5*(l-r)/(l-2*m+r||1),-.5,.5);
      const mid=69+12*Math.log2((k+delta)*sr/n/440),pitch=Math.round(mid),strength=mag[k]**.85*(1-.5*Math.abs(mid-pitch));const tonal=strength*(f<105?.36:1);chroma[pitch%12]+=tonal;global[pitch%12]+=tonal;
      if(pitch<=59&&strength>lo){bass=pitch;lo=strength;}
      if(pitch>=55&&pitch<=91&&strength>hi){lead=pitch;hi=strength;}
    }
    const attack=Math.max(0,energy-(frames.at(-1)?.energy??0));frames.push({at,energy,chroma,bass:energy>.004?bass:0,lead:energy>.004?lead:0,flux:flux*.32+attack*180,bands:fluxBand});
    if(frames.length%80===0)onProgress?.(at/dur);
  }
  if(total/frames.length<.0012)throw Error('music.silent');
  const tempo=grid(frames,hop),bar=240/tempo.bpm,cs:number[][]=[],es:number[]=[],chords:Harmony[]=[];
  const barCount=Math.max(1,Math.ceil(dur/bar-.045));for(let i=0;i<barCount;i++){
    const chunk=frames.slice(Math.floor(i*bar/hop),Math.ceil((i+1)*bar/hop)),c=Array(12).fill(0) as number[];
    for(const f of chunk)f.chroma.forEach((v,j)=>c[j]+=v);cs.push(c);es.push(chunk.reduce((s,f)=>s+f.energy,0)/Math.max(1,chunk.length));
    const h=inferChord(c,i*bar,i===barCount-1?dur:Math.min(dur,(i+1)*bar));if(c.some(v=>v>.001))chords.push(h);
  }
  const drums:EventNote[]=[];const mean=frames.reduce((s,f)=>s+f.flux,0)/frames.length;let prior=-1;
  for(let i=0;i<frames.length-1;i++){const f=frames[i];if(f.at-prior<.075||f.flux<mean*1.35||f.flux<(frames[i-1]?.flux??0)||f.flux<=frames[i+1].flux)continue;
    const cell=Math.round(rate*.006),first=Math.max(0,Math.floor((f.at-.065)*rate));let peak=0,at=f.at,old=0;for(let j=Math.max(0,first-cell);j<first;j+=stride)old+=pcm[j]**2;
    for(let k=first;k<Math.min(pcm.length-cell,(f.at+.09)*rate);k+=cell){
      let power=0;for(let j=0;j<cell;j+=stride)power+=pcm[k+j]**2;const rise=power-old;if(rise>peak){peak=rise;at=k/rate;}old=power;}
    if(at-prior<.065)continue;const [l,m,h]=f.bands;drums.push({at,len:.065,pitch:l*3>m&&l*3>h?36:h>m*.85?42:38,velocity:clamp(.35+f.flux/(mean*10),.3,1)});prior=at;}
  const parts:Part[]=[{name:'Upper line',role:'lead',notes:runs(frames,'lead',hop)},{name:'Low line',role:'bass',notes:runs(frames,'bass',hop)},{name:'Transients',role:'drums',notes:drums}];
  const sections=form(es,cs,bar,dur);sections[sections.length-1].end=dur;
  return {source:'spectrum',name,duration:dur,...tempo,...inferKey(global,chords),meter:[4,4],parts:parts.filter(p=>p.notes.length),chords,sections,wave};
}
export const chordLabel=(c:Harmony)=>NOTE_NAMES[c.root]+(c.minor?'m':'');
