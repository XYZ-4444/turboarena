"use strict";

// Canvas 2D renderer. Geometry, caches and animation here are visual only.
const StadiumFX = (() => {
  const presets = {
    low:    { detail: 0, texture: 64,  glow: 0, maxParticles: 60,  maxTrail: 8,  burstScale: 0.45 },
    medium: { detail: 1, texture: 128, glow: 1, maxParticles: 150, maxTrail: 14, burstScale: 0.75 },
    high:   { detail: 2, texture: 192, glow: 2, maxParticles: 280, maxTrail: 24, burstScale: 1 },
    ultra:  { detail: 3, texture: 256, glow: 3, maxParticles: 360, maxTrail: 30, burstScale: 1.15 },
  };
  const tau = Math.PI * 2;
  const limit = x => Math.min(1, Math.max(0, x));
  const blue = "#43cdff", amber = "#ff984e";
  function randomSource(seed) {
    return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  }
  function buffer(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d");
  }
  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function stroke(g, path, color, width = 1) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(path);
  }
  function arc(g, x, y, r, color, width, a = 0, b = tau) {
    const p = new Path2D();
    p.arc(x, y, r, a, b);
    stroke(g, p, color, width);
  }
  function gradient(g, x, y, u, v, ...colors) {
    const ramp = g.createLinearGradient(x, y, u, v);
    colors.forEach((color, i) => ramp.addColorStop(i / (colors.length - 1), color));
    return ramp;
  }
  function halo(g, x, y, rx, ry, color, strength) {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, color);
    glow.addColorStop(0.38, color + "66");
    glow.addColorStop(1, color + "00");
    g.globalAlpha *= strength;
    rect(g, -1, -1, 2, 2, glow);
    g.restore();
  }
  function field(p) {
    if (p === TrioArena.pitch) return TrioArena.screenPath();
    const path = new Path2D();
    path.roundRect(p.L, p.T, p.R - p.L, p.B - p.T, p.CORNER);
    return path;
  }

  // Build the architecture in local coordinates, reusing bays on both sides.
  function scenery(g, p, theme, q, random) {
    const { W, H, L, T, B, G1, G2 } = p;
    const warm = theme.id === "desert";
    if (theme.id === "neon") {
      for (const top of [true, false]) {
        g.save();
        if (!top) { g.translate(0, H); g.scale(1, -1); }
        rect(g, 0, 0, W, T, gradient(g, 0, 0, 0, T, "#27234c", "#845292", "#314267"));
        for (let row = 0; row < 3; row++) {
          for (let x = -8; x < W;) {
            const width = 10 + (random() * 27 | 0);
            const y = Math.floor(random() * 25 + row * 8) - 3;
            const color = random() < .4 ? "#ffad68" : row === 2 ? theme.light : blue;
            rect(g, x, y, width, T - y, ["#363663", "#202843", "#0d172c"][row]);
            rect(g, x + width - 5, y, 5, T - y, "#00041777");
            rect(g, x + 5, y - 4, 7, 4, "#111b34");
            if (q.detail && random() < .45) {
              rect(g, x + 6, y - 12, 1, 10, "#151831");
              rect(g, x + 6, y - 13, 1.5, 1.5, "#ff6880");
              rect(g, x, y, width - 5, 1, color);
            }
            for (let i = x + 2; i < x + width - 6; i += 4)
              for (let j = y + 3; j < T; j += 5)
                if (random() < .42) rect(g, i, j, 2, 2, color + (random() < .15 ? "ff" : "79"));
            x += width + 2;
          }
        }
        g.restore();
      }
    }
    for (const k of [-1, 1]) {
      g.save();
      if (k > 0) { g.translate(W, 0); g.scale(-1, 1); }
      for (const top of [true, false]) {
        g.save();
        if (!top) { g.translate(0, H); g.scale(1, -1); }
        g.translate(0, T + 8);
        const height = G1 - T - 18;
        const width = L - 27;
        rect(g, 0, 0, width, height, warm ? "#653c2b" : "#152139");
        for (let x = 0; x < width; x += 9) {
          rect(g, x, 0, 7, height, "#030a16ad");
          for (let y = 3; y < height - 4; y += q.detail ? 6 : 12) {
            if (random() < .12) continue;
            rect(g, x + 1, y, 4, 4, random() < .16 ? (k < 0 ? blue : amber) + "b0" : "#8797b37a");
            if (q.detail > 1) rect(g, x + 3, y + 1, 2, 2, "#fff9de8a");
          }
        }
        for (const y of [0, height / 2, height - 5]) {
          rect(g, 0, y, width, 6, "#020815");
          rect(g, 0, y, width, 1, "#708298");
        }
        rect(g, width, 0, 9, height, "#0b101c");
        rect(g, width + 2, 8, 2, height - 16, k < 0 ? blue : amber);
        g.restore();
      }
      g.restore();
    }
    for (const y of [T - 17, B + 6]) {
      for (const x of [W * .32, W * .68]) {
        rect(g, x - 48, y, 96, 12, "#040815");
        g.fillStyle = theme.light;
        g.textAlign = "center";
        g.font = "italic 900 8px system-ui";
        g.fillText(x < W / 2 ? "TURBO  ///  ARENA" : theme.name.toUpperCase(), x, y + 9);
      }
    }
  }

  function hardware(g, p, theme, q, path) {
    const { L, R, T, B, G1, G2, CX, CY, CENTER_R } = p;
    const warm = theme.id === "desert";
    const metal = warm ? "#896044" : "#34435c";
    const rail = gradient(g, L, 0, R, 0, blue, theme.accent, theme.light, amber);
    stroke(g, path, "#020710", 28);
    stroke(g, path, metal, 24);
    g.setLineDash([37, 4]);
    stroke(g, path, "#121c2a", 21);
    stroke(g, path, "#52647c", 17);
    stroke(g, path, "#08111d", 14);
    g.setLineDash([]);
    stroke(g, path, rail, 5);
    stroke(g, path, "#fffafa", 1.3);
    g.save();
    g.clip(path);
    stroke(g, path, "#000613a6", 24);
    stroke(g, path, "#040c18ae", 13);
    stroke(g, path, rail, 4);
    const lines = "#deeeff88";
    arc(g, CX, CY, CENTER_R, lines, 1.8);
    arc(g, CX, CY, CENTER_R - 6, theme.light + "40", 1.2);
    for (let i = 0; i < 48; i++) {
      const angle = tau * i / 48;
      arc(g, CX, CY, CENTER_R + 6, (i >= 12 && i < 36 ? blue : amber) + "aa",
        i % 6 ? 2 : 6, angle + .015, angle + .086);
    }
    for (const k of [-1, 1]) {
      const x = k < 0 ? L : R, color = k < 0 ? blue : amber;
      halo(g, x, CY, 208, 212, color, .25);
      arc(g, x, CY, p.PEN_W + 37, color + "5c", 2);
      g.setLineDash([9, 7]);
      arc(g, x, CY, p.PEN_W + 50, lines, 1.4);
      g.setLineDash([]);
      for (const y of [T, B]) {
        for (let i = 0; i < 5; i++) {
          const px = x - k * (120 + 12 * i);
          g.save();
          g.translate(px, y === T ? T + 19 : B - 19);
          g.transform(1, 0, k * .55, 1, 0, 0);
          rect(g, 0, -8, 7, 16, color + "7a");
          g.restore();
        }
      }
    }
    g.restore();
    for (const k of [-1, 1]) {
      const color = k < 0 ? blue : amber;
      g.save();
      g.translate(k < 0 ? L : R, G1);
      g.scale(k, 1);
      const h = G2 - G1;
      rect(g, 0, 0, 46, h, "#020815");
      rect(g, 0, 0, 44, h, gradient(g, 0, 0, 45, 0, color + "65", color + "1a", "#00030d"));
      for (let y = 0; y < h; y += 8) rect(g, 0, y, 45, 1, color + "6e");
      for (let x = 4; x < 46; x += 7) rect(g, x, 0, 1, h, color + "78");
      rect(g, 44, 0, 3, h, color);
      for (const y of [0, h]) {
        rect(g, -6, y - 6, 55, 12, "#111d2a");
        rect(g, -4, y - 3, 51, 6, color);
        rect(g, -4, y - 1, 51, 2, "white");
        if (q.glow) halo(g, 0, y, 47, 28, color, .68);
        arc(g, 0, y, 4, "#ffffff", 3);
      }
      rect(g, -2, 3, 4, h - 6, color);
      rect(g, -1, 3, 1.5, h - 6, "#fff");
      g.restore();
    }
  }

  function bake(g, p, theme, quality) {
    const q = presets[quality];
    const path = field(p);
    const random = randomSource(7965 + theme.id.charCodeAt(0));
    const trio = p === TrioArena.pitch;
    g.save();
    if (!trio) scenery(g, p, theme, q, random);
    if (!trio) hardware(g, p, theme, q, path);
    g.restore();
  }

  return { presets, bake };
})();
