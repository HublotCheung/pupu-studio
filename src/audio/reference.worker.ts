/* Hublot_Cheung */
import {analyzePcm,type EventNote} from './referenceAnalysis';
import {assignPolyphonic} from './referenceScore';
import {pitchedLine,melodyMap} from './pitchedLine';
import {independentNotes} from './overtoneFilter';
self.onmessage=async(e:MessageEvent<{pcm:Float32Array;name:string;deep:boolean;transcribe?:'melody'|'auto';model:string}>)=>{
  try{const {pcm,name,deep,model,transcribe}=e.data,progress=(n:number)=>self.postMessage({progress:n});
    const map=analyzePcm(pcm,22050,name,v=>progress(v*(deep||transcribe ? .10:1)));
    if(transcribe&&!deep){
      const solo=pitchedLine(pcm,22050,v=>progress(.10+.08*v));
      if(solo.solo){self.postMessage({map:melodyMap({...map,source:'periodicity'},solo.notes)});return;}
    }
    if(!deep&&!transcribe){self.postMessage({map});return;}
    const [{BasicPitch,outputToNotesPoly,noteFramesToTime},tf]=await Promise.all([import('@spotify/basic-pitch'),import('@tensorflow/tfjs')]);
    await tf.setBackend('cpu');await tf.ready();const engine=new BasicPitch(model);await engine.model;
    const notes:EventNote[]=[],sr=22050,step=sr*10,halo=Math.round(sr*.45);let lastProgress=-1;
    for(let start=0;start<pcm.length;start+=step){const a=Math.max(0,start-halo),end=Math.min(pcm.length,start+step),b=Math.min(pcm.length,end+halo);
      const frames:number[][]=[],onsets:number[][]=[];tf.engine().startScope();
      try{await engine.evaluateModel(pcm.subarray(a,b),(f,o)=>{frames.push(...f);onsets.push(...o);},v=>{const pct=Math.floor(18+81*(start+v*(end-start))/pcm.length);if(pct!==lastProgress){progress(pct/100);lastProgress=pct;}});
        for(const n of noteFramesToTime(outputToNotesPoly(frames,onsets,.48,.29,6,true,null,null,true))){const at=n.startTimeSeconds+a/sr,tail=Math.min(b/sr,at+n.durationSeconds);
          if(tail<=start/sr||at>=end/sr)continue;
          const cut=Math.max(at,start/sr),stop=Math.min(tail,end/sr);
          if(cut===start/sr&&start>0){const prev=notes.slice(-100).reverse().find(x=>x.pitch===n.pitchMidi&&Math.abs(x.at+x.len-cut)<.035);if(prev){prev.len=stop-prev.at;continue;}}
          if(stop>cut)notes.push({pitch:n.pitchMidi,at:cut,len:stop-cut,velocity:Math.max(.1,Math.min(1,n.amplitude))});
        }
      }finally{tf.engine().endScope();}
    }
    (await engine.model).dispose();const poly=assignPolyphonic(map,transcribe?independentNotes(notes,pcm,22050):notes);
    if(transcribe)poly.parts=poly.parts.filter(p=>p.role!=='drums');
    self.postMessage({map:transcribe==='melody'?melodyMap(poly):poly});
  }catch(err){self.postMessage({error:err instanceof Error?err.message:'music.failed'});}
};
