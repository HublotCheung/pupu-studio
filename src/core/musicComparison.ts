/* Hublot_Cheung · Descriptive musical comparisons, not a recording-identity or rights classifier. */
import type {MusicMap} from '../audio/referenceAnalysis';
export function compareMusic(a:MusicMap,b:MusicMap){
  const overlap=(role:'lead'|'bass')=>{const hist=(m:MusicMap)=>{const h=Array(25).fill(0) as number[],notes=m.parts.filter(p=>p.role===role).flatMap(p=>p.notes).sort((x,y)=>x.at-y.at);
    for(let i=1;i<notes.length;i++)if(notes[i].at-notes[i-1].at>.035)h[Math.max(0,Math.min(24,12+notes[i].pitch-notes[i-1].pitch))]++;const sum=h.reduce((s,v)=>s+v);return sum?h.map(v=>v/sum):null;};
    const x=hist(a),y=hist(b);return x&&y?x.reduce((s,v,i)=>s+Math.min(v,y[i]),0):null;};
  let hits=0,count=0;for(let i=0;i<64;i++){const f=(i+.5)/64,ca=a.chords.find(c=>c.at<=f*a.duration&&c.end>f*a.duration),cb=b.chords.find(c=>c.at<=f*b.duration&&c.end>f*b.duration);
    if(ca&&cb){count++;if(ca.root===cb.root&&ca.minor===cb.minor)hits++;}}
  return {bpmDelta:Math.round((b.bpm-a.bpm)*10)/10,sameKey:a.key===b.key&&a.scale===b.scale,chords:count?hits/count:null,leadIntervals:overlap('lead'),bassIntervals:overlap('bass')};
}
