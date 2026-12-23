/* Hublot_Cheung */
import type { Locale } from '../i18n';
import { cloneProject, computeDiff, type DiffEntry } from '../core/project';
import type { Project } from '../core/schema';
import { buildSystemPrompt } from './prompts';
import { executeTool, TOOL_SPECS } from './tools';
import type { AgentMessage, Attachment, ChatProvider,ChatRequest,RunStep } from './types';
import {requestIntent} from './intent';
import {QuickComposer} from './providers/quick';
import {READ_REFERENCE,readReference} from './attachments';
import type { Depth } from './capabilities';
import {translate} from '../i18n';
import {clipTarget,isClipRequest} from './clipTarget';

export interface RunnerHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?:Attachment[];
}

export interface RunnerInput {
  selection?:ChatRequest['selection'];
  project: Project;
  userText: string;
  attachments?: Attachment[];
  depth?: Depth;
  history: RunnerHistoryMessage[];
  provider: ChatProvider;
  locale: Locale;
  signal?: AbortSignal;
  progress?:import('./types').ChatRequest['progress'];
  onTools?:(count:number,name:string)=>void;
  onStep?:(step:RunStep)=>void;
}

export interface RunnerOutput {
  finalText: string;
  draft: Project;
  diff: DiffEntry[];
  toolLog: string[];
  complete:boolean;
  changed:boolean;
  steps:RunStep[];
}

// 当工具记录过长时另起一个上下文片段，保留原请求、工程摘要和最近的工具结果。
// 不切断成对的 tool_use/tool_result，也不在签名消息内部改写历史。
function checkpoint(messages:AgentMessage[],start:number,log:string[]){
  const visible=messages.slice(start);
  if(JSON.stringify(visible).length<96_000)return;
  const recent=visible.filter(m=>m.role==='tool').slice(-10).map(m=>`${m.toolName}: ${m.content.slice(0,1200)}`);
  messages.splice(start,Infinity,
    {role:'assistant',content:`Work so far (${log.length} operations):\n${log.slice(-25).map(s=>s.slice(0,280)).join('\n')}\n${recent.join('\n')}`},
    {role:'user',content:'Continue the original music request from the current project summary. Do not repeat completed operations.'});
}

