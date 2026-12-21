import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { debugLog } from './utils/logger'
import './style.css'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Registra o Service Worker e forca atualizacao imediata ao detectar nova versao
if ('serviceWorker' in navigator) {
  let refreshing = false;
  // Identifica se ja existia um SW ativo antes (se sim, e atualizacao; se nao, e primeira instalacao)
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing && hadController) {
      refreshing = true;
      debugLog('[PWA] Nova versao detectada. Atualizando aplicacao...');
      window.location.reload();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/SflTrade/sw.js', { scope: '/SflTrade/' })
      .then((registration: ServiceWorkerRegistration) => {
        debugLog('[PWA] Service Worker registrado com sucesso no escopo:', registration.scope);
        registration.update();
      })
      .catch((error: unknown) => {
        console.error('[PWA] Falha ao registrar Service Worker:', error);
      });
  });
}
