/* Hublot_Cheung · 原创示范曲《Daybreak Arcade / 晴日街机》 */
import { makeId } from './id';
import { createAudioClip, createEffectSlot, createMidiClip } from './project';
import { PROJECT_VERSION, type Note, type Project, type Section, type Track } from './schema';

const BPM = 124;
const form: [Section['name'], number][] = [
  ['intro', 8], ['verse', 16], ['chorus', 16], ['verse', 16],
  ['chorus', 16], ['bridge', 8], ['chorus', 24], ['outro', 8],
];
// Dmaj9, Bm7, Gmaj9, A6：上声部保留共同音，低音单独行进。
const harmony = [
  { bass: 38, keys: [62, 66, 69, 76] }, { bass: 35, keys: [62, 66, 69, 71] },
  { bass: 31, keys: [62, 66, 69, 71] }, { bass: 33, keys: [61, 64, 66, 69] },
];
const hooks = [
  [78, 81, 83, 81, 78], [78, 76, 74, 73, 74],
  [78, 79, 83, 81, 78], [76, 73, 69, 73, 76],
];
const mkTrack = (name: string, kind: Track['kind'], device: string, preset: string, volume: number,
  pan: number, params: NonNullable<Track['instrument']['params']> = {}): Track => ({
  id: makeId('trk'), name, kind, instrument: {device, preset, params}, volume, pan,
  inserts: [], sends: [], mute: false, solo: false, clips: [],
});

