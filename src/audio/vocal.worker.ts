/* Hublot_Cheung */
import {init,sing,encodeWav,type VocalScore} from 'klatt-lf-synth/wasm';
import wasmUrl from 'klatt-lf-synth/klatt_lf_synth.wasm?url';
self.onmessage=async({data}:{data:{score:VocalScore}})=>{
  try{await init(wasmUrl);self.postMessage({phase:'render'});
    const r=sing(data.score,{sampleRate:24000,clearNoiseFloor:true}),wav=encodeWav(r.pcm,{sampleRate:r.sampleRate,bitDepth:16});
    const labels=r.groundTruth.syllables.filter(s=>!s.isRest).map(s=>({phonetic:s.phonetic,at:s.beatTime,pitch:s.midi}));
    self.postMessage({wav:wav.buffer,rate:r.sampleRate,duration:r.pcm.length/r.sampleRate,labels},{transfer:[wav.buffer as ArrayBuffer]});
  }catch{self.postMessage({error:'sing.failed'});}
};
