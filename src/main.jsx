import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

// Offline support for the web version only. Electron (file://) and the
// Android app (Capacitor) already bundle every file locally.
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor && import.meta.env.PROD) {
  // An existing installation may still be showing an older cached app.
  // Reload once when its new worker takes control so the latest app appears.
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) window.location.reload();
    hadController = true;
  });
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
