import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/global.css';
import './styles/hero.css';
import './styles/work.css';
import './styles/visuals.css';
import './styles/visuals-more.css';
import './styles/sections.css';
import './styles/sections-extra.css';
import './styles/pages.css';
import './styles/contact.css';
import './styles/overlays.css';
import './styles/admin.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