export async function runAgentTurn(input: RunnerInput): Promise<RunnerOutput> {
  const { project, userText, history, provider, locale, signal } = input;
  let draft = cloneProject(project);
  const toolLog: string[] = [];
  const messages: AgentMessage[] = history.map((message) => ({
    role: message.role,
    content: message.content,
    attachments: message.attachments,
  }));
  messages.push({ role: 'user', content: userText, attachments:input.attachments });
  const start=messages.length;
  const intent=requestIntent(userText),steps:RunStep[]=[];
  const step=(s:RunStep)=>{steps.push(s);input.onStep?.(s);};
  step({kind:intent==='create'?'create':'advice'});
  let retry=false,local=false,complete=true,failed=false;
  const requiresNotes=/(?:写|寫|创作|創作|生成|做|来一|來一|compose|write|make|create|generate).{0,65}(?:旋律|伴奏|节奏|節奏|乐曲|樂曲|乐句|樂句|melody|phrase|groove|arrangement|song|backing)/i.test(userText);
  const changedMusic=()=>draft.tracks.some(t=>t.clips.some(c=>{
    if(c.kind==='midi'&&!c.notes.length)return false;
    const prev=project.tracks.find(o=>o.id===t.id)?.clips.find(o=>o.id===c.id);
    return !prev||JSON.stringify(prev)!==JSON.stringify(c);
  }));
  let finalText = '';
  const noProgress=new Map<string,number>();
  const confined=intent==='create'&&isClipRequest(userText,input.selection);
  const target=confined?clipTarget(userText,input.selection):undefined;
  try {
  while(true) {
    signal?.throwIfAborted();
    if(confined&&(!target||!input.selection||input.selection.kind!=='midi'||target.from<0||target.to>input.selection.lengthBeats||!(target.to-target.from>=.0625))){
      complete=false;finalText=translate(locale,!target?'desk.noClip':input.selection?.kind!=='midi'?'desk.midiOnly':'desk.badRange');break;
    }
    const system = (input.selection?`UI selection at send time: ${JSON.stringify(input.selection)}. For requests about this clip use edit_clip_range; never replace the whole arrangement for a local edit.\n`:'')+buildSystemPrompt(locale, draft);
    const tools=confined?TOOL_SPECS.filter(t=>['edit_clip_range','share_creative_brief','render_preview','search_assets'].includes(t.name)):intent==='advice'?TOOL_SPECS.filter(t=>['search_assets','suggest_mix','render_preview'].includes(t.name)):TOOL_SPECS;
    const req:ChatRequest={
      system,
      messages,
      tools:input.attachments?.some(a=>a.sourceId)?[...tools,READ_REFERENCE]:tools,
      signal,
      progress:input.progress,
      locale,
      depth: input.depth,
      selection:input.selection,
    };
    let response = await provider.chat(req);

    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    if(!response.toolCalls.length&&intent==='create'&&(JSON.stringify(draft)===JSON.stringify(project)||(requiresNotes&&!changedMusic()))&&!['quick','mock','browser'].includes(provider.id)){
      const clarifies=!!response.text&&/[?？]\s*$/.test(response.text.trim());
      if(clarifies){finalText=response.text!;complete=false;break;}
      if(!retry){
        retry=true;step({kind:'retry'});
        messages.push({role:'assistant',content:response.text??''},{role:'user',content:'Execute the original music request now using the available tools. If it cannot be done, explain the specific blocker; do not claim it is finished.'});continue;
      }
      // 不把未知剪辑、删除或精确乐句降级为整曲替换。
      const basic=/(?:伴奏|编曲|編曲|backing|groove|arrangement|(?:调|改|set|change|adjust|slow|speed).{0,30}(?:速度|tempo|bpm))/i.test(userText)
        &&!/(?:不要|别|別|除外|仅|僅|保留|指定|删除|刪除|except|without|preserve|delete|exact|transpose|clip|第.{0,6}小[节節])/i.test(userText);
      const fallback=basic?await new QuickComposer().chat({...req,messages:messages.slice(0,start)}):null;
      if(fallback?.toolCalls.length){local=true;step({kind:'fallback'});response=fallback;}
      else{finalText=translate(locale,JSON.stringify(draft)===JSON.stringify(project)?'chat.noExecution':'chat.partialExecution');complete=false;break;}
    }
    if (response.toolCalls.length > 0) {
      // Inspect the entire batch first: a second call cannot widen a local edit.
      const outside=target&&response.toolCalls.find(c=>!req.tools.some(t=>t.name===c.name)||
        (c.name==='edit_clip_range'&&(c.arguments.trackId!==target.trackId||c.arguments.clipId!==target.clipId||c.arguments.from!==target.from||c.arguments.to!==target.to)));
      if(outside){complete=false;finalText=translate(locale,'desk.scopeMismatch');step({kind:'tool',detail:outside.name+' · '+finalText,ok:false});break;}
      const before=draft;
      const results:string[]=[];
      step({kind:'plan',detail:response.toolCalls.map(c=>c.name).join(', ')});
      const arr=response.toolCalls.find(c=>c.name==='generate_arrangement');
      if(arr&&!response.toolCalls.some(c=>c.name==='share_creative_brief'))step({kind:'brief',detail:translate(locale,'chat.arrangeBrief',{bars:String(arr.arguments.bars??'?'),style:String(arr.arguments.style??'?')})});
      messages.push({
        role: 'assistant',
        content: response.text ?? '',
        toolCalls: response.toolCalls,
        replay: response.replay,
      });
      for (const toolCall of response.toolCalls) {
        signal?.throwIfAborted();
        const readOnly=intent==='advice';
        const { project: nextProject, result } = toolCall.name==='read_reference'
          ?{project:draft,result:await readReference(toolCall.arguments,input.attachments??[])}
          :readOnly&&!req.tools.some(t=>t.name===toolCall.name)
          ?{project:draft,result:{ok:false,summary:translate(locale,'chat.adviceOnly')}}
          :executeTool(toolCall.name,readOnly&&toolCall.name==='suggest_mix'?{apply:false}:toolCall.arguments,draft);
        draft = nextProject;
        toolLog.push(result.summary);
        failed ||= !result.ok;
        step(toolCall.name==='share_creative_brief'&&result.ok?{kind:'brief',detail:result.summary}:{kind:'tool',detail:`${toolCall.name} · ${result.summary}`,ok:result.ok});
        input.onTools?.(toolLog.length,toolCall.name);
        results.push(JSON.stringify(result));
        messages.push({
          role: 'tool',
          toolCallId: toolCall.id,
          toolName: toolCall.name,
          content: JSON.stringify(result),
        });
        // 长批次也允许浏览器派发停止按钮事件。
        if(toolLog.length%8===0)await new Promise<void>(done=>setTimeout(done,0));
      }
      if(local){finalText=translate(locale,'chat.localResult');break;}
      const unchanged=before===draft||JSON.stringify(before)===JSON.stringify(draft);
      if(unchanged){
        const sig=JSON.stringify([response.toolCalls.map(c=>[c.name,c.arguments]),results]);
        const repeats=(noProgress.get(sig)??0)+1;noProgress.set(sig,repeats);
        if(repeats>=3){complete=false;finalText=translate(locale,'chat.stalled');break;}
      }else noProgress.clear();
      checkpoint(messages,start,toolLog);
      continue;
    }

    // 某些兼容服务混发 <think> 块；只持久化最终答复，活动面板只使用工具事实。
    finalText = response.text ?? '';
    break;
  }
  }catch(e){
    if(!toolLog.length)throw e;
    complete=false;
    finalText=signal?.aborted?translate(locale,'chat.stoppedDraft'):
      `${translate(locale,'chat.interrupted')} ${e instanceof Error?e.message:''}`.trim();
  }

  const diff = computeDiff(project, draft);
  const changed=JSON.stringify(project)!==JSON.stringify(draft);
  finalText=finalText.replace(/<(think|thinking|analysis)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi,'').trim();
  step({kind:'verify',detail:String(diff.length),ok:complete&&!failed});
  if (!finalText.trim())finalText=translate(locale,diff.length?'chat.preview':'chat.noChanges');
  return { finalText, draft, diff, toolLog,steps,changed,complete:complete&&!failed };
}
