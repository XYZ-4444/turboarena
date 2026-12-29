"use strict";

window.TurboArenaMobileControls = class TurboArenaMobileControls {
  constructor({ bridge, root = document }) {
    this.bridge = bridge;
    this.root = root;
    this.stickPointer = null;
    this.stickRect = null;
    this.pointers = new Map();
    this.settings = {
      sensitivity: 1,
      stickSize: 1,
      buttonSize: 1,
      leftHanded: false,
      stickX: 0,
      stickY: 0,
      actionsX: 0,
      actionsY: 0,
    };
    this.controls = root.getElementById("touchControls");
    this.zone = root.getElementById("touchStickZone");
    this.stick = root.getElementById("touchStick");
    this.knob = root.getElementById("touchStickKnob");
    this.boost = root.getElementById("touchBoost");
    this.dash = root.getElementById("touchDash");
    this.drift = root.getElementById("touchDrift");
    this.actions = this.controls?.querySelector(".touch-actions");
    this.destroyed = false;
    this.layoutDrag = null;
    this.onSettingsChange = null;
    this.bind();
  }

  setSettings(next) {
    Object.assign(this.settings, next || {});
    const style = document.documentElement.style;
    style.setProperty("--touch-stick-scale", String(this.settings.stickSize));
    style.setProperty("--touch-button-scale", String(this.settings.buttonSize));
    style.setProperty("--touch-stick-x", this.settings.stickX + "px");
    style.setProperty("--touch-stick-y", this.settings.stickY + "px");
    style.setProperty("--touch-actions-x", this.settings.actionsX + "px");
    style.setProperty("--touch-actions-y", this.settings.actionsY + "px");
    this.controls?.classList.toggle("left-handed", this.settings.leftHanded);
  }

  beginLayoutEdit() {
    document.body.classList.add("touch-layout-edit");
    const hint = document.getElementById("touchLayoutHint");
    if (hint) hint.hidden = false;
  }

  endLayoutEdit() {
    document.body.classList.remove("touch-layout-edit");
    const hint = document.getElementById("touchLayoutHint");
    if (hint) hint.hidden = true;
  }

  bind() {
    if (!this.controls || !this.zone || !this.stick || !this.boost || !this.dash) return;
    this.controls.addEventListener("contextmenu", this.prevent);
    this.controls.addEventListener("dragstart", this.prevent);
    this.zone.addEventListener("pointerdown", this.onStickDown);
    this.zone.addEventListener("pointermove", this.onStickMove);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      this.zone.addEventListener(type, this.onStickRelease);
    this.bindButton(this.boost, "boost");
    this.bindButton(this.dash, "dash");
    if (this.drift) this.bindButton(this.drift, "drift");
    this.actions?.addEventListener("pointerdown", this.onActionsDown);
    window.addEventListener("pointermove", this.onLayoutMove);
    window.addEventListener("pointerup", this.onLayoutRelease);
    window.addEventListener("pointercancel", this.onLayoutRelease);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("orientationchange", this.onResize);
  }

  prevent = (event) => event.preventDefault();

  onResize = () => {
    if (this.stickPointer !== null)
      this.stickRect = this.stick.getBoundingClientRect();
  };

  onStickDown = (event) => {
    if (document.body.classList.contains("touch-layout-edit")) {
      this.startLayoutDrag(event, "stick");
      return;
    }
    if (this.stickPointer !== null || event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    this.stickPointer = event.pointerId;
    this.stickRect = this.stick.getBoundingClientRect();
    try { this.zone.setPointerCapture(event.pointerId); } catch {}
    this.updateStick(event);
  };

  onStickMove = (event) => {
    if (this.stickPointer !== event.pointerId) return;
    event.preventDefault();
    this.updateStick(event);
  };

  onStickRelease = (event) => {
    if (this.stickPointer !== event.pointerId) return;
    this.stickPointer = null;
    this.stickRect = null;
    this.bridge.setTouchInput({ x: 0, y: 0, clear: false });
    this.paintStick(0, 0);
  };

  updateStick(event) {
    const rect = this.stickRect;
    if (!rect?.width) return;
    const radius = rect.width * 0.34;
    const dx = (event.clientX - rect.left - rect.width / 2) / radius;
    const dy = (event.clientY - rect.top - rect.height / 2) / radius;
    const mag = Math.hypot(dx, dy);
    const dead = 0.12;
    const clamped = Math.min(1, (mag - dead) / (1 - dead));
    const gain = mag > dead ? clamped / mag : 0;
    const x = Math.max(-1, Math.min(1, dx * gain * this.settings.sensitivity));
    const y = Math.max(-1, Math.min(1, dy * gain * this.settings.sensitivity));
    this.bridge.setTouchInput({ x, y });
    const visual = radius / Math.max(1, mag);
    this.paintStick(dx * visual, dy * visual);
  }

  onActionsDown = (event) => {
    if (!document.body.classList.contains("touch-layout-edit")) return;
    event.preventDefault();
    event.stopPropagation();
    this.startLayoutDrag(event, "actions");
  };

  startLayoutDrag(event, target) {
    event.preventDefault();
    event.stopPropagation();
    this.layoutDrag = {
      target,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: target === "stick" ? this.settings.stickX : this.settings.actionsX,
      y: target === "stick" ? this.settings.stickY : this.settings.actionsY,
    };
    try { (event.currentTarget || this.controls).setPointerCapture(event.pointerId); } catch {}
  }

  onLayoutMove = (event) => {
    if (!this.layoutDrag || this.layoutDrag.pointer !== event.pointerId) return;
    event.preventDefault();
    const x = Math.max(-240, Math.min(240, this.layoutDrag.x + event.clientX - this.layoutDrag.startX));
    const y = Math.max(-120, Math.min(120, this.layoutDrag.y + event.clientY - this.layoutDrag.startY));
    if (this.layoutDrag.target === "stick") {
      this.settings.stickX = x;
      this.settings.stickY = y;
    } else {
      this.settings.actionsX = x;
      this.settings.actionsY = y;
    }
    this.setSettings(this.settings);
    this.onSettingsChange?.(this.settings);
  };

  onLayoutRelease = (event) => {
    if (!this.layoutDrag || this.layoutDrag.pointer !== event.pointerId) return;
    this.layoutDrag = null;
    this.onSettingsChange?.(this.settings);
  };

  paintStick(x, y) {
    if (this.knob) this.knob.style.transform = "translate(" + x + "px," + y + "px)";
    this.stick?.classList.toggle("active", this.stickPointer !== null);
  }

  bindButton(button, control) {
    button.addEventListener("pointerdown", (event) => {
      if (document.body.classList.contains("touch-layout-edit")) {
        event.preventDefault();
        event.stopPropagation();
        this.startLayoutDrag(event, "actions");
        return;
      }
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      try { button.setPointerCapture(event.pointerId); } catch {}
      this.pointers.set(event.pointerId, control);
      this.syncButtons();
      if (control === "dash") {
        this.bridge.setTouchInput({ dashTap: true });
        try { navigator.vibrate?.(10); } catch {}
      } else if (control === "boost") {
        try { navigator.vibrate?.(6); } catch {}
      }
    });
    const release = (event) => {
      if (this.pointers.delete(event.pointerId)) this.syncButtons();
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      button.addEventListener(type, release);
  }

  syncButtons() {
    const values = [...this.pointers.values()];
    const boost = values.includes("boost");
    const dash = values.includes("dash");
    const drift = values.includes("drift");
    this.bridge.setTouchInput({ boost, dash, drift });
    this.boost?.classList.toggle("pressed", boost);
    this.dash?.classList.toggle("pressed", dash);
    this.drift?.classList.toggle("pressed", drift);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.controls?.removeEventListener("contextmenu", this.prevent);
    this.controls?.removeEventListener("dragstart", this.prevent);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("orientationchange", this.onResize);
    window.removeEventListener("pointermove", this.onLayoutMove);
    window.removeEventListener("pointerup", this.onLayoutRelease);
    window.removeEventListener("pointercancel", this.onLayoutRelease);
    this.actions?.removeEventListener("pointerdown", this.onActionsDown);
    this.bridge.clearTouchInput();
  }
};