export function createDaybreak(): Project {
  const drums = mkTrack('01 · House kit', 'drum', 'drum.sampler', 'builtin:house-kit', .61, 0, {kit:'house-essentials:drumkit_house_01'});
  const hands = mkTrack('02 · Hand percussion', 'drum', 'drum.sampler', 'builtin:synth-kit', .32, -.24, {kit:'world-essentials:drumkit_world_02'});
  const bass = mkTrack('03 · Velvet bass', 'instrument', 'synth.subtractive', 'starter-core:preset_velvet_bass', .42, 0);
  const keys = mkTrack('04 · Sunlit EP', 'instrument', 'sampler.multi', 'starter-core:preset_studio_ep', .41, -.16, {instrumentId:'starter-core:inst_ep_warm'});
  const lead = mkTrack('05 · Arcade bells', 'instrument', 'synth.fm', 'starter-core:preset_fm_bell_keys', .32, .12);
  const pad = mkTrack('06 · Ribbon pad', 'instrument', 'synth.subtractive', 'synthwave-essentials:preset_synthwave_pad_01', .16, -.06);
  const reply = mkTrack('07 · Pluck answers', 'instrument','synth.subtractive','starter-core:preset_arp_pluck', .22, .29);
  const loops = mkTrack('08 · Breakbeat cuts', 'audio', 'drum.sampler', 'builtin:synth-kit', .25, -.08);
  const fx = mkTrack('09 · Air & impacts', 'audio', 'drum.sampler', 'builtin:synth-kit', .33, .1);
  const voices = [drums, hands, bass, keys, lead, pad, reply];
  const bus = {id: makeId('bus'), name:'Arcade echo', volume:.48, pan:.14, inserts:[createEffectSlot('fx.delay', {wet:1, feedback:.22, delayTime:.36})]};
  lead.sends = [{busId:bus.id, level:.17}]; reply.sends = [{busId:bus.id, level:.23}];
  const sections: Section[] = [];
  let start = 0;
  for (const [sectionIndex, [name, bars]] of form.entries()) {
    sections.push({id:makeId('sec'), name, startBeat:start*4, lengthBeats:bars*4});
    const hook = name==='chorus', bridge = name==='bridge', intro = name==='intro', outro = name==='outro';
    if (sectionIndex) {
      fx.clips.push(createAudioClip('sfx-transitions:sfx_sfx_riser_01',start*4-2,2,{gain:.52,fadeInBeats:.3}));
      fx.clips.push(createAudioClip(hook?'cinematic-essentials:cinematic_sfx_impact_01':'sfx-transitions:sfx_sfx_downlifter_01',start*4,3,{gain:.48,fadeOutBeats:.8}));
    }
    for (let b=0;b<bars;b+=4) {
      const lines: Note[][]=voices.map(()=>[]);
      for(let j=0;j<4;j++){
        const bar=b+j, final=outro && bar===bars-1;
        const degree=final ? 0 : (bridge?[1,1,2,3]:sectionIndex===3?[2,0,1,3]:[0,1,2,3])[j];
        const chord=harmony[degree];
        const add=(v:number, beat:number, pitch:Note['pitch'], dur:number, vel:number)=>{
          lines[v].push({id:makeId('n'),pitch,startBeat:j*4+beat,durationBeats:Math.min(dur,4-beat),velocity:vel});
        };
        if(final) {
          add(0,0,'kick',.25,.84); add(2,0,38,2.6,.81);
          chord.keys.forEach(p=>add(3,0,p,3.5,.69)); add(4,0,86,2.8,.64); continue;
        }
        const sparse = bridge || (outro && bar>=4);
        for(const beat of sparse?[0,2.5]:[0,1,2,3]) add(0,beat,'kick',.22,beat===0?.91:.76);
        if(!intro || bar>=2) for(const beat of sparse?[2]:[1,3]) add(0,beat+.018,'clap',.24,.7);
        for(let k=0;k<8;k++) add(0,k/2+(k%2)*.026,'hat',.12,k%2?.39:.55);
        if(hook || (!intro && bar%4===3)) {
          [0,.75,1.5,2.75,3.5].forEach((t,k)=>add(1,t+.024,k%2?'tom':'perc',.19,.46+k*.045));
          if(bar%8===7) [3,3.25,3.5,3.75].forEach((t,k)=>add(0,t,'snare',.12,.38+k*.12));
        }
        if(!intro || bar>=2){
          const pattern = sparse ? [[0,0,1.4],[2.5,7,.65]] : [[0,0,.68],[.75,12,.21],[1.5,7,.4],[2,0,.62],[2.75,12,.23],[3.5,7,.38]];
          pattern.forEach(([t,d,l])=>add(2,t,chord.bass+d,l,.8));
        }
        for(const beat of sparse?[0,2.5]:[.5,1.5,2.75,3.5])
          chord.keys.slice(bridge?1:0).forEach((p,k)=>add(3,beat+k*.012,p,sparse?.93:.29,.57+k*.055));
        if(hook || bridge || (intro && bar<4))
          chord.keys.slice(0,3).forEach((p,k)=>add(5,k*.025,p-12,3.82,.52));
        if(hook || (!intro && !outro && bar%4<2) || (intro && bar>=4) || (outro && bar<4)){
          const phrase=hooks[degree];
          const times=bridge?[0,1.5,3]:hook?[0,.75,1.5,2.5,3.25]:[.5,1.25,2.5];
          times.forEach((t,k)=>add(4,t,phrase[k]+(bridge?-12:0),k===times.length-1?.68:.38,.69+(k%2)*.1));
        }
        if((sectionIndex===3 || hook) && (j%2===1 || (sectionIndex===6 && b>=16))) {
          [1.75,2.25,3.25,3.75].forEach((t,k)=>add(6,t,chord.keys[(3-k)%4]+12,.18,.56+k*.045));
        }
      }
      voices.forEach((track,i)=>{if(lines[i].length) track.clips.push(createMidiClip((start+b)*4,16,lines[i]));});
    }
    if(hook) loops.clips.push(createAudioClip('house-essentials:house_loop_drums_02',(start+bars-4)*4,16,{loop:true,gain:.52,fadeOutBeats:.5}));
    start+=bars;
  }
  return {
    id:makeId('proj'),version:PROJECT_VERSION,name:'Daybreak Arcade · 晴日街机',bpm:BPM,key:'D',scale:'major',
    timeSignature:[4,4],lengthBeats:start*4,sections,tracks:[...voices,loops,fx],buses:[bus],
    automation:[{id:makeId('auto'),target:{trackId:pad.id,param:'filter'},points:[
      {beat:0,value:.54},{beat:32,value:.87},{beat:288,value:.62},{beat:320,value:.92},{beat:start*4-1,value:.58}]}],
    master:{volume:.78,inserts:[]},usedPacks:['starter-core','house-essentials','world-essentials','synthwave-essentials','sfx-transitions','cinematic-essentials'],
  };
}
