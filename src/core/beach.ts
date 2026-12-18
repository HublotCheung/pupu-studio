/* Hublot_Cheung · 原创示范曲《盐风明信片》 */
import { makeId } from './id';
import { createAudioClip,createEffectSlot,createMidiClip } from './project';
import { PROJECT_VERSION,type Project,type Track,type Section,type Note } from './schema';

export const COAST=['shorebreak','backwash','seafoam','sea-breeze','palm-fronds','sand-steps','boardwalk','deck-knock','gull','tern','shell-chimes','glass-buoy','sailcloth','rigging','bubbles','waterdrops','paddle','sand-shaker','beach-ball','harbour-bell'];
const form:[Section['name'],number][]=[['intro',8],['verse',16],['chorus',16],['bridge',8],['verse',8],['chorus',16],['outro',8]];
const C='starter-core:';
// 音色分别设计包络、频谱与声像；旋律与伴奏用不同的进退场和切分，不堆叠齐奏。
type Voice=[string,string,string,number,number,Record<string,string|number>?];
const voices:Voice[]=[
  ['Surf kit','drum.sampler','builtin:house-kit',.49,0,{kit:'house-essentials:drumkit_house_02'}],
  ['Island congas','drum.sampler','builtin:synth-kit',.32,-.27,{kit:'world-essentials:drumkit_world_01'}],
  ['Round bass','synth.subtractive',C+'preset_velvet_bass',.40,0,{cutoff:1000,release:.13}],
  ['Saltwater Rhodes','sampler.multi',C+'preset_ep_warm',.31,-.21,{instrumentId:C+'inst_ep_warm'}],
  ['Nylon uke · synth','synth.subtractive',C+'preset_dust_pluck',.25,.32,{osc1:'triangle',attack:.003,decay:.12,sustain:.05,release:.07,cutoff:2800}],
  ['Steel pan · FM','synth.fm',C+'preset_fm_pluck',.31,.08,{harmonicity:2.01,modulationIndex:2.7,decay:.26,sustain:.12}],
  ['Wood marimba · FM','synth.fm',C+'preset_fm_bell_keys',.23,-.32,{harmonicity:3.97,modulationIndex:.9,attack:.001,decay:.19,sustain:.01,release:.12}],
  ['Sea flute · synth','synth.subtractive',C+'preset_air_lead',.23,.2,{osc1:'sine',attack:.066,cutoff:1950,release:.24}],
  ['Muted brass · FM','synth.fm',C+'preset_fm_brass_lead',.17,-.16,{attack:.033,release:.16}],
  ['Reed organ','synth.subtractive',C+'preset_stab_keys',.15,.14,{osc1:'square',cutoff:1130,attack:.022,release:.10}],
  ['String wash','synth.subtractive',C+'preset_dream_pad',.14,-.06,{osc1:'saw',cutoff:1250,attack:.52,release:.8}],
  ['Glass vibraphone','synth.fm',C+'preset_fm_glass',.19,.37,{harmonicity:1.99,decay:.7,sustain:.04,release:.49}],
];
function track([name,device,preset,volume,pan,params]:Voice,kind:Track['kind']):Track{return {id:makeId('trk'),name,kind,instrument:{device,preset,params},inserts:[],sends:[],volume,pan,mute:false,solo:false,clips:[]};}
// G6/9 • Em7 • Cmaj9 • D6；桥段经过 Am7 和 Bm7 再回到属和弦。
const chords=[[43,59,62,64,69],[40,55,59,62,66],[36,55,59,62,64],[38,57,62,66,71],[33,55,60,64,67],[35,57,62,66,69]];
const phrase=[[74,76,79,81,79],[78,76,74,71,74],[76,79,83,81,79],[78,74,69,71,74]];
export function createBeach():Project{
  const tracks=voices.map((v,i)=>track(v,i<2?'drum':'instrument'));
  const foley=track(['Beach · field colours','synth.subtractive','builtin:warm-keys',.46,-.13],'audio');
  const breaks=track(['Beach · drum loops','synth.subtractive','builtin:warm-keys',.18,.12],'audio');
  const sections:Section[]=[];let bar=0,scene=0;
  for(const [name,count] of form){
    sections.push({id:makeId('sec'),name,startBeat:bar*4,lengthBeats:count*4});
    const hook=name==='chorus',intro=name==='intro',bridge=name==='bridge',outro=name==='outro';
    for(let g=0;g<count;g+=4){
      const lines=tracks.map(():Note[]=>[]);
      for(let j=0;j<4;j++){
        const n=g+j,abs=bar+n,ending=abs===79,idx=ending?0:bridge?[4,5,2,3][j]:j;
        const [root,...ch]=chords[idx],alt=scene===4||scene===5;
        const note=(v:number,p:number|string,time:number,len:number,vel:number)=>lines[v].push({id:makeId('n'),pitch:p,startBeat:j*4+time,durationBeats:Math.min(len,4-time),velocity:vel});
        if(ending){note(2,43,0,2.6,.72);ch.forEach(p=>note(3,p,0,3.6,.54));note(5,79,0,1.4,.65);note(11,86,1.5,1.5,.42);continue;}
        const stripped=bridge||outro&&n>=4;
        if(!intro||n>=2){(stripped?[0,2.5]:[0,1.75,2.5]).forEach(t=>note(0,'kick',t,.19,.85));[1,3].forEach(t=>note(0,'clap',t+.016,.17,.58));}
        if(!stripped)for(let k=0;k<8;k++)note(0,k%4===3?'openhat':'hat',k*.5+(k%2)*.018,.13,k%2?.43:.54);
        if(hook||bridge||n%2===1)[.25,1.5,2.25,3.5].forEach((t,k)=>note(1,k%2?'tom':'perc',t,.17,.46+k*.04));
        if(!intro||n>=2)(stripped?[0,2.5]:[0,.75,1.5,2.75,3.5]).forEach((t,k)=>note(2,root+([0,7,12,0,7][k]),t,k===0?.62:.30,.77));
        if(!hook||j%2===0)[0,2.5].forEach(t=>ch.forEach((p,k)=>note(3,p,t+.012*k,.76,.48+k*.02)));
        if(!bridge)[.5,1.5,3.25].forEach(t=>ch.slice(0,3).forEach((p,k)=>note(4,p+12,t+.017*k,.18,.55)));
        if(hook||intro&&n>=4||scene===1&&j<2){
          const h=phrase[j];[0,.75,1.25,2.5,3.25].forEach((t,k)=>note(5,h[k]+(alt&&j===3&&k===4?12:0),t,k===2?.77:.36,.65+k*.023));
        }
        if(!intro&&(j%2===1||bridge))[.5,1.25,2.25,3.5].forEach((t,k)=>note(6,ch[(k+j)%4]+12,t,.22,.53));
        if(bridge||scene===4||hook&&g>=8)[0,1.5,3].forEach((t,k)=>note(7,ch[(j+k)%4]+12,t,k===1?1.05:.7,.61));
        if(hook&&j%2===1)[1.75,3].forEach(t=>ch.slice(0,2).forEach(p=>note(8,p,t,.24,.54)));
        if(scene===1||scene===4||hook&&g>=8)[1.25,2.75].forEach(t=>ch.slice(1,3).forEach(p=>note(9,p,t,.35,.51)));
        if(bridge||hook||outro)ch.slice(0,3).forEach(p=>note(10,p-12,.05,3.6,.45));
        if(intro||outro||alt&&j===3)[.75,2.75].forEach((t,k)=>note(11,ch[(j+k)%4]+12,t,.75,.52));
      }
      lines.forEach((notes,i)=>{if(notes.length)tracks[i].clips.push(createMidiClip((bar+g)*4,16,notes));});
    }
    if(hook)breaks.clips.push(createAudioClip('world-essentials:world_loop_drums_02',(bar+count-4)*4,16,{loop:true,gain:.48,fadeOutBeats:.5}));
    bar+=count;scene++;
  }
  COAST.forEach((id,i)=>{const beat=i*16+(i?([0,7.5,12,14][i%4]):0);
    foley.clips.push(createAudioClip(`coast-${id}:near`,beat,Math.min(6,320-beat),{gain:i===0?.78:.46,fadeOutBeats:.26}));
    if(i%3===0)foley.clips.push(createAudioClip(`coast-${id}:far`,312-i*8,4,{gain:.30,fadeOutBeats:.5}));
  });
  const bus={id:makeId('bus'),name:'Pier echoes',volume:.43,pan:.14,inserts:[createEffectSlot('fx.delay',{delayTime:.395,feedback:.23,wet:1})]};
  tracks[5].sends=[{busId:bus.id,level:.13}];tracks[7].sends=[{busId:bus.id,level:.19}];
  return {id:makeId('proj'),name:'Saltwater Postcard · 盐风明信片',version:PROJECT_VERSION,bpm:114,key:'G',scale:'major',timeSignature:[4,4],lengthBeats:320,tracks:[...tracks,breaks,foley],sections,buses:[bus],master:{volume:.82,inserts:[]},automation:[],usedPacks:['starter-core','house-essentials','world-essentials',...COAST.map(s=>'coast-'+s)]};
}
