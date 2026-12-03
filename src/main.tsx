import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadProgress } from './progress/store';
import { initTheme } from './ui/theme';
import { initPwa } from './ui/pwa';
import './styles.css';

initTheme();
initPwa();
void loadProgress();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
