/* Hublot_Cheung */
import type {RunStep} from '../agent/types';
import {useI18n} from '../i18n/useI18n';
const labels:Record<string,string>={generate_arrangement:'arrangeStep',generate_drum_pattern:'drumsStep',generate_bassline:'bassStep',generate_chord_progression:'chordsStep',generate_melody:'melodyStep',write_phrase:'notesStep',suggest_mix:'mixStep',update_project:'projectStep',read_reference:'readStep',search_assets:'searchStep'};
export function CreativeProcess({steps,live=false}:{steps:RunStep[];live?:boolean}){
  const {t}=useI18n();
  const name=(id:string)=>id==='shape_section_part'?t('orbit.shape'):labels[id]?t('chat.'+labels[id]):id;
  const list=<ol className="process-list">{steps.map((s,i)=><li key={i} data-phase={s.kind}>
    <b>{t('chat.step_'+s.kind)}</b>{s.kind==='brief'&&<span>{s.detail}</span>}{s.kind==='plan'&&<span>{s.detail?.split(', ').map(name).join(' → ')}</span>}
    {s.kind==='tool'&&<span>{s.ok?'✓':'!'} {s.detail?.split(' · ').slice(1).join(' · ')}</span>}
    {s.kind==='verify'&&<span>{t('chat.changeCount',{count:s.detail??'0'})}</span>}
  </li>)}</ol>;
  return live?<div className="process-live" aria-live="polite">{list}</div>:<details className="process-history"><summary>{t('chat.process')}</summary>{list}</details>;
}
