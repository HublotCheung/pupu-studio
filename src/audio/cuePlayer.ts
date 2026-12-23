/* Hublot_Cheung */
import {create} from 'zustand';
import {renderWindow} from './renderWindow';
import {renderProject,stopPlayback} from './engine';
import {encodeWav} from './wav';
import {useAppStore} from '../store/useAppStore';
import type {Project} from '../core/schema';
export const useCue=create<{id:string;loading:boolean}>(()=>({id:'',loading:false}));
let audio:HTMLAudioElement|undefined,url='',generation=0;
export function stopCue(){generation++;if(audio){audio.onended=null;audio.pause();audio=undefined;}if(url)URL.revokeObjectURL(url);url='';useCue.setState({id:'',loading:false});}
/** 同一试听通道；切换候选或取消时忽略尚未结束的离线渲染。 */
export async function auditionProject(id:string,p:Project,maxBeats=16){
  const same=useCue.getState().id===id;stopCue();if(same)return;
  if(useAppStore.getState().isPlaying){stopPlayback();useAppStore.getState().setPlaying(false);useAppStore.getState().setPositionBeats(0);}
  const token=generation;useCue.setState({id,loading:true});
  try{
    const excerpt=renderWindow(p,0,Math.min(p.lengthBeats,maxBeats));
    const pcm=await renderProject(excerpt,{sampleRate:32000});
    if(token!==generation)return;
    url=URL.createObjectURL(encodeWav(pcm));audio=new Audio(url);audio.onended=stopCue;
    await audio.play();if(token===generation)useCue.setState({loading:false});
  }catch(e){if(token===generation){stopCue();throw e;}}
}
