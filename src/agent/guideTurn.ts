/* Hublot_Cheung */
import type {RunnerInput,RunnerOutput} from './runner';
import {attachedLyrics,guideRequest,makePerformance} from './performance';
import {produceReference} from './referenceProducer';
import {chooseVoiceLane,cueLyrics,planGuide,snapshotVoiceSource} from '../audio/vocalScore';
import {renderGuide} from '../audio/vocalTakes';
import {renderWindow} from '../audio/renderWindow';
import {clipMention} from './referenceInput';
import {translate} from '../i18n';
import type {RunStep} from './types';
export async function runGuide(input:RunnerInput):Promise<RunnerOutput>{
  const {project,locale,userText,signal}=input,req=guideRequest(userText),t=(s:string)=>translate(locale,s),steps:RunStep[]=[];
  const step=(detail:string)=>{const s:RunStep={kind:'tool',detail};steps.push(s);input.onStep?.(s);};
  const result:RunnerOutput={draft:project,changed:false,complete:false,toolLog:[],steps,diff:[],finalText:''};
  try{
    let source=input.guideDraft??project;const sel=input.selection;
    if(input.musicReference){source={...produceReference(input.musicReference,'melody',0),id:project.id};
      const shift=(input.guideOffsetSec??0)*source.bpm/60;if(shift)source={...source,lengthBeats:source.lengthBeats+shift,tracks:source.tracks.map(tr=>({...tr,clips:tr.clips.map(c=>({...c,startBeat:c.startBeat+shift}))}))};
    }else if(input.referenceAction){throw Error('music.needReference');}
    else if(clipMention(req.command)){const tr=project.tracks.find(row=>row.id===sel?.trackId),clip=tr?.clips.find(c=>c.id===sel?.clipId);
      if(!tr||!clip||clip.kind!=='midi')throw Error('music.selectClip');const from=clip.startBeat+(sel?.from??0),end=clip.startBeat+(sel?.to??clip.lengthBeats);
      const part=renderWindow({...project,tracks:[{...tr,clips:[clip]}]},from,end);
      source={...part,lengthBeats:end,tracks:part.tracks.map(tr=>({...tr,clips:tr.clips.map(c=>({...c,startBeat:from+c.startBeat}))})),cues:project.cues?.filter(c=>c.beat>=from&&c.beat<end)};
    }
    const item=makePerformance(source,req.command),src=snapshotVoiceSource(item);
    const matched=src.lanes.filter(l=>req.command.toLowerCase().includes(l.name.toLowerCase())),selected=project.tracks.find(tr=>tr.id===input.guideTrackId)?.name;
    const preferred=matched.length===1?matched[0].id:/[选選]中|所[选選]|selected/i.test(req.command)?selected:undefined;
    const lane=chooseVoiceLane(src.lanes,preferred)??src.lanes.find(l=>l.name===selected),lyrics=req.lyrics??attachedLyrics(input.attachments??[],req.command)??(/(?:已有|现有|現有|工程|当前|目前)(?:的)?歌[词詞]|(?:current|project|existing) lyrics/i.test(req.command)?cueLyrics(src):''),upper=/最高音|最高聲部|最高声部|highest (?:voice|note)|upper voice/i.test(req.command);
    item.guide={lyrics,upper,lane:lane?.id,anchor:input.musicReference?'seconds':'project'};result.performance=item;
    if(!lane)throw Error(src.lanes.length?'sing.chooseLane':'sing.noLane');if(!lyrics.trim())throw Error('sing.needLyrics');
    const voice=/男声|男聲|\bmale\b/i.test(req.command)?'male_bright':'female_warm';
    const plan=planGuide(src,lane,lyrics,{upper,voice});step(t('sing.mapped')+' · '+lane.name+' · '+plan.rows.length);
    const take=await renderGuide(plan,project.id,lane.name+' · '+t('sing.guide'),item.guide.anchor,signal??new AbortController().signal,k=>step(t(k)));
    item.guide.take=take;result.complete=true;result.toolLog.push('render_vocal_guide · '+plan.rows.length+' notes');
    result.finalText=translate(locale,'sing.receipt',{lane:lane.name,count:plan.rows.length,sec:take.duration.toFixed(2)});return result;
  }catch(e){signal?.throwIfAborted();result.finalText=t(e instanceof Error&&/^(sing|music)\./.test(e.message)?e.message:'sing.failed');return result;}
}
