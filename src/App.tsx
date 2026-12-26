/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import {appUrl} from './core/paths';
import { applyAudioSettings } from './audio/audioSettings';
import { getMasterLevelDb, getPlaybackBeats, startPlayback, stopPlayback } from './audio/engine';
import { downloadWav } from './audio/export';
import { disableMidiInput, enableMidiInput } from './audio/midiInput';
import { applyPreferencesToDocument } from './core/preferences';
import { AIPanel } from './components/AIPanel';
import { Arrangement } from './components/Arrangement';
import { Automation } from './components/Automation';
import { CommandPalette } from './components/CommandPalette';
import { CreditsModal } from './components/CreditsModal';
import { Header } from './components/Header';
import { InstrumentLibrary } from './components/InstrumentLibrary';
import { Mixer } from './components/Mixer';
import { PackBrowser } from './components/PackBrowser';
import { PianoRoll } from './components/PianoRoll';
import { SettingsModal } from './components/SettingsModal';
import {ProjectsModal} from './components/ProjectsModal';
import { ModelReminder } from './components/ModelReminder';
import { providerSetupIssue } from './agent/providerPresets';
import { sessionProvider } from './core/testRoom';
import { TemplatesModal } from './components/TemplatesModal';
import { Toast } from './components/Toast';
import { TrackPanel } from './components/TrackPanel';
import { Transport } from './components/Transport';
import { useI18n } from './i18n/useI18n';
import { useAppStore, type ActiveTab } from './store/useAppStore';
import { usePackStore } from './store/usePackStore';
import { useProjectStore } from './store/useProjectStore';
import {CreationDesk,DeskRail,type DeskPage} from './components/CreationDesk';
import {stopCue} from './audio/cuePlayer';

