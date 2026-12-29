import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LanguageProvider } from './i18n';
import { CommunityLevelsProvider } from './data/communityLevels';
import { initPwa } from './utils/pwa';
import './index.css';

initPwa();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <LanguageProvider>
      <CommunityLevelsProvider>
        <App />
      </CommunityLevelsProvider>
    </LanguageProvider>
  </React.StrictMode>
);
