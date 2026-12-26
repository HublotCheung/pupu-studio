/* Hublot_Cheung · A neural note may describe one strong partial of another note.
 * In automatic mode discount it only when it lacks both its own attack and a family
 * of harmonics. Reference lab's explicit Basic Pitch mode keeps the raw events. */
import type {EventNote} from './referenceAnalysis';
export function independentNotes(notes:EventNote[],pcm:Float32Array,sr:number){
  const bins=new Map<number,EventNote[]>(),kept:EventNote[]=[];
  const strength=(hz:number,at:number)=>{
    if(hz>=sr*.48)return 0;const n=Math.round(sr*.055),from=Math.round(at*sr)-Math.floor(n/2),c=2*Math.cos(2*Math.PI*hz/sr);let q=0,r=0;
    for(let j=0;j<n;j++){const a=(pcm[from+j]??0)*(.5-.5*Math.cos(2*Math.PI*j/(n-1)))+c*q-r;r=q;q=a;}
    return Math.sqrt(Math.max(0,q*q+r*r-c*q*r))/n;
  };
  for(const note of [...notes].sort((a,b)=>a.pitch-b.pitch||a.at-b.at)){
    const t=note.at+Math.min(.16,note.len*.5),f=440*2**((note.pitch-69)/12);
    const parents=(bins.get(Math.floor(t*4))??[]).filter(p=>[12,19,24,28,31].includes(note.pitch-p.pitch)&&p.at<=note.at+.055&&p.at+p.len>=note.at+note.len-.085);
    if(parents.length&&note.len>=.06){
      const e=strength(f,t),noise=Math.max(strength(f*.973,t),strength(f*1.028,t));
      let independent=false;
      if(parents.every(p=>p.at<note.at-.07)){
        const before=strength(f,note.at-.04),after=strength(f,note.at+.045);independent=after>before*1.75&&after>e*.42;
      }
      // Neighboring frequencies estimate the leakage floor. A true independent
      // upper voice often carries energy above the shared partial.
      const upper=Math.max(strength(f*2,t),strength(f*3,t));
      if(!independent&&(e<noise*1.12||upper<e*.15))continue;
    }
    kept.push(note);for(let i=Math.floor(note.at*4);i<=Math.floor((note.at+note.len)*4);i++){const bucket=bins.get(i);if(bucket)bucket.push(note);else bins.set(i,[note]);}
  }
  return kept.sort((a,b)=>a.at-b.at||a.pitch-b.pitch);
}
