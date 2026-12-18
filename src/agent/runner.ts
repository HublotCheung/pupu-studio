/* Hublot_Cheung */
import type { Locale } from '../i18n';
import { cloneProject, computeDiff, type DiffEntry } from '../core/project';
import type { Project } from '../core/schema';
import { buildSystemPrompt } from './prompts';
import { executeTool, TOOL_SPECS } from './tools';
import type { AgentMessage, Attachment, ChatProvider } from './types';
import type { Depth } from './capabilities';
import {translate} from '../i18n';

export interface RunnerHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?:Attachment[];
}

export interface RunnerInput {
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
}

export interface RunnerOutput {
  finalText: string;
  draft: Project;
  diff: DiffEntry[];
  toolLog: string[];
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
  let finalText = '';
  const noProgress=new Map<string,number>();
  try {
  while(true) {
    signal?.throwIfAborted();
    const system = buildSystemPrompt(locale, draft);
    const response = await provider.chat({
      system,
      messages,
      tools: TOOL_SPECS,
      signal,
      progress:input.progress,
      locale,
      depth: input.depth,
    });

    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    if (response.toolCalls.length > 0) {
      const before=draft;
      const results:string[]=[];
      messages.push({
        role: 'assistant',
        content: response.text ?? '',
        toolCalls: response.toolCalls,
        replay: response.replay,
      });
      for (const toolCall of response.toolCalls) {
        signal?.throwIfAborted();
        const { project: nextProject, result } = executeTool(toolCall.name, toolCall.arguments, draft);
        draft = nextProject;
        toolLog.push(result.summary);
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
      const unchanged=before===draft||JSON.stringify(before)===JSON.stringify(draft);
      if(unchanged){
        const sig=JSON.stringify([response.toolCalls.map(c=>[c.name,c.arguments]),results]);
        const repeats=(noProgress.get(sig)??0)+1;noProgress.set(sig,repeats);
        if(repeats>=3){finalText=translate(locale,'chat.stalled');break;}
      }else noProgress.clear();
      checkpoint(messages,start,toolLog);
      continue;
    }

    finalText = response.text ?? '';
    break;
  }
  }catch(e){
    if(!toolLog.length)throw e;
    finalText=signal?.aborted?translate(locale,'chat.stoppedDraft'):
      `${translate(locale,'chat.interrupted')} ${e instanceof Error?e.message:''}`.trim();
  }

  const diff = computeDiff(project, draft);
  if (!finalText.trim())finalText=translate(locale,diff.length?'chat.preview':'chat.noChanges');
  return { finalText, draft, diff, toolLog };
}
