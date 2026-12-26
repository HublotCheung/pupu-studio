/* Hublot_Cheung */
import {createProvider} from './providers';
import {runAgentTurn} from './runner';
import {providerSetupIssue} from './providerPresets';
import type {ProviderConfig,ChatRequest} from './types';
import type {Locale} from '../i18n';
import {createEmptyProject} from '../core/templates';
import {executeTool} from './tools';
import {withMelody} from '../core/studioEdits';
import type {Brief} from '../core/takes';
import type {MidiClip,Project} from '../core/schema';
import {keyToPitchClass,NOTE_NAMES,scalePitchClasses} from '../core/theory';
import {depthKey,type Depth} from './capabilities';
import {dressTake,type SoundProfile} from '../core/soundProfile';
import type {ScoreChoices} from '../core/composition';
import {parseSheet,auditSheet} from './productionSheet';

export function melodyKey(clip:MidiClip){
  const pc=Array(12).fill(0) as number[];for(const n of clip.notes)if(typeof n.pitch==='number')pc[n.pitch%12]+=n.durationBeats*n.velocity;
  let best=-Infinity,out={key:'C',scale:'major' as 'major'|'minor'};
  for(const key of NOTE_NAMES)for(const scale of ['major','minor'] as const){
    const root=keyToPitchClass(key),inside=scalePitchClasses(root,scale);
    const score=pc.reduce((acc,v,i)=>acc+v*(inside.includes(i)?1:-2),0)+.16*pc[root]+.08*pc[(root+7)%12];
    if(score>best){best=score;out={key,scale};}
  }return out;
}
export async function composeTake(brief:Brief,variant:number,seed:number,title:string,locale:Locale,config:ProviderConfig|undefined,signal:AbortSignal,melody?:MidiClip,depths:Record<string,Depth>={},profile?:SoundProfile,onLocalFallback?:()=>void,choices:ScoreChoices={},progress?:ChatRequest['progress']):Promise<Project>{
  let p=createEmptyProject(title,brief.bpm);
  const form=parseSheet(brief.text);if(form){brief={...brief,bars:form.reduce((s,r)=>s+r.bars,0)};choices={...choices,form};}
  const tonal=/\b([A-G][#b]?)\s*(major|minor|大[调調]|小[调調])/i.exec(brief.text);
  const tonality=tonal?{key:tonal[1][0].toUpperCase()+tonal[1].slice(1),scale:/major|大/i.test(tonal[2])?'major':'minor'}:melody?melodyKey(melody):profile?{key:profile.key,scale:profile.scale}:{};
  signal.throwIfAborted();
  if(!config||config.provider==='quick'){
    const r=executeTool('generate_arrangement',{style:brief.style,bars:brief.bars,seed,useAssets:true,mood:brief.text,...tonality,...choices},p);
    if(!r.result.ok)throw Error('desk.noResult');p={...r.project,bpm:brief.bpm};
    const lead=p.tracks.find(t=>t.name==='Lead');if(lead&&/soft|quiet|sparse|安静|安靜|轻柔|輕柔/i.test(brief.text))lead.volume*=.74;
    if(/mix|混音/i.test(brief.text))p=executeTool('suggest_mix',{apply:true},p).project;
  }else{
    if(providerSetupIssue(config))throw Error('setup.configure');
    const ref=melody?`Reference key estimate: ${JSON.stringify(tonality)}. The user's MIDI lead will be preserved; write accompaniment.`:'';
    const prompt=`Create a new ${brief.style} arrangement, ${brief.bars} bars at ${brief.bpm} BPM. ${brief.text}\n${ref}\nKey guidance: ${JSON.stringify(tonality)}. Take ${variant+1}; seed ${seed}; ${['establish the main hook','change the syncopation and lead contour','sparser response and alternate percussion'][variant%3]}.`;
    const r=await runAgentTurn({project:p,userText:prompt,provider:createProvider(config),locale,depth:depths[depthKey(config)],history:[],signal,scoreChoices:choices,progress});
    if(r.steps.some(s=>s.kind==='fallback'))onLocalFallback?.();
    signal.throwIfAborted();if(!r.complete||!r.changed)throw Error(r.changed?'orbit.takeRejected':'desk.noResult');p=r.draft;
  }
  if(!p.tracks.some(t=>t.clips.some(c=>c.kind==='audio'||c.notes.length)))throw Error('desk.noResult');
  if(form&&auditSheet(p,form).length)throw Error('orbit.takeRejected');
  if(profile)p=dressTake(p,profile);
  return melody?withMelody(p,melody,'MIDI · Lead'):p;
}
