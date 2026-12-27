"use strict";

// The host and previews use the same world coordinates. Only the camera
// foreshortens the field, so each player has the same drive to either rival.
const TrioArena = (() => {
  const tau = Math.PI * 2;
  const depth = 350, corner = 108, mouth = 72, post = 4;
  const straight = (depth - corner) / Math.sqrt(3);
  const sx = 1.14, sy = 0.77;
  const teams = [
    { slot: "blue2", label: "P2", color: "#ff902f" },
    null,
    { slot: "orange", label: "P3", color: "#39ff78" },
    null,
    { slot: "blue", label: "P1", color: "#29caff" },
    null,
  ];
  const sides = teams.map((team, i) => {
    const angle = (2 * i - 1) * Math.PI / 6;
    return { ...team, angle, x: Math.cos(angle), y: Math.sin(angle) };
  });
  const goals = sides.filter(s => s.slot);
  const cx = 576, cy = 324;
  const pitch = {
    W: 1152, H: 648, CX: cx, CY: cy, L: cx - 388, R: cx + 388,
    T: cy - depth, B: cy + depth, CORNER: corner, CENTER_R: 61,
    G1: cy - mouth, G2: cy + mouth, PEN_W: 84, PEN_H: 212,
    pads: goals.map(s => [cx + 231 * s.x, cy + 231 * s.y]),
  };
  const spawns = goals.map(s => ({
    slot: s.slot, x: cx + 176 * s.x, y: cy + 176 * s.y,
    a: Math.atan2(-s.y, -s.x), color: s.color,
  }));

  function project(g) {
    g.translate(cx, cy);
    g.scale(sx, sy);
    g.translate(-cx, -cy);
  }

  function contain(e, radius, isBall, impact, score) {
    const x = e.x - cx, y = e.y - cy;
    // Rotational symmetry makes the most outward face the closest one.
    // Beyond its straight section the two adjacent faces share one arc.
    let side, normal = -Infinity;
    for (const s of sides) {
      const distance = x * s.x + y * s.y;
      if (distance > normal) {
        side = s;
        normal = distance;
      }
    }
    // At the midpoint of a corner the closest face normal is 30° off.
    if (normal < (depth - corner) + (corner - radius) * Math.cos(Math.PI / 6)) return;
    const tangent = y * side.x - x * side.y;
    const offset = Math.abs(tangent);
    let nx = side.x, ny = side.y, push = normal + radius - depth;
    let hitPost = false;
    if (offset > straight) {
      const u = normal - (depth - corner), v = Math.sign(tangent) * (offset - straight);
      const d = Math.hypot(u, v);
      push = d + radius - corner;
      nx = (u * side.x - v * side.y) / d;
      ny = (u * side.y + v * side.x) / d;
    } else if (side.slot && offset < mouth + radius + post) {
      const u = depth - normal, v = Math.sign(tangent) * (mouth - offset);
      const d = Math.hypot(u, v);
      if (isBall && offset <= mouth - radius - post) {
        if (normal >= depth) score(side.slot);
        return;
      }
      // The posts are circular. Cars stay on the field at the goal line.
      if (offset > 0 && d < radius + post && u > 0) {
        const overlap = radius + post - d;
        if ((isBall && offset < mouth) || overlap * u / d > push) {
          nx = (u * side.x - v * side.y) / d;
          ny = (u * side.y + v * side.x) / d;
          push = overlap;
          hitPost = true;
        }
      } else if (isBall && offset < mouth && u > 0) return;
    }
    if (push <= 0) return;
    e.x -= nx * (push + 0.001);
    e.y -= ny * (push + 0.001);
    const speed = e.vx * nx + e.vy * ny;
    if (speed <= 0) return;
    impact(e, speed, hitPost);
    const impulse = speed * (isBall ? 1.86 : 1.45);
    e.vx -= nx * impulse;
    e.vy -= ny * impulse;
  }

  const themes = {
    circuit: {
      name: "Neon Cyberpunk", base: "cyber", accent: "#39caff", light: "#84faff",
      description: "Electric blue rails and glowing circuits on midnight steel.",
      floor: ["#103850", "#061122"], rim: "#259bff", seats: "#143459",
    },
    motor: {
      name: "Industrial Mech", base: "desert", accent: "#ffac3c", light: "#ffe5b4",
      description: "Floodlit steel plates, skid marks and striped crash barriers.",
      floor: ["#615c50", "#353637"], rim: "#d88728", seats: "#493b30",
    },
    wave: {
      name: "Synthwave", base: "neon", accent: "#f865db", light: "#5ee7ff",
      description: "A midnight grid surrounded by cyan and pink wireframes.",
      floor: ["#201638", "#080b21"], rim: "#ff4cc5", seats: "#382257",
    },
    turf: {
      name: "Modern Esports Stadium", base: "space", accent: "#85eea7", light: "#e6ffed",
      description: "Striped grass, painted team zones and a packed grandstand.",
      floor: ["#39672e", "#173822"], rim: "#dceaff", seats: "#263750",
    },
  };

  function outline() {
    const path = new Path2D();
    for (const s of sides) {
      const x = (depth - corner) * s.x - straight * s.y;
      const y = (depth - corner) * s.y + straight * s.x;
      path.arc(x, y, corner, s.angle, s.angle + Math.PI / 3);
    }
    path.closePath();
    return path;
  }

  // Painted once per selection / quality change, never in the simulation.
  function paint(g, id, quality) {
    const theme = themes[id];
    const mech = id === "motor", grass = id === "turf", wave = id === "wave";
    const neon = !grass && !mech;
    const path = outline();
    let seed = 27;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const bloom = (color, blur) => {
      g.shadowColor = color;
      g.shadowBlur = quality === "low" ? 0 : blur * g.canvas.width / pitch.W;
    };
    function stroke(p, color, width = 1) {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke(p);
    }
    function line(color, width, ...points) {
      const p = new Path2D();
      p.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
      stroke(p, color, width);
    }
    function ring(x, y, r, color, width = 1, start = 0, end = tau) {
      const p = new Path2D();
      p.arc(x, y, r, start, end);
      stroke(p, color, width);
    }
    function block(x, y, w, h, color) {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    }
    function wash(x, y, radius, color) {
      const grad = g.createRadialGradient(x, y, 0, x, y, radius);
      grad.addColorStop(0, color);
      grad.addColorStop(1, color.slice(0, 7) + "00");
      block(x - radius, y - radius, radius * 2, radius * 2, grad);
    }
    function bank(length, tint) {
      // Tiered spectator bays, access stairs, light banks and LED fascias.
      g.save();
      const w = length / 2;
      block(-w, -114, length, 114, "#060c17");
      for (let j = 0; j < 9; j++) {
        const y = -19 - j * 10;
        block(5 - w, y - 8, length - 10, 8, theme.seats);
        block(6 - w, y - 8, length - 12, 1, tint + "55");
        for (let x = 9 - w; x < w - 9; x += 6) {
          if (Math.abs(x) < 6 || random() < 0.08) continue;
          const h = 3 + random() * 3;
          const color = random() < 0.13 ? tint : random() < 0.5 ? "#8397bf" : "#182130";
          g.globalAlpha = 0.24 + random() * 0.62;
          block(x, y - h, 4, h, color);
          block(x + 1, y - h - 2, 2, 2, "#e5eeff");
          g.globalAlpha = 1;
        }
        block(-4, y - 8, 8, 7, "#313c4a");
        block(-4, y - 8, 8, 1, "#768498");
      }
      const rail = wave ? tint : "#586777";
      line(rail, 1.6, -w, -114, -w, -1, w, -1, w, -114);
      line(rail, 1, -w, -109, w, -109);
      if (wave) {
        for (let x = -w; x < w - 25; x += 27) line(tint + "88", 1, x, -109, x, -19);
      }
      block(2 - w, -17, length - 4, 14, "#030710");
      for (const k of [-1, 1]) {
        const x = k * w * 0.67;
        bloom(tint, 9);
        block(x - 17, -13, 34, 5, tint);
        block(x - 16, -12, 32, 2, "#ecffff");
        g.shadowBlur = 0;
        for (let i = -12; i < 17; i += 6) block(x + i, -13, 1, 5, "#111f32");
      }
      g.font = "900 italic 9px sans-serif";
      g.textAlign = "center";
      g.fillStyle = tint;
      if (length === 154) block(-18, -12, 36, 3, tint);
      else g.fillText(mech ? "/// MOTOR" : "TURBO  //", 0, -7);
      g.restore();
    }

    g.save();
    g.scale(g.canvas.width / pitch.W, g.canvas.height / pitch.H);
    block(0, 0, pitch.W, pitch.H, mech ? "#161616" : "#040917");
    project(g);
    g.translate(cx, cy);
    g.lineJoin = "round";
    for (const k of [-1, 1]) {
      const tint = mech ? "#ffb669" : k < 0 ? "#50bfff" : wave ? "#ff67c9" : "#ffac68";
      for (const v of [-1, 1]) {
        g.save();
        g.translate(k * 335, v * 282);
        g.rotate(k * v * -Math.PI / 3 + (v > 0 ? Math.PI : 0));
        for (const i of [-1, 1]) {
          g.save();
          g.translate(101 * i, 0);
          bank(193, tint);
          g.restore();
        }
        g.restore();
        wash(k * 330, v * 285, 200, tint + "24");
        g.save();
        g.translate(k * 437, v * 102);
        g.rotate(k * Math.PI / 2 - v * k * 0.17);
        bank(185, tint);
        g.restore();
      }
      // Access ramps and floodlight trusses below the seating tiers.
      for (const sign of [-1, 1]) {
        g.save();
        g.translate(sign * 272, k * 338);
        g.rotate(-sign * k * Math.PI / 4);
        block(-60, -32, 120, 64, mech ? "#34302c" : "#111e30");
        for (let x = -52; x < 60; x += 16) {
          line("#849caa44", 3, x, -28, x, 28);
          line("#020a1177", 4, x + 3, -28, x + 3, 28);
        }
        const lamp = mech ? "#ffcb8a" : wave ? tint : "#bfe9ff";
        block(-43, -13, 86, 26, "#050a14");
        bloom(lamp, 12);
        for (let x = -38; x < 38; x += 10) {
          block(x, -8, 7, 6, lamp);
          block(x, 1, 7, 6, lamp);
        }
        g.shadowBlur = 0;
        wash(0, 0, 102, lamp + "38");
        g.restore();
      }
      g.save();
      g.translate(0, k * 386);
      if (k === 1) {
        // Leave the net and its frame clear of the advertising boards.
        for (const sign of [-1, 1]) {
          g.save();
          g.translate(sign * 170, 0);
          g.scale(1, -1);
          bank(154, mech ? "#ffc06b" : theme.light);
          g.restore();
        }
      } else bank(284, mech ? "#ffc06b" : theme.light);
      g.restore();
    }

    // Outer structural ribs, safety glass and illuminated inner edge.
    stroke(path, "#020612", 65);
    stroke(path, wave ? "#be51da" : "#516371", 55);
    stroke(path, mech ? "#303030" : "#0d1a2b", 52);
    g.setLineDash([40, 4]);
    stroke(path, mech ? "#62574b" : theme.seats, 44);
    stroke(path, "#09101a", 38);
    g.setLineDash([]);
    if (mech) {
      g.setLineDash([20, 7]);
      stroke(path, "#928c7e", 36);
      stroke(path, "#504e49", 31);
      g.setLineDash([]);
    }
    stroke(path, "#314252", 20);
    stroke(path, "#080e19", 17);
    g.save();
    g.clip(path);
    const floor = g.createRadialGradient(0, 0, 24, 0, 0, 419);
    floor.addColorStop(0, theme.floor[0]);
    floor.addColorStop(1, theme.floor[1]);
    block(-420, -420, 840, 840, floor);

    if (grass) {
      for (let r = 32; r < 414; r += 80) ring(0, 0, r, "#a2d2471b", 40);
      for (let x = -410; x < 400; x += 102) block(x, -355, 51, 710, "#1028042a");
    } else if (mech) {
      for (let y = -384; y < 380; y += 96) {
        for (let x = -448; x < 400; x += 128) {
          block(x, y, 128, 96, "#141517");
          block(x + 1, y + 1, 126, 94, "#998971");
          block(x + 2, y + 2, 125, 93, random() < 0.5 ? "#484742" : "#55504b");
          wash(x + 10 + random() * 110, y + random() * 96, 100, "#bfa78949");
          for (const u of [6, 122]) for (const v of [6, 90])
            ring(x + u, y + v, 1.2, "#161613aa", 1.5);
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = random() * tau, x = random() * 380 - 190, y = random() * 380 - 190;
        for (const r of [136, 161]) {
          ring(x, y, r, "#120f0e33", 7, a, a + 2.25);
          ring(x, y, r, "#71675744", 1, a, a + 2.25);
        }
      }
    } else {
      const step = wave ? 32 : 58;
      for (let i = -12; i <= 12; i++) {
        const color = wave ? (i % 4 ? "#6982df66" : "#b37dfa85") : "#5793b622";
        line(color, 1, step * i, -380, step * i, 380);
        line(color, 1, -410, step * i, 410, step * i);
      }
      if (wave) {
        wash(-300, 10, 430, "#008dff38");
        wash(330, 0, 430, "#e62b9639");
      }
    }
    if (mech || grass) {
      for (let i = 0; i < 32000; i++) {
        block(random() * 804 - 402, random() * 704 - 352, mech ? 2 : 1, 2,
          random() < 0.5 ? "#fffad915" : "#0000001f");
      }
    }

    for (const s of goals) {
      const c = s.color;
      g.save();
      g.rotate(s.angle);
      const zone = new Path2D();
      zone.moveTo(61, -106);
      zone.lineTo(359, -106);
      zone.lineTo(359, 106);
      zone.lineTo(61, 106);
      zone.lineTo(0, 0);
      zone.closePath();
      if (!grass) {
        g.fillStyle = mech ? "#152e29a3" : wave ? "#10123865" : "#1c718832";
        g.fill(zone);
      }
      for (const k of [-1, 1]) {
        g.save();
        g.scale(1, k);
        if (id === "circuit") {
          for (let i = 0; i < 6; i++) {
            const x = 82 + i * 27, y = 128 + i * 9;
            const end = 306 - 15 * i;
            line("#20cce84d", 1.3, x, 112, x, y, x + 27, y + 27, end, y + 27);
            ring(end, y + 27, 2.5, "#38edf68c");
            ring(x, 111, 2, "#58e9ff8a");
            if (i < 3) {
              const start = 27 + i * 10;
              line("#24afd455", 1, start, 135 + i * 12, start, 207 + i * 12, start + 47, 254 + i * 12);
              ring(start + 47, 254 + i * 12, 2, "#49faff87");
            }
          }
        }
        if (neon) {
          const edge = wave ? (k < 0 ? "#fa42ba" : "#45dcff") : "#4cafff";
          bloom(edge, 9);
          line(edge, 3, 61, 106, 265, 106, 288, 83, 350, 83);
          g.shadowBlur = 0;
          line(wave ? "#ffadf7" : "#c0eeff", 1.2, 65, 112, 267, 112, 290, 89, 350, 89);
        } else {
          g.setLineDash(grass ? [10, 6] : []);
          line("#f8f3db99", grass ? 1.7 : 3, 61, 106, 350, 106);
          g.setLineDash([]);
        }
        g.restore();
      }
      if (grass) {
        ring(depth, 0, 104, c + "8a", 9);
        ring(depth, 0, 115, "#fbffeaaf", 2);
        ring(depth, 0, 77, "#ffffffc9", 2);
        for (const k of [-1, 1])
          line(c + "95", 9, 273, 50 * k, 313, 29 * k, 343, 29 * k);
        ring(0, 0, 43, c + "ab", 14, -0.79, 0.79);
      } else {
        const box = new Path2D("M350 -80 H285 L266 -61 V61 L285 80 H350");
        if (mech) {
          stroke(box, "#161a1c", 13);
          g.setLineDash([6, 6]);
          stroke(box, "#d49831", 10);
          g.setLineDash([]);
        }
        stroke(box, mech ? "#ecd9b37a" : c, 2);
        ring(266, 0, 12, "#eef7ff90", 1.5);
      }
      line(grass ? "#ffffff99" : "#dbffff91", 1.5, 61, 0, depth, 0);
      if (mech) {
        g.save();
        g.clip(path);
        g.setLineDash([10, 6]);
        line("#ef982de0", 7, -344, -152, -344, 152);
        g.setLineDash([]);
        g.restore();
      }
      g.setLineDash(mech ? [22, 8] : grass ? [8, 5] : []);
      line(mech ? "#ffa134bc" : grass ? "#fffce7aa" : wave ? "#ff6ddb" : "#50d5ffa1",
        mech ? 3 : 1.5, -61, 0, -depth, 0);
      g.setLineDash([]);
      for (const r of [7, 14]) ring(-223, 0, r, "#dbf7ff9c", 1.5);
      if (!mech) wash(depth, 0, 162, c + "33");
      g.restore();
    }
    for (const k of [-1, 1]) {
      for (const j of [-1, 1]) {
        wash(248 * k, 289 * j, 182, mech ? "#ffc77e38" : wave ? "#b876ff16" : "#bcf6ff22");
      }
    }
    const center = mech ? "#ffb65a" : wave ? "#ff76d8" : "#defeff";
    bloom(center, neon ? 7 : 0);
    ring(0, 0, pitch.CENTER_R, center, 2.5);
    g.shadowBlur = 0;
    ring(0, 0, 54, wave ? "#65e5ff" : "#d8f6ff88", 1.5);
    ring(0, 0, 9, "#f3fcff", 1.5);
    ring(0, 0, 4, "#f3fcff", 2);
    stroke(path, "#00071555", 16);
    g.restore();

    const perimeter = g.createLinearGradient(-340, 0, 340, 0);
    perimeter.addColorStop(0, neon ? "#28cdff" : theme.rim);
    perimeter.addColorStop(0.48, neon ? "#68aaff" : theme.rim);
    perimeter.addColorStop(1, wave ? theme.rim : neon ? "#ff9245" : theme.rim);
    bloom(theme.rim, neon ? 10 : 3);
    stroke(path, perimeter, neon ? 6 : 3);
    g.shadowBlur = 0;
    stroke(path, mech ? "#221f19" : "#efffff", 1.4);
    for (const s of goals) {
      g.save();
      g.rotate(s.angle);
      g.translate(depth, 0);
      const color = s.color;
      block(0, -mouth, 44, mouth * 2, "#030a15de");
      block(0, -mouth, 44, mouth * 2, color + "31");
      for (let i = 0; i <= 44; i += 7) line(color + "7c", 1, i, -mouth, i, mouth);
      for (let j = -mouth; j <= mouth; j += 8) line(color + "7c", 1, 0, j, 44, j);
      line(color + "bb", 2, 0, -mouth, 44, -mouth, 44, mouth, 0, mouth);
      const frame = new Path2D();
      frame.moveTo(40, -mouth);
      frame.lineTo(0, -mouth);
      frame.lineTo(0, mouth);
      frame.lineTo(40, mouth);
      if (mech) stroke(frame, "#acb2b8", 11);
      bloom(color, 15);
      stroke(frame, color, 8);
      stroke(frame, color, 5);
      stroke(frame, "#ffffff", 2.5);
      g.shadowBlur = 0;
      for (const k of [-1, 1]) ring(0, k * mouth, post, "#ffffff", 3);
      g.restore();
    }
    g.restore();
  }

  // These three screen-space sprites are shared by every pitch and preview.
  function goalLabel(s) {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 192;
    const g = canvas.getContext("2d");
    g.scale(2, 2);
    g.translate(80, 38);
    g.shadowColor = s.color;
    g.shadowBlur = 18;
    g.fillStyle = "#030b17";
    g.strokeStyle = s.color;
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(-60, -18, 120, 36, 7);
    g.fill();
    g.stroke();
    g.fillStyle = s.color;
    g.beginPath();
    g.moveTo(-13, 24);
    g.lineTo(13, 24);
    g.lineTo(0, 41);
    g.fill();
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "900 20px system-ui, sans-serif";
    g.fillText(s.label + " GOAL", 0, 0);
    return canvas;
  }

  function labels(g, ball, cars, compact = false) {
    g.save();
    g.scale(g.canvas.width / pitch.W, g.canvas.height / pitch.H);
    const size = compact ? 1.32 : 1;
    for (const s of goals) {
      const bottom = s.y > 0;
      const x = bottom ? cx : cx + Math.sign(s.x) * 336;
      const tip = bottom ? 587 : 133;
      g.globalAlpha = 1;
      if (bottom && ball) {
        // Let play take priority when a car or the ball enters the goal area.
        if (Math.abs(ball.x - cx) < 76 * size && ball.y > cy + 220) g.globalAlpha = 0.15;
        for (const car of cars) {
          if (Math.abs(car.x - cx) < 82 * size && car.y > cy + 205) g.globalAlpha = 0.15;
        }
      }
      s.sprite ??= goalLabel(s);
      g.drawImage(s.sprite, x - 80 * size, tip - 79 * size, 160 * size, 96 * size);
    }
    g.restore();
  }

  function screenPath() {
    const path = new Path2D();
    path.addPath(outline(), new DOMMatrix([sx, 0, 0, sy, cx, cy]));
    return path;
  }

  return { themes, pitch, spawns, project, contain, paint, labels, screenPath, sx, sy };
})();

if (typeof module !== "undefined") module.exports = TrioArena;
