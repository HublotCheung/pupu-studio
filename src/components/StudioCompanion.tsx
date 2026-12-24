/* Hublot_Cheung */
import {useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {createEmptyProject} from '../core/templates';
import {createMidiClip} from '../core/project';
import {makeId} from '../core/id';
import {auditionProject,stopCue} from '../audio/cuePlayer';
import {downloadBlob} from '../audio/wav';
import {safeFileName} from '../audio/export';
const names=['unison','third','fifth','octave'],steps=[0,4,7,12],milestones=[[-21,'art'],[-14,'pitch'],[-7,'preview'],[0,'out'],[7,'review']] as const;
function calendarDay(date:string,delta:number){const n=new Date(date+'T12:00:00Z');n.setUTCDate(n.getUTCDate()+delta);return n.toISOString().slice(0,10);}
function ics(s:string){return s.replace(/\\/g,'\\\\').replace(/[\r\n]+/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
export function StudioCompanion(){
  const {t}=useI18n(),d=(k:string)=>t('music.'+k),project=useProjectStore(s=>s.project),[date,DateSet]=useState(new Date(Date.now()+28*86400000).toISOString().slice(0,10)),[question,Q]=useState(()=>Math.floor(Math.random()*4)),[answer,A]=useState<number|null>(null),[score,S]=useState([0,0]),[error,E]=useState('');
  const counter=useRef(0);
  const listen=async()=>{try{const p=createEmptyProject('Interval',100),base=60+(counter.current%5);p.lengthBeats=4;p.tracks=[{...p.tracks[1],clips:[createMidiClip(0,4,[0,1.5].map((at,i)=>({id:makeId('note'),pitch:base+(i?steps[question]:0),startBeat:at,durationBeats:1,velocity:.7})))]}];await auditionProject('lesson:'+counter.current,p,4);}catch{E(d('failed'));}};
  const dateOK=/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date));
  return <section className="desk-card"><h2>{d('companion')}</h2><div className="tool-twins"><div><h3>{d('lesson')}</h3><p>{d('lessonHint')}</p>
    <div className="ref-actions"><button className="desk-btn" onClick={()=>void listen()}>▷ {d('listenPair')}</button>{names.map((n,i)=><button className="desk-btn" key={n} disabled={answer!=null} onClick={()=>{A(i);S(([v,h])=>[v+Number(i===question),h+1]);}}>{d(n)}</button>)}</div>
    {answer!=null&&<p role="status">{answer===question?'✓':'↺'} {d(names[question])} · {steps[question]} {d('semitones')} · {score.join('/')} <button className="desk-btn" onClick={()=>{stopCue();Q((question+1+Math.floor(Math.random()*3))%4);A(null);counter.current++;}}>{d('next')}</button></p>}</div>
    <div><h3>{d('releasePlan')}</h3><label>{d('releaseDate')}<input type="date" value={date} onChange={e=>DateSet(e.target.value)}/></label>
    {dateOK&&<><ul>{milestones.map(([offset,label])=><li key={label}>{calendarDay(date,offset)} · {d(label)}</li>)}</ul><button className="desk-btn" onClick={()=>{const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hublot_Cheung//Pupu Studio//EN','CALSCALE:GREGORIAN'];for(const [offset,label] of milestones){const day=calendarDay(date,offset).replaceAll('-','');lines.push('BEGIN:VEVENT','UID:'+makeId('release')+'@pupu.studio','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),'DTSTART;VALUE=DATE:'+day,'DTEND;VALUE=DATE:'+calendarDay(date,offset+1).replaceAll('-',''),'SUMMARY:'+ics(project.name+' · '+d(label)),'END:VEVENT');}lines.push('END:VCALENDAR');downloadBlob(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/calendar'}),safeFileName(project.name)+'.ics');}}>{d('calendar')}</button></>}</div></div>{error&&<p>{error}</p>}</section>;
}
