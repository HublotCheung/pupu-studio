/* Hublot_Cheung */
import type { Locale } from '../i18n';
import { cloneProject, computeDiff, type DiffEntry } from '../core/project';
import type { Project } from '../core/schema';
import { buildSystemPrompt } from './prompts';
import { executeTool, TOOL_SPECS } from './tools';
import type { AgentMessage, ChatProvider } from './types';

export interface RunnerHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface RunnerInput {
  project: Project;
  userText: string;
  history: RunnerHistoryMessage[];
  provider: ChatProvider;
  locale: Locale;
  signal?: AbortSignal;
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
  }));
  messages.push({ role: 'user', content: userText });

  let finalText = '';
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const system = buildSystemPrompt(locale, draft);
    const response = await provider.chat({
      system,
      messages,
      tools: TOOL_SPECS,
      signal,
      locale,
    });

    if (response.toolCalls.length > 0) {
      messages.push({
        role: 'assistant',
        content: response.text ?? '',
        toolCalls: response.toolCalls,
      });
      for (const toolCall of response.toolCalls) {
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
    break;
  }

  const diff = computeDiff(project, draft);
  if (!finalText.trim()) {
    finalText = diff.length > 0 ? `Applied ${diff.length} change(s).` : 'No changes.';
  }
  return { finalText, draft, diff, toolLog };
}
