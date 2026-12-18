/* Hublot_Cheung */
import { create } from 'zustand';
import { createProvider as buildProvider } from '../agent/providers';
import { runAgentTurn } from '../agent/runner';
import { providerSetupIssue } from '../agent/providerPresets';
import { sessionProvider } from '../core/testRoom';
import type { Attachment, ChatProvider, ProviderConfig } from '../agent/types';
import { capabilities,type Depth } from '../agent/capabilities';
import { supported } from '../agent/attachments';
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
  attachments?:Attachment[];
  model?:string;
  turn?:string;
  base?:Project;
}

export interface AgentState {
  messages: AgentChatMessage[];
  busy: boolean;
  send: (request: { prompt: string;attachments?:Attachment[];depth?:Depth;editId?:string } | { offlineExample: true }) => Promise<void>;
  remove:(id:string,branch?:boolean)=>void;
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
    const caps=capabilities(providerConfig),files=demo?[]:(request.attachments??[]);
    if(files.some(a=>!supported(a,caps))){showToast(translate(locale,'chat.unsupported'),'error');return;}
    if (!demo && issue) {
      if (preferences.hideModelReminder) showToast(translate(locale, `setup.${issue}`), 'info');
      else setModal('modelReminder');
      return;
    }
    const userId = `msg_${++messageCounter}`;
    const existing=get().messages;
    const edit=demo||!request.editId?-1:existing.findIndex(m=>m.id===request.editId&&m.role==='user');
    const prior=edit<0?existing:existing.slice(0,edit);
    const history = prior.filter((m) => !m.isError && m.content.trim())
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content, attachments:m.attachments?.filter(a=>['text','skill','midi'].includes(a.kind)) }));
    set({
      busy: true,
      messages: [...prior, { id: userId,turn:userId, role: 'user',attachments:files,model:providerConfig.model, content: demo ? `${translate(locale, 'setup.example')} · ${trimmed}` : trimmed }],
    });

    const run=controller = new AbortController();
    try {
      const project = useProjectStore.getState().project;
      const result = await runAgentTurn({
        project,
        userText: trimmed,
        history,
        provider: createProvider(providerConfig),
        locale,
        attachments:files, depth:demo?'auto':request.depth,
        signal: run.signal,
      });
      if(controller!==run)return;
      const assistantId = `msg_${++messageCounter}`;
      const assistantMessage: AgentChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: result.finalText,
        turn:userId,model:providerConfig.model,
        toolLog: result.toolLog,
      };
      if (result.diff.length > 0) {
        assistantMessage.diff = result.diff;
        assistantMessage.draft = result.draft;
        assistantMessage.base = project;
        assistantMessage.status = 'pending';
      }
      set({ messages: [...get().messages, assistantMessage], busy: false });
    } catch (err) {
      if(controller!==run)return;
      const assistantId = `msg_${++messageCounter}`;
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const content = aborted
        ? translate(locale, 'ai.cancelled')
        : `${translate(locale, 'ai.error')}${err instanceof Error && err.message ? ` (${err.message})` : ''}`;
      set({
        busy: false,
        messages: [
          ...get().messages,
          { id: assistantId,turn:userId, role: 'assistant', content, isError: !aborted },
        ],
      });
    } finally {
      if(controller===run)controller = null;
    }
  },

  apply(messageId) {
    const message = get().messages.find((m) => m.id === messageId);
    if (!message?.draft || message.status !== 'pending') return;
    if(message.base!==useProjectStore.getState().project){useAppStore.getState().showToast(translate(useAppStore.getState().locale,'chat.stale'),'info');return;}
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
    if (controller) {
      controller.abort();
      controller = null;
    }
    set({ busy: false });
  },
}));
