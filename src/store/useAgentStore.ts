/* Hublot_Cheung */
import { create } from 'zustand';
import { createProvider as buildProvider } from '../agent/providers';
import { runAgentTurn } from '../agent/runner';
import { providerSetupIssue } from '../agent/providerPresets';
import { sessionProvider } from '../core/testRoom';
import type { Attachment, ChatProvider, ProviderConfig,RunStep } from '../agent/types';
import {requestIntent} from '../agent/intent';
import { capabilities,type Depth } from '../agent/capabilities';
import { supported,isMusicFile } from '../agent/attachments';
import type { DiffEntry } from '../core/project';
import type { Project } from '../core/schema';
import { translate } from '../i18n';
import { useAppStore } from './useAppStore';
import { useProjectStore } from './useProjectStore';
import {makeId} from '../core/id';
import {readItem,writeItem} from '../core/workspaceDb';
import {useClipScope} from './useClipScope';
import {bindReference} from '../audio/musicReferences';
import {audioUrls,searchAudio,searchIntent,type AudioHit} from '../agent/onlineAudio';
import {resolveMusic,clipMention,chooseIndex} from '../agent/referenceInput';
import {computeDiff} from '../core/project';
import {QuickComposer} from '../agent/providers/quick';
import {referenceTurn} from '../agent/referenceProducer';
import {writeTurn,readTurns,recoverTurn,clearTurn,lastFocus} from '../agent/turnCheckpoint';
import {parseSheet,type Focus} from '../agent/productionSheet';
import {guideRequest,isLyricFile,localPerformance,type Performance} from '../agent/performance';
import {sameScore} from '../core/sameScore';

export interface AgentChatMessage {
  referenceId?:string;referenceMode?:'melody'|'rebuild'|'analyze'|'inspire'|'accompany';hits?:AudioHit[];referenceError?:boolean;localReference?:boolean;
  performance?:Performance;
  focus?:Focus;
  id: string;
  role: 'user' | 'assistant';
  content: string;
  diff?: DiffEntry[];
  draft?: Project;
  status?: 'pending' | 'applied' | 'discarded';
  isError?: boolean;
  toolLog?: string[];
  steps?:RunStep[];
  attachments?:Attachment[];
  model?:string;
  turn?:string;
  depth?:Depth;
  base?:Project;
}

interface Thread{id:string;title:string;messages:AgentChatMessage[];updated:number}
const fresh=():Thread=>({id:makeId('chat'),title:'',messages:[],updated:Date.now()});
const first=fresh();
export interface AgentState {
  threads:Thread[]; activeThread:string; loadingHistory:boolean;
  newThread:()=>void;selectThread:(id:string)=>void;renameThread:(id:string,title:string)=>void;deleteThread:(id:string)=>void;
  messages: AgentChatMessage[];
  busy: boolean;
  phase?:'download'|'load'|'infer';percent?:number;
  toolsDone?:number;currentTool?:string;
  liveSteps:RunStep[];
  send: (request: { prompt: string;attachments?:Attachment[];depth?:Depth;editId?:string;searchQuery?:string;online?:AudioHit;webMode?:'quick'|'browser' } | { offlineExample: true }) => Promise<void>;
  remove:(id:string,branch?:boolean)=>void;
  apply: (messageId: string) => void;
  discard: (messageId: string) => void;
  clear: () => void;
  cancel: () => void;
}

let controller: AbortController | null = null;
const snapshot=(s:AgentState)=>s.threads.map(thread=>thread.id===s.activeThread?{...thread,messages:s.messages}:thread);
export function threadTitle(t:Thread,fallback:string){return t.title||t.messages.find(m=>m.role==='user')?.content.slice(0,42)||fallback;}

function createProvider(config: ProviderConfig): ChatProvider {
  return buildProvider(config);
}

