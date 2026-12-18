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
}

export interface RunnerOutput {
  finalText: string;
  draft: Project;
  diff: DiffEntry[];
  toolLog: string[];
}

const MAX_ROUNDS = 6;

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

  let finalText = '';
  let finished=false;
  let toolCount=0;
  turn: for (let round = 0; round < MAX_ROUNDS; round += 1) {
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
      messages.push({
        role: 'assistant',
        content: response.text ?? '',
        toolCalls: response.toolCalls,
        replay: response.replay,
      });
      for (const toolCall of response.toolCalls) {
        if(++toolCount>15)break turn;
        const { project: nextProject, result } = executeTool(toolCall.name, toolCall.arguments, draft);
        draft = nextProject;
        toolLog.push(result.summary);
        messages.push({
          role: 'tool',
          toolCallId: toolCall.id,
          toolName: toolCall.name,
          content: JSON.stringify(result),
        });
      }
      if (response.text && response.text.trim()) finalText = response.text;
      continue;
    }

    finalText = response.text ?? '';
    finished=true;
    break;
  }

  const diff = computeDiff(project, draft);
  if(!finished)finalText=translate(locale,'chat.limit');
  else if (!finalText.trim())finalText=translate(locale,diff.length?'chat.preview':'chat.noChanges');
  return { finalText, draft, diff, toolLog };
}
