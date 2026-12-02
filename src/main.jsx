import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './worlds.css';
import { installMotion } from './motion.js';

installMotion(); // spring easings as CSS custom properties

createRoot(document.getElementById('root')).render(<App />);

// Offline support for the web version only. Electron (file://) and the
// Android app (Capacitor) already bundle every file locally.
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