export const useAgentStore = create<AgentState>((set, get) => ({
  threads:[first],activeThread:first.id,loadingHistory:false,
  newThread(){if(get().busy||get().loadingHistory)return;const row=fresh();set({threads:[row,...snapshot(get())],activeThread:row.id,messages:[]});},
  selectThread(id){if(get().busy||get().loadingHistory)return;const threads=snapshot(get()),row=threads.find(t=>t.id===id);if(row)set({threads,activeThread:id,messages:row.messages});},
  renameThread(id,title){if(!title.trim())return;set({threads:snapshot(get()).map(t=>t.id===id?{...t,title:title.trim().slice(0,100)}:t)});},
  deleteThread(id){if(get().busy||get().loadingHistory)return;const threads=snapshot(get()).filter(t=>t.id!==id);if(!threads.length)threads.push(fresh());
    const row=threads.find(t=>t.id===get().activeThread)??threads[0];set({threads,activeThread:row.id,messages:row.messages});},
  messages: [],
  liveSteps:[],
  busy: false,

  async send(request) {
    const { locale, providerConfig: personal, preferences, setModal, showToast } = useAppStore.getState();
    const selected=sessionProvider(personal);
    const providerConfig='webMode' in request&&request.webMode&&selected===personal?{provider:request.webMode,model:request.webMode==='quick'?'Quick composer':'Qwen2.5-0.5B',baseUrl:'',apiKey:''}:selected;
    const demo = 'offlineExample' in request;
    const trimmed = demo ? translate(locale, 'ai.quick1') : request.prompt.trim();
    if (!trimmed || get().busy||get().loadingHistory) return;
    if (demo && providerConfig.provider !== 'mock') return;
    const issue = providerSetupIssue(providerConfig);
    const caps=capabilities(providerConfig),files=demo?[]:(request.attachments??[]);
    const existing=get().messages,edit=demo||!request.editId?-1:existing.findIndex(m=>m.id===request.editId&&m.role==='user'),prior=edit<0?existing:existing.slice(0,edit);
    const guide=guideRequest(trimmed),command=guide.active?guide.command:trimmed;
    const query=demo?undefined:request.searchQuery??searchIntent(command);
    const urls=audioUrls(command),hasFiles=files.some(isMusicFile),idx=chooseIndex(command),choices=prior.at(-1)?.hits;
    const hit=demo?undefined:request.online??(idx>=0?choices?.[idx]:undefined);
    const previous=prior.filter(m=>m.role==='user').at(-1);
    const follow=previous?.attachments?.some(f=>isMusicFile(f)&&(idx>=0||trimmed.toLowerCase().includes(f.name.toLowerCase())));
    const ps=useProjectStore.getState(),selectedClip=ps.project.tracks.find(tr=>tr.id===ps.selectedTrackId)?.clips.find(c=>c.id===ps.selectedClipId);
    const lyricFiles=files.some(isLyricFile),lastMusic=guide.active?[...prior].reverse().find(m=>m.role==='assistant'&&(m.referenceId||m.draft||m.performance)):undefined;
    const priorPhrase=/(?:刚才|剛才|上(?:一|个|個)版|刚转写|剛轉寫|previous (?:melody|take)|last (?:take|transcription))/i.test(command);
    const guideRef=hasFiles||urls.length>0||!!hit||clipMention(command)&&selectedClip?.kind==='audio'||/参考曲|參考曲|录音|錄音|reference recording|attached (?:recording|audio)/i.test(command)||!lyricFiles&&/附件/.test(command)||priorPhrase&&!!lastMusic?.referenceId;
    const action=demo?undefined:guide.active?(guideRef?'melody':undefined):referenceTurn(trimmed,hasFiles||!!urls.length||clipMention(trimmed)||!!previous?.attachments?.some(isMusicFile),previous?.content)??(follow?referenceTurn(previous!.content,true)??'melody':hit||choices?.length&&idx>=0||hasFiles&&trimmed===translate(locale,'chat.attachPrompt')||urls.length&&trimmed===urls[0]?'melody':undefined);
    const local=query!==undefined||!!action&&action!=='inspire'||!demo&&!action&&(!files.length||guide.active&&lyricFiles)&&localPerformance(trimmed);
    if(!local&&files.some(a=>!supported(a,caps))){showToast(translate(locale,'chat.unsupported'),'error');return;}
    if (!demo && issue&&!local) {
      if (preferences.hideModelReminder) showToast(translate(locale, `setup.${issue}`), 'info');
      else setModal('modelReminder');
      return;
    }
    const userId = makeId('msg');
    const history = prior.filter((m) => !m.isError && m.content.trim())
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content, attachments:m.attachments?.filter(a=>['text','skill','midi'].includes(a.kind)) }));
    set({
      busy: true,phase:undefined,percent:undefined,toolsDone:0,currentTool:undefined,liveSteps:[],
      messages: [...prior, { id: userId,turn:userId, role: 'user',attachments:files,localReference:local,model:local?'Pupu · MIDI':providerConfig.model, content: demo ? `${translate(locale, 'setup.example')} · ${trimmed}` : trimmed }],
    });

    const run=controller = new AbortController(),thread=get().activeThread;
    try {
      const project = useProjectStore.getState().project;
      const {selectedTrackId,selectedClipId}=useProjectStore.getState();
      const track=project.tracks.find(t=>t.id===selectedTrackId),clip=track?.clips.find(c=>c.id===selectedClipId);
      const range=useClipScope.getState().range;
      if(query!==undefined&&!hit){
        const {hits,partial}=await searchAudio(query,run.signal);if(controller!==run)return;
        set({busy:false,messages:[...get().messages,{id:makeId('msg'),turn:userId,role:'assistant',hits,content:translate(locale,hits.length?'music.pickResult':'music.noResults')+(partial?' '+translate(locale,'music.partialSearch'):'')}]});return;
      }
      if(choices?.length&&idx>=0&&!hit)throw Error('music.chooseSource');
      const usesClip=!!action&&clipMention(command)&&!hasFiles&&!urls.length&&!hit;
      let clipOffset=0;
      const music=action?await resolveMusic({project,text:command,files,prior,online:hit,action,options:{signal:run.signal,progress:(phase,n)=>{if(controller===run)set({liveSteps:[{kind:'plan',detail:`${translate(locale,'music.'+phase)} ${Math.round(n*100)}%`}]});}},
        selected:usesClip&&track&&clip?.kind==='audio'?async()=>{
          const scoped=range?.projectId===project.id&&range.trackId===track.id&&range.clipId===clip.id?range:undefined;
          const from=clip.startBeat+(scoped?.from??0),to=clip.startBeat+(scoped?.to??clip.lengthBeats);clipOffset=from;
          const {clipRecording}=await import('../audio/clipReference');return clipRecording(clip,project.bpm,from-clip.startBeat,to-clip.startBeat,track.name,run.signal);
        }:undefined}):undefined;
      run.signal.throwIfAborted();if(controller!==run)return;
      if(music?.referenceId)await bindReference(project.id,music.referenceId);
      const result = await runAgentTurn({
        guideTrackId:selectedTrackId??undefined,guideOffsetSec:usesClip?clipOffset*60/project.bpm:undefined,guideDraft:guide.active&&priorPhrase&&!guideRef?lastMusic?.draft:undefined,
        previousFocus:lastFocus(prior,project),
        onCheckpoint:typeof indexedDB==='undefined'?undefined:async(draft,steps,toolLog,focus)=>{if(controller===run)await writeTurn({turn:userId,thread,model:providerConfig.model,base:project,draft,steps,toolLog,focus}).catch(()=>window.dispatchEvent(new Event('pupu-storage-error')));},
        musicReference:music,referenceAction:action,
        scoreChoices:{...(preferences.producerTexture!=='auto'?{texture:preferences.producerTexture}:{}),...(preferences.producerArc!=='auto'?{arc:preferences.producerArc}:{})},
        selection:clip&&track?{trackId:track.id,clipId:clip.id,name:track.name,lengthBeats:clip.lengthBeats,kind:clip.kind,...(range?.projectId===project.id&&range.trackId===track.id&&range.clipId===clip.id?{from:range.from,to:range.to}:{})}:undefined,
        project,
        userText: trimmed,
        history,
        provider: local?new QuickComposer():createProvider(providerConfig),
        locale,
        attachments:files, depth:demo?'auto':request.depth,
        signal: run.signal,
        progress:(phase,percent)=>{if(controller===run)set({phase,percent});},
        onTools:(toolsDone,currentTool)=>{if(controller===run)set({toolsDone,currentTool,phase:undefined});},
        onStep:step=>{if(controller===run)set(s=>({liveSteps:[...s.liveSteps.slice(-11),step]}));},
      });
      if(controller!==run)return;
      const assistantId = makeId('msg');
      const assistantMessage: AgentChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: result.finalText,
        turn:userId,model:local?'Pupu · MIDI':providerConfig.model,referenceId:music?.referenceId,referenceMode:action,
        depth:demo?'auto':request.depth,
        toolLog: result.toolLog,
        steps:result.steps,
        focus:result.focus,
        performance:result.performance,
      };
      if (result.changed) {
        if(usesClip&&music){const factor=project.bpm/result.draft.bpm;
          const lanes=result.draft.tracks.map(t=>({...t,clips:t.clips.flatMap(c=>c.kind==='midi'?[{...c,startBeat:clipOffset+c.startBeat*factor,lengthBeats:c.lengthBeats*factor,notes:c.notes.map(n=>({...n,startBeat:n.startBeat*factor,durationBeats:n.durationBeats*factor}))}]:[])}));
          result.draft={...project,tracks:[...project.tracks,...lanes]};result.diff=computeDiff(project,result.draft);}
        assistantMessage.diff = result.diff;
        assistantMessage.draft = result.draft;
        assistantMessage.base = project;
        assistantMessage.status = 'pending';
        const current=useProjectStore.getState();
        if(preferences.directCreate&&!demo&&(result.focus||parseSheet(trimmed)||action&&action!=='analyze'||requestIntent(trimmed)==='create')&&result.complete&&!run.signal.aborted&&current.project===project){
          current.applyDraft(result.draft);
          if(useProjectStore.getState().project!==project)assistantMessage.status='applied';
        }
      }
      set({ messages: [...get().messages, assistantMessage], busy: false });
      if(typeof indexedDB!=='undefined'){const s=get();void writeItem('threads:'+project.id,{threads:snapshot(s),activeThread:s.activeThread}).then(()=>clearTurn(project.id,thread,userId)).catch(()=>window.dispatchEvent(new Event('pupu-storage-error')));}
    } catch (err) {
      if(controller!==run)return;
      const assistantId = makeId('msg');
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const content = aborted
        ? translate(locale, 'ai.cancelled')
        : err instanceof Error&&err.message?/^(music|chat|desk)\./.test(err.message)?translate(locale,err.message):local?translate(locale,'music.failed'):err.message:translate(locale,'ai.error');
      set({
        busy: false,
        messages: [
          ...get().messages,
          { id: assistantId,turn:userId, role: 'assistant', content, isError: !aborted,referenceError:local,steps:get().liveSteps },
        ],
      });
    } finally {
      if(controller===run)controller = null;
    }
  },

  apply(messageId) {
    const message = get().messages.find((m) => m.id === messageId);
    if (!message?.draft || message.status !== 'pending') return;
    const current=useProjectStore.getState().project;
    if(message.base?.id!==current.id||!sameScore(message.base,current)){useAppStore.getState().showToast(translate(useAppStore.getState().locale,'chat.stale'),'info');return;}
    useProjectStore.getState().applyDraft(message.draft);
    set({
      messages: get().messages.map((m) =>
        m.id === messageId ? { ...m, status: 'applied' } : m,
      ),
    });
  },

  discard(messageId) {
    set({
      messages: get().messages.map((m) =>
        m.id === messageId && m.status === 'pending' ? { ...m, status: 'discarded' } : m,
      ),
    });
  },

  clear() {
    if (get().busy) return;
    set({ messages: [] });
  },
  remove(id,branch=false){
    if(get().busy)return;
    const messages=get().messages,index=messages.findIndex(m=>m.id===id);if(index<0)return;
    set({messages:branch?messages.slice(0,index):messages.filter(m=>m.id!==id && !(messages[index].role==='user' && m.turn===id))});
  },

  cancel() {
    controller?.abort();
  },
}));