const TABS: ActiveTab[] = ['arrangement', 'pianoRoll', 'mixer', 'automation'];
const ONBOARDING_KEY = 'pupu.onboarding.v1';
function currentPage():DeskPage{const hash=location.hash.slice(1);if(['create','studio','takes','tools','reference'].includes(hash))return hash as DeskPage;try{return localStorage.getItem('pupu.desk.page')==='studio'?'studio':'create';}catch{return 'create';}}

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
  const setModal = useAppStore((s) => s.setModal);
  const setPositionBeats = useAppStore((s) => s.setPositionBeats);
  const setMasterLevel = useAppStore((s) => s.setMasterLevel);
  const showToast = useAppStore((s) => s.showToast);
  const preferences = useAppStore((s) => s.preferences);
  const layout = preferences.layout;
  const toggleAiPanel = useAppStore((s) => s.toggleAiPanel);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [page,setPage]=useState<DeskPage>(currentPage);
  const [narrow,Narrow]=useState(()=>matchMedia('(max-width:1080px)').matches),[mobileAi,MobileAi]=useState(false),[mobileTracks,MobileTracks]=useState(false);
  useEffect(()=>{const m=matchMedia('(max-width:1080px)'),handler=()=>Narrow(m.matches);m.addEventListener('change',handler);return()=>m.removeEventListener('change',handler);},[]);
  const aiVisible=narrow?mobileAi:layout.showAiPanel;
  const toggleAi=()=>{if(narrow){MobileTracks(false);MobileAi(!mobileAi);}else toggleAiPanel();};
  const go=(next:DeskPage)=>{stopCue();setPage(next);location.hash=next;try{localStorage.setItem('pupu.desk.page',next);}catch{/* 浏览器存储不可用 */}};
  useEffect(()=>{const change=()=>{stopCue();setPage(currentPage());};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Ensure the persisted theme/density/accent are applied after mount and on every preference change.
  useEffect(() => {
    applyPreferencesToDocument(preferences);
  }, [preferences]);

  useEffect(() => {
    void usePackStore.getState().load();
    const app = useAppStore.getState();
    if (!app.preferences.hideModelReminder && providerSetupIssue(sessionProvider(app.providerConfig))) {
      app.setModal('modelReminder');
    }
  }, []);

  // Keep the effective theme in sync with the OS when "system" is selected.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyPreferencesToDocument(useAppStore.getState().preferences);
    media.addEventListener?.('change', handler);
    return () => media.removeEventListener?.('change', handler);
  }, []);

  // Apply audio output / buffer / latency preferences.
  useEffect(() => {
    const playing = useAppStore.getState().isPlaying;
    applyAudioSettings(preferences.audio, { allowContextRecreate: !playing });
  }, [preferences.audio.outputDeviceId, preferences.audio.bufferSize, preferences.audio.latencyHint]);

  // Apply MIDI input preferences (shared manager).
  useEffect(() => {
    if (preferences.midi.enabled) {
      void enableMidiInput(preferences.midi).catch((err) => console.warn('MIDI init failed', err));
    } else {
      disableMidiInput();
    }
  }, [preferences.midi.enabled, preferences.midi.inputId, preferences.midi.channel]);

  useEffect(() => {
    return () => {
      disableMidiInput();
    };
  }, []);

  const dismissOnboarding = () => {
    setShowOnboarding(false);
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handlePlayToggle = async () => {
    stopCue();
    const state = useAppStore.getState();
    if (state.isPlaying) {
      const beat=pendingSeek.current?state.positionBeats:getPlaybackBeats(useProjectStore.getState().project);
      pendingSeek.current=false;seekVersion.current++;
      stopPlayback();
      state.setPlaying(false);
      state.setPositionBeats(beat);
      state.setMasterLevel(-60);
      return;
    }
    try {
      const currentProject = useProjectStore.getState().project;
      const started=await startPlayback(currentProject, {
        loop: state.loop,
        metronome: state.metronome,
        startBeat:state.positionBeats,
      });
      if(started)state.setPlaying(true);
    } catch (err) {
      console.error(err);
      showToast(t('toast.audioError'), 'error');
    }
  };

  const playToggleRef = useRef(handlePlayToggle);
  playToggleRef.current = handlePlayToggle;

  const handleStop = () => {
    pendingSeek.current=false;seekVersion.current++;
    stopCue();
    stopPlayback();
    setPlaying(false);
    setPositionBeats(0);
    setMasterLevel(-60);
  };
  const pendingSeek=useRef(false),seekVersion=useRef(0);
  const seekTo=(raw:number)=>{
    const a=useAppStore.getState(),p=useProjectStore.getState().project,beat=Math.min(p.lengthBeats,Math.max(0,raw)),version=++seekVersion.current;
    stopCue();a.setPositionBeats(beat);
    if(beat===p.lengthBeats){pendingSeek.current=false;stopPlayback();a.setPlaying(false);a.setMasterLevel(-60);return;}
    if(a.isPlaying){pendingSeek.current=true;void startPlayback(p,{loop:a.loop,metronome:a.metronome,startBeat:beat}).catch(()=>{if(version===seekVersion.current){a.setPlaying(false);a.showToast(t('toast.audioError'),'error');}}).finally(()=>{if(version===seekVersion.current)pendingSeek.current=false;});}
  };

  const handleExportWav = async () => {
    try {
      await downloadWav(useProjectStore.getState().project);
      showToast(t('toast.exported'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('toast.exportFailed'), 'error');
    }
  };

  // Animation loop: update playhead position, master meter and auto-stop at the end.
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      if(pendingSeek.current){raf=requestAnimationFrame(tick);return;}
      const currentProject = useProjectStore.getState().project;
      const beats = getPlaybackBeats(currentProject);
      setPositionBeats(beats);
      setMasterLevel(getMasterLevelDb());
      if (!useAppStore.getState().loop && beats >= currentProject.lengthBeats - 0.03) {
        stopPlayback();
        useAppStore.getState().setPlaying(false);
        useAppStore.getState().setPositionBeats(currentProject.lengthBeats);
        useAppStore.getState().setMasterLevel(-60);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, setMasterLevel, setPositionBeats]);

  // Re-schedule playback when the project changes while playing.
  const prevProjectRef = useRef(project);
  useEffect(() => {
    const previous = prevProjectRef.current;
    prevProjectRef.current = project;
    if(previous.id!==project.id){handleStop();return;}
    if (previous === project) return;
    if (!useAppStore.getState().isPlaying) return;
    const timer = setTimeout(() => {
      const state = useAppStore.getState();
      void startPlayback(useProjectStore.getState().project, {
        loop: state.loop,
        metronome: state.metronome,
        startBeat:state.positionBeats,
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
    void startPlayback(useProjectStore.getState().project, { loop, metronome,startBeat:useAppStore.getState().positionBeats }).catch((err) =>
      console.error('Failed to update transport', err),
    );
  }, [loop, metronome]);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  // Keyboard shortcuts: Space play/stop, Ctrl/Cmd+K command palette, Ctrl/Cmd+Z undo/redo.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!useAppStore.getState().preferences.shortcutsEnabled) return;
      if (useAppStore.getState().modal) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const typing =
        tag === 'input' || tag === 'textarea' || tag === 'select' || tag==='button' || Boolean(target?.isContentEditable);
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
    <div className={'station-shell '+(page==='studio'?'station-editor':'station-desk')}><DeskRail page={page} go={go}/><div
      className="app-shell"
      data-show-track={String(layout.showTrackPanel)}
      data-show-ai={String(aiVisible)}
      data-mobile-tracks={mobileTracks}
      data-ai-side={layout.aiPanelSide}
      data-layout-preset={layout.preset}
    >
      {page!=='studio'?<CreationDesk page={page} go={go} play={()=>void handlePlayToggle()} stop={handleStop} seek={seekTo}/>:<>
      <Header aiOpen={aiVisible} onToggleAi={toggleAi} onGuide={()=>setShowOnboarding(true)}/>

      <div className="main-layout">
        {(layout.showTrackPanel||mobileTracks) && <TrackPanel />}

        <main className="workspace">
          <div className="workspace-tabs">
            <button className="tab-btn mobile-track-toggle" aria-pressed={mobileTracks} onClick={()=>{MobileAi(false);MobileTracks(!mobileTracks);}}>{t('desk.trackList')}</button>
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
            {activeTab === 'arrangement' && <Arrangement key={project.id} onSeek={seekTo}/>}
            {activeTab === 'pianoRoll' && <PianoRoll />}
            {activeTab === 'mixer' && <Mixer />}
            {activeTab === 'automation' && <Automation />}
          </div>
        </main>

        {aiVisible && <AIPanel />}
      </div>
      {layout.showTransport && <Transport onPlayToggle={()=>void handlePlayToggle()} onStop={handleStop} onSeek={seekTo}/>}
      </>}

      <footer className="app-footer">
        <span className="footer-watermark">© 2026 {t('footer.watermark')}</span>
        <span className="footer-notice">{t('footer.notice')}</span>
        <a
          className="footer-link"
          href="https://github.com/HublotCheung/pupu-studio/issues"
          target="_blank"
          rel="noreferrer"
        >
          {t('footer.feedback')}
        </a>
        <span className="footer-hint">{t('palette.hint')}</span>
      </footer>

      {modal === 'packs' && <PackBrowser />}
      {modal === 'projects' && <ProjectsModal/>}
      {modal === 'library' && <InstrumentLibrary />}
      {modal === 'credits' && <CreditsModal />}
      {(modal === 'settings' || modal === 'modelSettings') && <SettingsModal initialSection={modal === 'modelSettings' ? 'ai' : 'general'} />}
      {modal === 'modelReminder' && <ModelReminder />}
      {modal === 'templates' && <TemplatesModal />}

      {showOnboarding && !modal && (
        <div className="modal-overlay">
          <div className="modal-card onboarding-modal">
            <div className="onboarding-head">
              <img src={appUrl('brand/pupu-pulse.svg')} width="48" height="48" alt="Pupu Studio"/>
              <div>
                <h2>{t('onboarding.title')}</h2>
                <p className="muted small">{t('onboarding.subtitle')}</p>
              </div>
            </div>
            <div className="onboarding-steps">
              <div className="onboarding-step">
                <h3>{t('onboarding.step1Title')}</h3>
                <p>{t('onboarding.step1')}</p>
              </div>
              <div className="onboarding-step">
                <h3>{t('onboarding.step2Title')}</h3>
                <p>{t('onboarding.step2')}</p>
              </div>
              <div className="onboarding-step">
                <h3>{t('onboarding.step3Title')}</h3>
                <p>{t('onboarding.step3')}</p>
              </div>
            </div>
            <div className="onboarding-actions">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  dismissOnboarding();
                  setModal('templates');
                }}
              >
                {t('onboarding.openTemplates')}
              </button>
              <button className="btn btn-primary btn-sm" onClick={dismissOnboarding}>
                {t('onboarding.start')}
              </button>
            </div>
          </div>
        </div>
      )}

      {paletteOpen && (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          onPlayToggle={() => void handlePlayToggle()}
          onStop={handleStop}
          onExportWav={() => void handleExportWav()}
          onToggleAi={toggleAi}
        />
      )}

      <Toast />
    </div></div>
  );
}
