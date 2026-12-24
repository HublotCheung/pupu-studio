/* Hublot_Cheung · Original, score-aligned listening exercise. Rebuild with node scripts/make-listening-demo.mjs. */
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const require=createRequire(import.meta.url),{Midi}=require('@tonejs/midi');
const sr=22050,bpm=120,beat=60/bpm,pcm=new Float32Array(sr*16),midi=new Midi();
midi.name='Pupu Cadence · Hublot_Cheung';midi.header.setTempo(bpm);midi.header.timeSignatures=[{ticks:0,timeSignature:[4,4]}];midi.header.meta=[{ticks:0,type:'copyrightNotice',text:'Hublot_Cheung'}];
const parts=['Keys','Bass','Melody','Drums'].map((name,i)=>{const t=midi.addTrack();t.name=name;t.channel=i===3?9:i;t.instrument.number=[0,33,73,0][i];return t;});
function note(part,pitch,at,len,level){parts[part].addNote({midi:pitch,time:at,duration:len,velocity:level});const freq=440*2**((pitch-69)/12);
  for(let i=0;i<Math.floor(len*sr);i++){const t=i/sr,j=Math.round(at*sr)+i;if(j>=pcm.length)break;pcm[j]+=level*Math.min(1,t/.008,(len-t)/.045)*Math.exp(-t*(part===0?1.4:.55))*(Math.sin(2*Math.PI*freq*t)+.16*Math.sin(4*Math.PI*freq*t));}}
const chord=[[60,64,67],[65,69,72],[67,71,74],[60,64,67]],melody=[72,76,79,76,77,81,84,81,79,83,86,83,84,79,76,72];
for(let b=0;b<8;b++){const c=chord[b%4],at=b*2,level=b>=4?1:.55;c.forEach(n=>note(0,n,at,1.88,.085*level));note(1,c[0]-24,at,.88,.17*level);note(1,c[0]-24,at+1,.85,.16*level);
  for(let j=0;j<4;j++){note(2,melody[(b*4+j)%16],at+j*beat+.05,.36,.18*level);parts[3].addNote({midi:36,time:at+j*beat,duration:.12,velocity:.9});
    for(let i=0;i<sr*.13;i++){const t=i/sr;pcm[Math.round((at+j*beat)*sr)+i]+=.7*Math.exp(-32*t)*Math.sin(2*Math.PI*(53*t+.6*(1-Math.exp(-35*t))));}}}
const info=Buffer.from('Hublot_Cheung\0'),n=pcm.byteLength/2,buf=Buffer.alloc(44+n+20+info.length+(info.length%2));
buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(sr,24);buf.writeUInt32LE(sr*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n,40);pcm.forEach((x,i)=>buf.writeInt16LE(Math.round(Math.min(1,Math.max(-1,x))*27000),44+i*2));
const off=44+n;buf.write('LIST',off);buf.writeUInt32LE(buf.length-off-8,off+4);buf.write('INFOIART',off+8);buf.writeUInt32LE(info.length,off+16);info.copy(buf,off+20);
mkdirSync('public/examples',{recursive:true});writeFileSync('public/examples/reference-cadence.wav',buf);writeFileSync('public/examples/reference-cadence.mid',midi.toArray());
