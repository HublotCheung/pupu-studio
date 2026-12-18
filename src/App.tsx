import { useEffect, useRef, useState } from 'react';
import { getPlaybackBeats, startPlayback, stopPlayback } from './audio/engine';
import { AIPanel } from './components/AIPanel';
import { Arrangement } from './components/Arrangement';
import { CreditsModal } from './components/CreditsModal';
import { Header } from './components/Header';
import { Mixer } from './components/Mixer';
import { PackBrowser } from './components/PackBrowser';
import { PianoRoll } from './components/PianoRoll';
import { SettingsModal } from './components/SettingsModal';
import { TemplatesModal } from './components/TemplatesModal';
import { Toast } from './components/Toast';
import { TrackPanel } from './components/TrackPanel';
import { Transport } from './components/Transport';
import { useI18n } from './i18n/useI18n';
import { useAppStore, type ActiveTab } from './store/useAppStore';
import { usePackStore } from './store/usePackStore';
import { useProjectStore } from './store/useProjectStore';

const TABS: ActiveTab[] = ['arrangement', 'pianoRoll', 'mixer'];

export default function App() {
  const { t, locale } = useI18n();
  const project = useProjectStore((s) => s.project);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const setPlaying = useAppStore((s) => s.setPlaying);
  const loop = useAppStore((s) => s.loop);
  const metronome = useAppStore((s) => s.metronome);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const modal = useAppStore((s) => s.modal);
  const setPositionBeats = useAppStore((s) => s.setPositionBeats);
  const showToast = useAppStore((s) => s.showToast);
  const [aiOpen, setAiOpen] = useState(true);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    void usePackStore.getState().load();
  }, []);

  const handlePlayToggle = async () => {
    const state = useAppStore.getState();
    if (state.isPlaying) {
      stopPlayback();
      state.setPlaying(false);
      state.setPositionBeats(0);
      return;
    }
    try {
      const currentProject = useProjectStore.getState().project;
      await startPlayback(currentProject, {
        loop: state.loop,
        metronome: state.metronome,
      });
      state.setPlaying(true);
    } catch (err) {
      console.error(err);
      showToast(t('toast.audioError'), 'error');
    }
  };

  const playToggleRef = useRef(handlePlayToggle);
  playToggleRef.current = handlePlayToggle;

  const handleStop = () => {
    stopPlayback();
    setPlaying(false);
    setPositionBeats(0);
  };

  // Animation loop: update playhead position and auto-stop at the end when not looping.
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      const currentProject = useProjectStore.getState().project;
      const beats = getPlaybackBeats(currentProject);
      setPositionBeats(beats);
      if (!useAppStore.getState().loop && beats >= currentProject.lengthBeats - 0.03) {
        stopPlayback();
        useAppStore.getState().setPlaying(false);
        useAppStore.getState().setPositionBeats(0);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, setPositionBeats]);

  // Re-schedule playback when the project changes while playing.
  const prevProjectRef = useRef(project);
  useEffect(() => {
    const previous = prevProjectRef.current;
    prevProjectRef.current = project;
    if (previous === project) return;
    if (!useAppStore.getState().isPlaying) return;
    const timer = setTimeout(() => {
      const state = useAppStore.getState();
      void startPlayback(useProjectStore.getState().project, {
        loop: state.loop,
        metronome: state.metronome,
      }).catch((err) => console.error('Failed to reschedule playback', err));
    }, 160);
    return () => clearTimeout(timer);
  }, [project]);

  // Re-schedule when loop / metronome toggles change during playback.
  const prevTransportRef = useRef({ loop, metronome });
  useEffect(() => {
    const prev = prevTransportRef.current;
    if (prev.loop === loop && prev.metronome === metronome) return;
    prevTransportRef.current = { loop, metronome };
    if (!useAppStore.getState().isPlaying) return;
    void startPlayback(useProjectStore.getState().project, { loop, metronome }).catch((err) =>
      console.error('Failed to update transport', err),
    );
  }, [loop, metronome]);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  // Keyboard shortcuts: Space play/stop, Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z or Ctrl+Y redo.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const typing =
        tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);
      if (typing) return;
      if (e.code === 'Space') {
        e.preventDefault();
        void playToggleRef.current();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) useProjectStore.getState().redo();
        else useProjectStore.getState().undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        useProjectStore.getState().redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className={`app-shell ${aiOpen ? 'ai-open' : 'ai-closed'}`}>
      <Header aiOpen={aiOpen} onToggleAi={() => setAiOpen((v) => !v)} />
      <Transport onPlayToggle={() => void handlePlayToggle()} onStop={handleStop} />

      <div className="main-layout">
        <TrackPanel />

        <main className="workspace">
          <div className="workspace-tabs">
            {TABS.map((tab) => (
              <button
                key={tab}
                className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {t(`tabs.${tab}`)}
              </button>
            ))}
          </div>
          <div className="workspace-content">
            {activeTab === 'arrangement' && <Arrangement />}
            {activeTab === 'pianoRoll' && <PianoRoll />}
            {activeTab === 'mixer' && <Mixer />}
          </div>
        </main>

        {aiOpen && <AIPanel />}
      </div>

      {modal === 'packs' && <PackBrowser />}
      {modal === 'credits' && <CreditsModal />}
      {modal === 'settings' && <SettingsModal />}
      {modal === 'templates' && <TemplatesModal />}
      <Toast />
    </div>
  );
}
