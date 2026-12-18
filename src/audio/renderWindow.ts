/* Hublot_Cheung */
import type { Clip, Project } from '../core/schema';

/** 离线导出的窗口包含预滚；从原时间轴保留跨窗口音符、采样偏移和自动化。 */
export function renderWindow(project: Project, from: number, to: number): Project {
  return {
    ...project, lengthBeats: to-from,
    tracks: project.tracks.map(track=>({...track, clips:track.clips.flatMap((clip): Clip[]=>{
      const start=Math.max(from,clip.startBeat), end=Math.min(to,clip.startBeat+clip.lengthBeats);
      if(end<=start)return [];
      const skip=start-clip.startBeat, head={startBeat:start-from,lengthBeats:end-start};
      if(clip.kind==='audio')return [{...clip,...head,offsetBeat:clip.offsetBeat+skip,
        fadeInBeats:Math.max(0,clip.fadeInBeats-skip),
        fadeOutBeats:Math.max(0,clip.fadeOutBeats-(clip.startBeat+clip.lengthBeats-end))}];
      return [{...clip,...head,notes:clip.notes.flatMap(note=>{
        const a=Math.max(skip,note.startBeat), b=Math.min(end-clip.startBeat,note.startBeat+note.durationBeats);
        return b>a?[{...note,startBeat:a-skip,durationBeats:b-a}]:[];
      })}];
    })})),
    automation: project.automation.map(lane=>{
      const points=[...lane.points].sort((a,b)=>a.beat-b.beat);
      if(!points.length)return lane;
      const at=(beat:number)=>{
        const i=points.findIndex(p=>p.beat>=beat);
        if(i<0)return points[points.length-1].value;
        if(i===0)return points[0].value;
        const a=points[i-1],b=points[i];return a.value+(b.value-a.value)*(beat-a.beat)/(b.beat-a.beat);
      };
      return {...lane,points:[{beat:0,value:at(from)},...points.filter(p=>p.beat>from&&p.beat<to).map(p=>({...p,beat:p.beat-from})),{beat:to-from,value:at(to)}]};
    }),
  };
}
