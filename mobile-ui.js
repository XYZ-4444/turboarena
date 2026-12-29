"use strict";

window.TurboArenaMobileUI = class TurboArenaMobileUI {
  constructor({ bridge, root = document }) {
    this.bridge = bridge;
    this.root = root;
    this.pause = null;
    this.fullscreen = null;
    this.timer = null;
    this.onOrientation = () => this.update();
    this.onResize = () => this.update();
    this.createButtons();
    this.bind();
    this.update();
  }

  createButtons() {
    const clock = this.root.querySelector(".clock");
    if (!clock) return;
    this.pause = this.root.createElement("button");
    this.pause.id = "mobilePauseBtn";
    this.pause.type = "button";
    this.pause.className = "mobile-pause-btn";
    this.pause.textContent = "PAUSE";
    clock.append(this.pause);
    this.fullscreen = this.root.createElement("button");
    this.fullscreen.id = "mobileFullscreenBtn";
    this.fullscreen.type = "button";
    this.fullscreen.className = "mobile-fullscreen-btn";
    this.fullscreen.textContent = "FULL";
    clock.append(this.fullscreen);
  }

  bind() {
    this.pause?.addEventListener("click", () => this.bridge.togglePause());
    this.fullscreen?.addEventListener("click", () => this.bridge.toggleFullscreen());
    this.timer = setInterval(() => this.update(), 250);
    window.addEventListener("orientationchange", this.onOrientation);
    window.addEventListener("resize", this.onResize);
  }

  update() {
    const state = this.bridge.getState?.() || {};
    if (this.pause) {
      this.pause.textContent = state.paused ? "RESUME" : "PAUSE";
      this.pause.hidden = !["playing", "countdown", "goal", "paused"].includes(state.phase);
    }
    const portrait = matchMedia("(orientation: portrait)").matches;
    const rotate = this.root.getElementById("rotateSuggestion");
    if (rotate) {
      const active = portrait && ["playing", "countdown", "goal", "paused"].includes(state.phase);
      rotate.hidden = !active;
    }
  }

  destroy() {
    clearInterval(this.timer);
    window.removeEventListener("orientationchange", this.onOrientation);
    window.removeEventListener("resize", this.onResize);
    this.pause?.remove();
    this.fullscreen?.remove();
  }
};
