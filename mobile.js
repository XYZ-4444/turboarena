"use strict";

(() => {
  window.TurboArenaMobileRequested = true;
  window.TurboArenaMobile = { active: true };

  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });

  const loadCss = () => {
    if (document.querySelector('link[href="mobile.css"]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "mobile.css";
    document.head.appendChild(link);
  };

  const init = () => {
    const bridge = window.TurboArenaMobileBridge;
    if (!bridge || !window.TurboArenaMobileControls ||
        !window.TurboArenaMobileSettings || !window.TurboArenaMobileUI) return;
    const controls = new window.TurboArenaMobileControls({ bridge });
    const settings = new window.TurboArenaMobileSettings({ controls });
    const ui = new window.TurboArenaMobileUI({ bridge });
    window.TurboArenaMobile.instance = { controls, settings, ui };
    window.addEventListener("pagehide", () => {
      ui.destroy();
      controls.destroy();
    }, { once: true });
  };

  loadCss();
  Promise.all([
    loadScript("mobile-controls.js"),
    loadScript("mobile-settings.js"),
    loadScript("mobile-ui.js"),
  ]).then(() => {
    if (window.TurboArenaMobileBridge) init();
    else window.addEventListener("turboarena:bridge-ready", init, { once: true });
  });
})();
