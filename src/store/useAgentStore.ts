/* Hublot_Cheung */
import { create } from 'zustand';
import { createProvider as buildProvider } from '../agent/providers';
import { runAgentTurn } from '../agent/runner';
import { providerSetupIssue } from '../agent/providerPresets';
import { sessionProvider } from '../core/testRoom';
import type { ChatProvider, ProviderConfig } from '../agent/types';
import type { DiffEntry } from '../core/project';
import type { Project } from '../core/schema';
import { translate } from '../i18n';
import { useAppStore } from './useAppStore';
import { useProjectStore } from './useProjectStore';

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  diff?: DiffEntry[];
  draft?: Project;
  status?: 'pending' | 'applied' | 'discarded';
  isError?: boolean;
  toolLog?: string[];
}

export interface AgentState {
  messages: AgentChatMessage[];
  busy: boolean;
  send: (request: { prompt: string } | { offlineExample: true }) => Promise<void>;
  apply: (messageId: string) => void;
  discard: (messageId: string) => void;
  clear: () => void;
  cancel: () => void;
}

let controller: AbortController | null = null;
let messageCounter = 0;

function createProvider(config: ProviderConfig): ChatProvider {
  return buildProvider(config);
}

export const useAgentStore = create<AgentState>((set, get) => ({
  messages: [],
  busy: false,

  async send(request) {
    const { locale, providerConfig: personal, preferences, setModal, showToast } = useAppStore.getState();
    const providerConfig = sessionProvider(personal);
    const demo = 'offlineExample' in request;
    const trimmed = demo ? translate(locale, 'ai.quick1') : request.prompt.trim();
    if (!trimmed || get().busy) return;
    if (demo && providerConfig.provider !== 'mock') return;
    const issue = providerSetupIssue(providerConfig);
    if (!demo && issue) {
      if (preferences.hideModelReminder) showToast(translate(locale, `setup.${issue}`), 'info');
      else setModal('modelReminder');
      return;
    }
    const userId = `msg_${++messageCounter}`;
    const history = get()
      .messages.filter((m) => !m.isError && m.content.trim())
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));
    set({
      busy: true,
      messages: [...get().messages, { id: userId, role: 'user', content: demo ? `${translate(locale, 'setup.example')} · ${trimmed}` : trimmed }],
    });

    controller = new AbortController();
    try {
      const project = useProjectStore.getState().project;
      const result = await runAgentTurn({
        project,
        userText: trimmed,
        history,
        provider: createProvider(providerConfig),
        locale,
        signal: controller.signal,
      });
      const assistantId = `msg_${++messageCounter}`;
      const assistantMessage: AgentChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: result.finalText,
        toolLog: result.toolLog,
      };
      if (result.diff.length > 0) {
        assistantMessage.diff = result.diff;
        assistantMessage.draft = result.draft;
        assistantMessage.status = 'pending';
      }
      set({ messages: [...get().messages, assistantMessage], busy: false });
    } catch (err) {
      const assistantId = `msg_${++messageCounter}`;
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const content = aborted
        ? translate(locale, 'ai.cancelled')
        : `${translate(locale, 'ai.error')}${err instanceof Error && err.message ? ` (${err.message})` : ''}`;
      set({
        busy: false,
        messages: [
          ...get().messages,
          { id: assistantId, role: 'assistant', content, isError: !aborted },
        ],
      });
    } finally {
      controller = null;
    }
  },

  apply(messageId) {
    const message = get().messages.find((m) => m.id === messageId);
    if (!message?.draft || message.status !== 'pending') return;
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

  cancel() {
    if (controller) {
      controller.abort();
      controller = null;
    }
    set({ busy: false });
  },
}));
