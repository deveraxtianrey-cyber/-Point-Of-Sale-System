// pwa.js — Registers Service Worker and manages app install prompt
(function (global) {
  'use strict';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function (err) {
        console.warn('ServiceWorker registration failed:', err);
      });
    });
  }

  let deferredPrompt = null;

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function notifyListeners() {
    window.dispatchEvent(new CustomEvent('pos-pwa-state-change'));
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    notifyListeners();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    notifyListeners();
  });

  async function promptInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (err) {}
      deferredPrompt = null;
      notifyListeners();
      return true;
    }
    return false;
  }

  global.PosPWA = {
    canInstall: function () { return !!deferredPrompt; },
    isInstalled: isStandalone,
    promptInstall: promptInstall
  };
})(window);
