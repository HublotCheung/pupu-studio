/* Hublot_Cheung */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles.css';
import './materials.css';
import './desk.css';
import './orbit.css';
import {restoreWorkspace} from './store/useProjectStore';
import {initializeThreads} from './store/useAgentStore';
import {useAppStore} from './store/useAppStore';
import {translate} from './i18n';
window.addEventListener('pupu-storage-error',()=>{const app=useAppStore.getState();app.showToast(translate(app.locale,'space.storageError'),'error');});

void restoreWorkspace().then(initializeThreads).finally(()=>ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
));
