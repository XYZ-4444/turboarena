"use strict";

window.TurboArenaMobileSettings = class TurboArenaMobileSettings {
  constructor({ controls, root = document }) {
    this.controls = controls;
    this.root = root;
    this.key = "turbo-arena-mobile-settings-v2";
    this.settings = {
      sensitivity: 1,
      stickSize: 1,
      buttonSize: 1,
      leftHanded: false,
      driftEnabled: true,
      stickX: 0,
      stickY: 0,
      actionsX: 0,
      actionsY: 0,
      graphics: "auto",
    };
    this.load();
    this.controls.onSettingsChange = (settings) => {
      Object.assign(this.settings, settings);
      this.save();
    };
    this.apply();
    this.bind();
  }

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.key) || "{}");
      const clamp = (value, min, max, fallback) =>
        Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
      this.settings.sensitivity = clamp(saved.sensitivity, 0.5, 2, 1);
      this.settings.stickSize = clamp(saved.stickSize, 0.7, 1.35, 1);
      this.settings.buttonSize = clamp(saved.buttonSize, 0.7, 1.35, 1);
      this.settings.leftHanded = saved.leftHanded === true;
      this.settings.driftEnabled =
        typeof saved.driftEnabled === "boolean" ? saved.driftEnabled : true;
      this.settings.stickX = clamp(saved.stickX, -240, 240, 0);
      this.settings.stickY = clamp(saved.stickY, -120, 120, 0);
      this.settings.actionsX = clamp(saved.actionsX, -240, 240, 0);
      this.settings.actionsY = clamp(saved.actionsY, -120, 120, 0);
      if (["auto", "low", "medium", "high"].includes(saved.graphics))
        this.settings.graphics = saved.graphics;
    } catch {}
  }

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.settings));
    } catch {}
  }

  apply() {
    this.controls.setSettings(this.settings);
    const drift = this.root.getElementById("touchDrift");
    if (drift) drift.hidden = !this.settings.driftEnabled;
    const inputs = {
      touchSensitivity: this.settings.sensitivity,
      touchStickSize: this.settings.stickSize,
      touchButtonSize: this.settings.buttonSize,
    };
    for (const [id, value] of Object.entries(inputs)) {
      const input = this.root.getElementById(id);
      if (input) input.value = String(value);
    }
    const left = this.root.getElementById("touchLeftHand");
    if (left) left.checked = this.settings.leftHanded;
    const driftEnabled = this.root.getElementById("touchDriftEnabled");
    if (driftEnabled) driftEnabled.checked = this.settings.driftEnabled;
  }

  bind() {
    const bindRange = (id, key, min, max) => {
      const input = this.root.getElementById(id);
      if (!input) return;
      input.oninput = () => {
        const value = Number(input.value);
        this.settings[key] = Number.isFinite(value)
          ? Math.max(min, Math.min(max, value))
          : 1;
        this.apply();
        this.save();
      };
    };
    bindRange("touchSensitivity", "sensitivity", 0.5, 2);
    bindRange("touchStickSize", "stickSize", 0.7, 1.35);
    bindRange("touchButtonSize", "buttonSize", 0.7, 1.35);
    const left = this.root.getElementById("touchLeftHand");
    if (left) left.onchange = () => {
      this.settings.leftHanded = left.checked;
      this.apply();
      this.save();
    };
    const drift = this.root.getElementById("touchDriftEnabled");
    if (drift) drift.onchange = () => {
      this.settings.driftEnabled = drift.checked;
      this.apply();
      this.save();
    };
    const edit = this.root.getElementById("touchEditLayout");
    if (edit) edit.onclick = () => this.controls.beginLayoutEdit();
    const done = this.root.getElementById("touchLayoutDone");
    if (done) done.onclick = () => {
      this.controls.endLayoutEdit();
      this.save();
    };
    const graphics = this.root.getElementById("graphics");
    if (graphics) graphics.addEventListener("change", () => {
      this.settings.graphics = graphics.value;
      this.save();
    });
  }
};