let scope='',loadVersion=0,started=false;
export async function initializeThreads(){
  if(started)return;started=true;
  const load=async(id:string)=>{
    const version=++loadVersion;
    scope='';useAgentStore.getState().cancel();controller=null;const blank=fresh();
    useAgentStore.setState({threads:[blank],messages:[],activeThread:blank.id,loadingHistory:true,busy:false});
    let stored:{threads:Thread[];activeThread:string}|undefined;
    try{stored=await readItem('threads:'+id);}catch{if(typeof window!=='undefined')window.dispatchEvent(new Event('pupu-storage-error'));}
    if(version!==loadVersion)return;
    const threads=stored?.threads?.length?stored.threads:[blank],active=threads.find(t=>t.id===stored?.activeThread)??threads[0];
    const recovered:{thread:string;turn:string}[]=[];
    for(const t of threads){try{for(const s of await readTurns(id,t.id)){const msg=recoverTurn(s,t.id,id,t.messages,translate(useAppStore.getState().locale,'orbit.recovered'));if(msg)t.messages=[...t.messages,msg];recovered.push({thread:t.id,turn:s.turn});}}catch{/* A missing checkpoint does not affect the existing thread. */}}
    if(version!==loadVersion)return;
    scope=id;useAgentStore.setState({threads,activeThread:active.id,messages:active.messages,loadingHistory:false});
    if(recovered.length)void writeItem('threads:'+id,{threads,activeThread:active.id}).then(()=>Promise.all(recovered.map(x=>clearTurn(id,x.thread,x.turn)))).catch(()=>window.dispatchEvent(new Event('pupu-storage-error')));
  };
  useAgentStore.subscribe((s,prev)=>{
    if(!scope||s.loadingHistory||(s.messages===prev.messages&&s.threads===prev.threads&&s.activeThread===prev.activeThread))return;
    void writeItem('threads:'+scope,{threads:snapshot(s),activeThread:s.activeThread}).catch(()=>window.dispatchEvent(new Event('pupu-storage-error')));
  });
  useProjectStore.subscribe((s,p)=>{if(s.project.id!==p.project.id)void load(s.project.id);});
  await load(useProjectStore.getState().project.id);
}
