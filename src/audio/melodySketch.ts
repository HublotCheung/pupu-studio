/* Hublot_Cheung */
import {createMidiClip} from '../core/project';
import {makeId} from '../core/id';
import type {Note} from '../core/schema';
/** 单音旋律草记，限定分析前 30 秒。差分函数与局部最小值筛除大部分噪声帧。 */
export function transcribeMelody(input:Float32Array,rate:number,bpm:number){
  if(rate<8000||!Number.isFinite(rate)||!Number.isFinite(bpm)||bpm<=0)throw Error('desk.emptyRange');
  const sr=8000,hop=160,window=320,limit=100,samples=new Float32Array(Math.floor(Math.min(input.length/rate,30)*sr));
  for(let i=0;i<samples.length;i++){const a=Math.floor(i*rate/sr),end=Math.min(input.length,Math.floor((i+1)*rate/sr));let sum=0;for(let j=a;j<end;j++)sum+=input[j];samples[i]=sum/Math.max(1,end-a);}
  const frames:number[]=[];
  for(let pos=0;pos+window+limit<=samples.length;pos+=hop){
    let energy=0;for(let j=0;j<window;j++)energy+=samples[pos+j]**2;
    if(energy/window<.00006){frames.push(-1);continue;}
    const dif=new Float32Array(limit+1);let sum=0;
    for(let lag=1;lag<=limit;lag++){let d=0;for(let j=0;j<window;j++)d+=(samples[pos+j]-samples[pos+j+lag])**2;sum+=d;dif[lag]=sum?d*lag/sum:1;}
    let k=9;while(k<limit&&dif[k]>.14)k++;
    if(k===limit){frames.push(-1);continue;}while(k<limit-1&&dif[k+1]<dif[k])k++;
    const a=dif[k-1],b=dif[k],c=dif[k+1],den=a-2*b+c;const lag=k+(den?Math.max(-.5,Math.min(.5,(a-c)/(2*den))):0);
    frames.push(Math.round(69+12*Math.log2(sr/(440*lag))));
  }
  const notes:Note[]=[];for(let i=0;i<frames.length;){let j=i+1;while(j<frames.length&&frames[j]===frames[i])j++;
    if(frames[i]>=0&&j-i>=4)notes.push({id:makeId('n'),pitch:frames[i],startBeat:i*hop/sr*bpm/60,durationBeats:(j-i)*hop/sr*bpm/60,velocity:.74});i=j;}
  if(!notes.length)throw Error('desk.noMelody');
  const first=notes[0].startBeat;for(const n of notes)n.startBeat-=first;
  const last=notes[notes.length-1];return createMidiClip(0,Math.max(4,Math.ceil((last.startBeat+last.durationBeats)/4)*4),notes);
}
