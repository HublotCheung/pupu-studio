/* Hublot_Cheung · An explicit, local statistical music model. No voice identity or waveform is trained. */
import {createRng} from './generators';
import {keyToPitchClass,SCALES} from './theory';
import {makeId} from './id';
import type {MusicMap} from '../audio/referenceAnalysis';
import type {ScoreChoices} from './composition';
import {z} from 'zod';
const row=z.array(z.number().finite().nonnegative()).length(7);
export const StyleGrammarSchema=z.object({id:z.string(),name:z.string().min(1).max(100),refs:z.array(z.string()).max(1024),events:z.number().int().positive(),bpm:z.number().min(40).max(240),starts:row,melody:z.array(row).length(7),harmony:z.array(row).length(7),density:z.number().nonnegative(),syncopation:z.number().min(0).max(1),accents:z.array(z.number().min(0).max(1)).length(16)});
export type StyleGrammar=z.infer<typeof StyleGrammarSchema>;
const blank=()=>Array(7).fill(0) as number[],matrix=()=>Array.from({length:7},blank);
export function learnGrammar(name:string,maps:MusicMap[]):StyleGrammar{
  const starts=blank(),melody=matrix(),harmony=matrix(),hits=new Array(16).fill(0) as number[];
  let events=0,beats=0,off=0;const tempos:number[]=[];
  for(const m of maps){const intervals=SCALES[m.scale],root=keyToPitchClass(m.key);
    const degree=(pitch:number)=>{const pc=(pitch-root+1200)%12;let best=0;for(let i=1;i<7;i++)if(Math.min(Math.abs(intervals[i]-pc),12-Math.abs(intervals[i]-pc))<Math.min(Math.abs(intervals[best]-pc),12-Math.abs(intervals[best]-pc)))best=i;return best;};
    const part=m.parts.find(p=>p.role==='lead')??m.parts.find(p=>p.role==='harmony')??m.parts.find(p=>p.role==='bass');if(!part?.notes.length)continue;
    const notes=[...part.notes].sort((a,b)=>a.at-b.at||b.pitch-a.pitch);let prev=-1,last=-1;
    for(const n of notes){if(n.at-last<.035)continue;const d=degree(n.pitch),pos=n.at*m.bpm/60,slot=(Math.round(pos*4)%16+16)%16;hits[slot]+=n.velocity;events++;if(slot%4!==0)off++;if(prev<0||n.at-last>2*60/m.bpm)starts[d]++;else melody[prev][d]++;prev=d;last=n.at;}
    let chord=-1;for(const c of m.chords){const d=degree(c.root);if(chord>=0)harmony[chord][d]++;chord=d;}
    beats+=m.duration*m.bpm/60;tempos.push(m.bpm);
  }
  if(events<4)throw Error('music.trainFew');tempos.sort((a,b)=>a-b);const max=Math.max(1,...hits);
  return StyleGrammarSchema.parse({id:makeId('grammar'),name:name.trim(),refs:maps.map(m=>m.name),events,bpm:tempos[Math.floor(tempos.length/2)],starts,melody,harmony,density:events/Math.max(1,beats),syncopation:off/events,accents:hits.map(n=>n/max)});
}
function draw(row:number[],rng:()=>number){const sum=row.reduce((s,x)=>s+x+.08,0);let n=rng()*sum;for(let i=0;i<row.length;i++){n-=row[i]+.08;if(n<=0)return i;}return row.length-1;}
export function sampleGrammar(g:StyleGrammar,seed:number):ScoreChoices{
  const rng=createRng(seed),motif=[draw(g.starts,rng)],degrees=[0];for(let i=1;i<6;i++)motif.push(draw(g.melody[motif[i-1]],rng));for(let i=1;i<4;i++)degrees.push(draw(g.harmony[degrees[i-1]],rng));
  const slots=g.accents.map((weight,i)=>({i,rank:weight*(.72+.56*rng())})).sort((a,b)=>b.rank-a.rank).slice(0,Math.max(2,Math.min(8,Math.round(g.density*4)))).map(r=>r.i/16).sort((a,b)=>a-b);
  return {motif,degrees,rhythm:slots,texture:g.density<.8?'sparse':g.density>1.6?'driving':'balanced'};
}
