/* Spatial map of the real system. Canvas only: no library, no network. */
(() => {
  "use strict";

  const GROUPS = [
    ["sources", "Published statistics", "GDV, Destatis, KBA, Eurostat, EIOPA and BKA", "#8eb6ff"],
    ["tables", "Tables", "Districts, Europe and Fraud", "#5ee0d0"],
    ["models", "Models", "Regionalklasse and Anomaly", "#f0b46a"],
    ["surface", "Site", "API, Dashboards and the Agent. These are the ClaimGuard pages.", "#d7c4ff"],
    ["jobs", "Jobs", "The four workflows on this page: Claim intake, App events, Weekly drift and Red queue", "#8ee0a8"],
  ];

  const NODES = [
    ["gdv", "GDV", "Regionalklassen, the price classes the model explains.", "sources", -250, 80, -260],
    ["destatis", "Destatis", "Population and injury accidents.", "sources", -150, 150, -250],
    ["kba", "KBA", "Vehicle stock, and the fleet used for the drift check.", "sources", -50, 180, -240],
    ["eurostat", "Eurostat", "Road deaths and passenger cars per person.", "sources", 50, 180, -240],
    ["eiopa", "EIOPA", "Non-life premiums and the claims ratio.", "sources", 150, 150, -250],
    ["bka", "BKA", "Police-recorded insurance fraud.", "sources", 250, 80, -260],
    ["districts", "Districts", "400 districts joined to classes, accidents and cars.", "tables", -150, -20, -70],
    ["europe", "Europe", "Country comparison for roads and insurance.", "tables", 0, 40, -40],
    ["fraud", "Fraud", "Published fraud figures and the ten red-flag rules.", "tables", 150, -20, -70],
    ["regional", "Regionalklasse", "Predicts a district class from public data, checked on unseen Bundesländer.", "models", -100, 90, 70],
    ["anomaly", "Anomaly", "Isolation Forest. A second look, not a fraud verdict.", "models", 100, 90, 70],
    ["api", "API", "Serves the maps, the scores, the models and the agent.", "surface", 0, -10, 190],
    ["site", "Dashboards", "The pages a visitor reads.", "surface", -180, -90, 230],
    ["agent", "Agent", "Twelve tools over the data, the models and the documents, with citations.", "surface", 180, -90, 230],
    ["intake", "Claim intake", "A claim arrives, is scored, and an investigator note is written.", "jobs", -160, 50, 340],
    ["events", "App events", "Claims the site itself pushes into the same path.", "jobs", -55, 130, 360],
    ["drift", "Weekly drift", "Once a week, asks whether the model should be retrained.", "jobs", 55, 130, 360],
    ["digest", "Red queue", "Once a day, lists claims waiting for an investigator.", "jobs", 160, 50, 340],
  ].map(([id, label, blurb, group, x, y, z]) => ({ id, label, blurb, group, x, y, z }));

  const EDGES = [
    ["gdv", "districts"], ["destatis", "districts"], ["kba", "districts"],
    ["eurostat", "europe"], ["eiopa", "europe"], ["bka", "fraud"],
    ["districts", "regional"], ["fraud", "anomaly"],
    ["districts", "api"], ["europe", "api"], ["fraud", "api"],
    ["regional", "api"], ["anomaly", "api"],
    ["api", "site"], ["api", "agent"],
    ["api", "intake"], ["api", "events"], ["api", "drift"], ["api", "digest"],
  ];

  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const ICON = {
    gdv: "#8eb6ff", destatis: "#7ddeb0", kba: "#f0c14b", eurostat: "#67d4ff", eiopa: "#f0d78c", bka: "#ff9b8a",
    districts: "#8aa2ff", europe: "#5ee0d0", fraud: "#ff8a6a",
    regional: "#f0b46a", anomaly: "#d2a8ff",
    api: "#7ee0c8", site: "#9ec1ff", agent: "#d7c4ff",
    intake: "#8ee0a8", events: "#ffe08a", drift: "#7ad7ff", digest: "#ff9aa8",
  };
  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  let rotY = -0.42;
  let rotX = 0.22;
  let zoom = 1;
  let selected = "api";
  const stars = Array.from({ length: 90 }, (_, i) => {
    const a = (i * 2.399) % (Math.PI * 2);
    const b = ((i * 17) % 50) / 50 - 0.5;
    const r = 420 + (i % 7) * 18;
    return { x: Math.cos(a) * r, y: b * 280, z: Math.sin(a) * r };
  });
  const t = (s) => window.CG_I18N?.t(s) ?? s;

  function pane(g, x, y, w, h) {
    g.moveTo(x, y);
    g.lineTo(x + w, y);
    g.lineTo(x + w, y + h);
    g.lineTo(x, y + h);
    g.closePath();
  }

  const GLYPH = {
    gdv(g) {
      g.moveTo(0, -11); g.lineTo(9, -7); g.lineTo(9, 2);
      g.quadraticCurveTo(9, 10, 0, 12); g.quadraticCurveTo(-9, 10, -9, 2);
      g.lineTo(-9, -7); g.closePath();
      g.moveTo(-4, -1); g.lineTo(4, -1);
      g.moveTo(-4, 3); g.lineTo(2, 3);
    },
    destatis(g) {
      pane(g, -10, 1, 5, 8); pane(g, -2.5, -5, 5, 14); pane(g, 5, -10, 5, 19);
    },
    kba(g) {
      g.moveTo(-11, 2); g.lineTo(-7, 2); g.lineTo(-4, -4); g.lineTo(4, -4); g.lineTo(7, 2); g.lineTo(11, 2);
      g.lineTo(11, 6); g.lineTo(-11, 6); g.closePath();
      g.moveTo(-3.7, 6); g.arc(-6, 6, 2.3, 0, Math.PI * 2);
      g.moveTo(8.3, 6); g.arc(6, 6, 2.3, 0, Math.PI * 2);
    },
    eurostat(g) {
      g.arc(0, 0, 9, 0, Math.PI * 2);
      g.moveTo(-9, 0); g.lineTo(9, 0);
      g.moveTo(0, -9); g.bezierCurveTo(5, -5, 5, 5, 0, 9);
      g.moveTo(0, -9); g.bezierCurveTo(-5, -5, -5, 5, 0, 9);
    },
    eiopa(g) {
      g.moveTo(7, -7); g.bezierCurveTo(-1, -12, -10, -6, -8, 0);
      g.bezierCurveTo(-10, 6, -1, 12, 7, 7);
      g.moveTo(-9, -2); g.lineTo(5, -2);
      g.moveTo(-9, 3); g.lineTo(4, 3);
    },
    bka(g) {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 ? 4.2 : 10;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    },
    districts(g) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) pane(g, -10 + c * 7, -10 + r * 7, 5.2, 5.2);
      }
    },
    europe(g) {
      g.moveTo(-10, -8); g.lineTo(3, -8); g.lineTo(10, -1); g.lineTo(10, 8); g.lineTo(-10, 8); g.closePath();
      g.moveTo(3, -8); g.lineTo(3, -1); g.lineTo(10, -1);
    },
    fraud(g) {
      g.moveTo(0, -11); g.lineTo(10, 9); g.lineTo(-10, 9); g.closePath();
      g.moveTo(0, -4); g.lineTo(0, 3);
      g.moveTo(0, 6.2); g.arc(0, 6.2, 0.7, 0, Math.PI * 2);
    },
    regional(g) {
      g.moveTo(-10, 8); g.lineTo(10, 8);
      g.moveTo(-10, 8); g.lineTo(-10, -8);
      g.moveTo(-8, 5); g.lineTo(-2, 1); g.lineTo(2, 3); g.lineTo(8, -6);
    },
    anomaly(g) {
      g.arc(-2, -2, 6.2, 0, Math.PI * 2);
      g.moveTo(2.6, 2.6); g.lineTo(10, 10);
    },
    api(g) {
      g.moveTo(-4, -11); g.quadraticCurveTo(-9, -11, -9, -6); g.lineTo(-9, -2);
      g.quadraticCurveTo(-9, 0, -12, 0); g.quadraticCurveTo(-9, 0, -9, 2);
      g.lineTo(-9, 6); g.quadraticCurveTo(-9, 11, -4, 11);
      g.moveTo(4, -11); g.quadraticCurveTo(9, -11, 9, -6); g.lineTo(9, -2);
      g.quadraticCurveTo(9, 0, 12, 0); g.quadraticCurveTo(9, 0, 9, 2);
      g.lineTo(9, 6); g.quadraticCurveTo(9, 11, 4, 11);
    },
    site(g) {
      pane(g, -10, -10, 8, 8); pane(g, 2, -10, 8, 8); pane(g, -10, 2, 8, 8); pane(g, 2, 2, 8, 8);
    },
    agent(g) {
      g.arc(0, -5, 3.5, 0, Math.PI * 2);
      g.moveTo(-8, 11); g.quadraticCurveTo(-8, 1, 0, 1); g.quadraticCurveTo(8, 1, 8, 11);
    },
    intake(g) {
      g.moveTo(-10, 0); g.lineTo(-10, 10); g.lineTo(10, 10); g.lineTo(10, 0);
      g.moveTo(-10, 0); g.lineTo(-4, 4); g.lineTo(4, 4); g.lineTo(10, 0);
      g.moveTo(0, -11); g.lineTo(0, -2);
      g.moveTo(-3.2, -5); g.lineTo(0, -2); g.lineTo(3.2, -5);
    },
    events(g) {
      g.moveTo(2, -11); g.lineTo(-6, 1); g.lineTo(-1, 1); g.lineTo(-3, 11); g.lineTo(7, -2); g.lineTo(1, -2); g.closePath();
    },
    drift(g) {
      g.arc(0, 0, 7, 0.7, Math.PI * 1.85);
      g.moveTo(5.2, -6.2); g.lineTo(8.5, -1.2); g.lineTo(2.4, -2.2);
    },
    digest(g) {
      [-10, -2, 6].forEach((y) => {
        pane(g, -10, y, 4, 4);
        g.moveTo(-3, y + 2); g.lineTo(10, y + 2);
      });
    },
  };

  function drawIcon(g, id, x, y, px, on) {
    const color = ICON[id] || "#dce6f2";
    const glow = g.createRadialGradient(x, y, px * 0.05, x, y, px * 1.05);
    glow.addColorStop(0, rgba(color, on ? 0.5 : 0.32));
    glow.addColorStop(1, rgba(color, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, px * 1.05, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(x, y);
    g.scale(px / 24, px / 24);
    g.lineWidth = on ? 1.9 : 1.55;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = on ? "#ffffff" : color;
    if (id === "destatis") {
      [[-10, 1, 5, 8, "#7ddeb0"], [-2.5, -5, 5, 14, "#67d4ff"], [5, -10, 5, 19, "#8eb6ff"]].forEach(([bx, by, bw, bh, c]) => {
        g.beginPath(); pane(g, bx, by, bw, bh); g.strokeStyle = on ? "#ffffff" : c; g.stroke();
      });
    } else if (id === "districts") {
      const ramp = ["#6f8cff", "#8eb6ff", "#5ee0d0", "#7ddeb0", "#f0c14b", "#f0b46a", "#ff8a6a", "#ff9aa8", "#d2a8ff"];
      let i = 0;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          g.beginPath(); pane(g, -10 + c * 7, -10 + r * 7, 5.2, 5.2);
          g.strokeStyle = on ? "#ffffff" : ramp[i++]; g.stroke();
        }
      }
    } else if (id === "site") {
      ["#8eb6ff", "#7ddeb0", "#f0c14b", "#d2a8ff"].forEach((c, i) => {
        const col = i % 2;
        const row = i < 2 ? 0 : 1;
        g.beginPath(); pane(g, -10 + col * 12, -10 + row * 12, 8, 8);
        g.strokeStyle = on ? "#ffffff" : c; g.stroke();
      });
    } else {
      g.beginPath();
      (GLYPH[id] || GLYPH.api)(g);
      g.stroke();
    }
    g.restore();
  }
  const stage = () => document.getElementById("system-stage");
  const canvas = () => document.getElementById("system-canvas");

  function project(p, w, h) {
    const cy = Math.cos(rotY);
    const sy = Math.sin(rotY);
    const cx = Math.cos(rotX);
    const sx = Math.sin(rotX);
    const px = p.x * 0.62;
    const py = p.y * 0.62;
    const pz = p.z * 0.78;
    const x1 = px * cy - pz * sy;
    const z1 = px * sy + pz * cy;
    const y2 = py * cx - z1 * sx;
    const z2 = py * sx + z1 * cx;
    const s = (720 / (720 + z2)) * zoom;
    return { x: w / 2 + x1 * s, y: h / 2 + y2 * s * 0.92, s, z: z2 };
  }

  function layout(w, h) {
    const raw = NODES.map((n) => ({ n, p: project(n, w, h) }));
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    raw.forEach(({ p }) => {
      minX = Math.min(minX, p.x - 72);
      maxX = Math.max(maxX, p.x + 72);
      minY = Math.min(minY, p.y - 36);
      maxY = Math.max(maxY, p.y + 22);
    });
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const margin = 28;
    const fit = Math.min((w - margin * 2) / bw, (h - margin * 2) / bh);
    const scale = Math.max(0.7, Math.min(fit, 1.08));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    return raw.map(({ n, p }) => ({
      n,
      p: {
        x: w / 2 + (p.x - cx) * scale,
        y: h / 2 + (p.y - cy) * scale,
        s: p.s * scale,
        z: p.z,
      },
    }));
  }

  function paintDetail() {
    const node = byId[selected];
    const box = document.getElementById("system-detail");
    if (!box || !node) return;
    box.innerHTML = `<span class="system-k">${t(GROUPS.find((g) => g[0] === node.group)[1])}</span><b>${t(node.label)}</b><p>${t(node.blurb)}</p>`;
  }

  function paintLegend() {
    const box = document.getElementById("system-legend");
    if (!box) return;
    box.innerHTML = GROUPS.map(([, name, hint, color]) => `<span><i style="background:${color}"></i><b>${t(name)}</b><em>${t(hint)}</em></span>`).join("");
  }

  function frame() {
    const c = canvas();
    const host = stage();
    if (!c || !host) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (c.width !== Math.floor(w * dpr) || c.height !== Math.floor(h * dpr)) {
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
    }
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const bg = g.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, "#172033");
    bg.addColorStop(1, "#0c111a");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const pts = stars.map((p) => project(p, w, h)).sort((a, b) => a.z - b.z);
    pts.forEach((p) => {
      g.globalAlpha = 0.18 + p.s * 0.25;
      g.fillStyle = "#d5deee";
      g.beginPath();
      g.arc(p.x, p.y, Math.max(0.4, p.s * 1.1), 0, Math.PI * 2);
      g.fill();
    });
    g.globalAlpha = 1;

    const placed = layout(w, h);
    const at = Object.fromEntries(placed.map(({ n, p }) => [n.id, p]));
    GROUPS.forEach(([id, name, , color]) => {
      const members = placed.filter(({ n }) => n.group === id);
      if (!members.length) return;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      members.forEach(({ p }) => {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      });
      const pad = 28;
      g.save();
      g.strokeStyle = color;
      g.globalAlpha = 0.45;
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(minX - pad, minY - pad - 6, maxX - minX + pad * 2, maxY - minY + pad * 2 + 10, 12);
      g.stroke();
      g.globalAlpha = 1;
      g.font = "600 10px Inter, sans-serif";
      g.fillStyle = color;
      g.textAlign = "left";
      g.fillText(t(name).toUpperCase(), minX - pad + 8, minY - pad + 6);
      g.restore();
    });
    g.lineCap = "round";
    EDGES.forEach(([a, b]) => {
      const p = at[a];
      const q = at[b];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const sign = ((a.charCodeAt(0) + b.charCodeAt(0)) % 2 ? 1 : -1);
      const bend = Math.min(22, len * 0.09) * sign;
      const cx = (p.x + q.x) / 2 + (-dy / len) * bend;
      const cy = (p.y + q.y) / 2 + (dx / len) * bend;
      const lit = a === selected || b === selected;
      const grad = g.createLinearGradient(p.x, p.y, q.x, q.y);
      grad.addColorStop(0, rgba(ICON[a], lit ? 0.35 : 0.16));
      grad.addColorStop(0.5, rgba(ICON[b], lit ? 0.7 : 0.38));
      grad.addColorStop(1, rgba(ICON[b], lit ? 0.95 : 0.62));
      g.strokeStyle = grad;
      g.lineWidth = lit ? 1.8 : 1.15;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.quadraticCurveTo(cx, cy, q.x, q.y);
      g.stroke();
    });

    const taken = [];
    placed.sort((a, b) => a.p.z - b.p.z).forEach(({ n, p }) => {
      const on = n.id === selected;
      const px = 22 * Math.max(0.82, Math.min(1.45, p.s));
      drawIcon(g, n.id, p.x, p.y, px, on);
      const label = t(n.label);
      g.font = `${on ? 600 : 500} ${Math.max(11, 12 * Math.min(1.2, p.s))}px Inter, sans-serif`;
      const tw = g.measureText(label).width;
      const top = p.y - px / 2 - 16;
      const box = { x: p.x - tw / 2 - 3, y: top, w: tw + 6, h: 15 };
      const clear = on || !taken.some((b) => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h);
      if (clear) {
        taken.push(box);
        g.fillStyle = on ? "#ffffff" : (ICON[n.id] || "#eef2f8");
        g.textAlign = "center";
        g.fillText(label, p.x, p.y - px / 2 - 5);
      }
    });
  }

  function hit(ev) {
    const c = canvas();
    const rect = c.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    const w = rect.width;
    const h = rect.height;
    let best = null;
    let bestD = 22 * zoom;
    layout(w, h).forEach(({ n, p }) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = n.id; bestD = d; }
    });
    return best;
  }

  function bind() {
    const c = canvas();
    if (!c || c.dataset.bound) return;
    c.dataset.bound = "1";
    let drag = null;
    const pointers = new Map();
    let pinch = null;
    const clampZoom = (z) => Math.max(0.55, Math.min(2.8, z));
    c.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      zoom = clampZoom(zoom * Math.exp(-ev.deltaY * 0.0014));
      frame();
    }, { passive: false });
    c.addEventListener("pointerdown", (ev) => {
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      c.setPointerCapture(ev.pointerId);
      if (pointers.size === 1) drag = { x: ev.clientX, y: ev.clientY, rotY, rotX, moved: false };
    });
    c.addEventListener("pointermove", (ev) => {
      if (!pointers.has(ev.pointerId)) return;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (!pinch) pinch = { dist, zoom };
        zoom = clampZoom(pinch.zoom * (dist / pinch.dist));
        drag = null;
        frame();
        return;
      }
      if (!drag) return;
      const dx = ev.clientX - drag.x;
      const dy = ev.clientY - drag.y;
      if (Math.hypot(dx, dy) > 3) drag.moved = true;
      rotY = drag.rotY + dx * 0.005;
      rotX = Math.max(-0.6, Math.min(0.7, drag.rotX + dy * 0.004));
      frame();
    });
    c.addEventListener("pointerup", (ev) => {
      pointers.delete(ev.pointerId);
      pinch = null;
      if (drag && !drag.moved) {
        const id = hit(ev);
        if (id) { selected = id; paintDetail(); frame(); }
      }
      drag = null;
    });
    c.addEventListener("pointercancel", (ev) => {
      pointers.delete(ev.pointerId);
      pinch = null;
      drag = null;
    });
  }

  window.CG_SYSTEM = {
    start() {
      bind();
      paintLegend();
      paintDetail();
      frame();
    },
    resize() { frame(); },
    relabel() { paintLegend(); paintDetail(); frame(); },
  };
})();

/* Shown on the n8n workflows list. The workflow cards stay underneath. */
(() => {
  "use strict";
  const KEY = "cg-connect-hidden";

  const css = `
    #cg-connect { margin: 0 0 18px; border: 1px solid rgba(255,255,255,.1); border-radius: 12px; overflow: hidden; background: #0c111a; color: #e8eef8; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
    #cg-connect .cg-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; padding: 12px 14px 0; }
    #cg-connect h2 { margin: 0; font-size: 15px; font-weight: 650; letter-spacing: 0; }
    #cg-connect .cg-lede { margin: 4px 0 0; color: #9aabc4; font-size: 12.5px; line-height: 1.45; max-width: 78ch; }
    #cg-connect button { border: 1px solid rgba(255,255,255,.16); background: transparent; color: #d5deee; border-radius: 8px; padding: 4px 10px; font: 600 12px/1.2 inherit; cursor: pointer; }
    #cg-connect .cg-bar { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; }
    #cg-connect .cg-bar[hidden], #cg-connect .cg-body[hidden] { display: none !important; }
    #system-stage { position: relative; height: 420px; background: #0c111a; }
    #system-canvas { width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
    #system-canvas:active { cursor: grabbing; }
    #system-detail { position: absolute; right: 12px; top: 12px; max-width: min(320px, calc(100% - 24px)); padding: 10px 12px; border: 1px solid rgba(255,255,255,.12); border-radius: 10px; background: rgba(12,17,26,.78); pointer-events: none; }
    #system-detail .system-k { display: block; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #9aabc4; }
    #system-detail b { display: block; margin-top: 2px; font-size: 14px; }
    #system-detail p { margin: 4px 0 0; color: #c5d0e0; font-size: 12.5px; line-height: 1.45; }
    #system-legend { display: flex; flex-direction: column; gap: 6px; padding: 4px 14px 14px; }
    #system-legend span { display: flex; align-items: baseline; gap: 8px; }
    #system-legend i { width: 8px; height: 8px; border-radius: 99px; flex: none; transform: translateY(1px); }
    #system-legend b { font-size: 12px; font-weight: 650; flex: none; }
    #system-legend em { color: #c5d0e0; font-style: normal; font-size: 12px; line-height: 1.4; }
    @media (max-width: 720px) { #system-stage { height: 320px; } #system-legend em { display: none; } }
  `;

  function onList() {
    const path = location.pathname.replace(/\/$/, "");
    return path === "/home/workflows" || /^\/projects\/[^/]+\/workflows$/.test(path);
  }

  function findSpot() {
    const list = document.querySelector("[data-test-id='resources-list-wrapper']");
    const search = document.querySelector("[data-test-id='resources-list-search']");
    if (!list) return null;
    if (!search) return { parent: list.parentElement, before: list };
    let branch = search;
    while (branch.parentElement && !branch.parentElement.contains(list)) branch = branch.parentElement;
    const parent = branch.parentElement;
    if (!parent) return { parent: list.parentElement, before: list };
    let before = list;
    while (before.parentElement && before.parentElement !== parent) before = before.parentElement;
    return { parent, before };
  }

  function build() {
    if (!document.getElementById("cg-connect-style")) {
      const style = document.createElement("style");
      style.id = "cg-connect-style";
      style.textContent = css;
      document.head.appendChild(style);
    }
    const host = document.createElement("section");
    host.id = "cg-connect";
    host.innerHTML = `
      <div class="cg-bar" hidden>
        <strong>How it connects</strong>
        <button type="button" data-show>Show</button>
      </div>
      <div class="cg-body">
        <div class="cg-head">
          <div>
            <h2>How it connects</h2>
            <p class="cg-lede">Drag to turn it. Scroll to zoom. Click a symbol to read its role.</p>
          </div>
          <button type="button" data-hide>Hide</button>
        </div>
        <div id="system-stage"><canvas id="system-canvas" aria-hidden="true"></canvas><div id="system-detail"></div></div>
        <div id="system-legend"></div>
      </div>`;
    host.querySelector("[data-hide]").addEventListener("click", () => setHidden(true));
    host.querySelector("[data-show]").addEventListener("click", () => setHidden(false));
    return host;
  }

  function setHidden(hidden) {
    sessionStorage.setItem(KEY, hidden ? "1" : "0");
    const host = document.getElementById("cg-connect");
    if (!host) return;
    host.querySelector(".cg-bar").hidden = !hidden;
    host.querySelector(".cg-body").hidden = hidden;
    if (!hidden) requestAnimationFrame(() => window.CG_SYSTEM?.resize());
  }

  function nameTitle() {
    if (!onList()) return;
    const main = [...document.querySelectorAll("#app main")].find((m) => m.getBoundingClientRect().width > 240);
    if (!main) return;
    const heading = main.querySelector("[data-test-id='project-name']")
      || [...main.querySelectorAll("h1, h2")].find((h) => h.textContent.trim() === "Overview");
    if (!heading) return;
    const text = [...heading.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim() === "Overview");
    if (text) text.nodeValue = "ClaimGuard workflows";
    else if (heading.textContent.trim() === "Overview") heading.textContent = "ClaimGuard workflows";
  }

  function sync() {
    const host = document.getElementById("cg-connect");
    if (!onList()) {
      host?.remove();
      return;
    }
    const spot = findSpot();
    if (!spot?.parent || !spot.before) {
      host?.remove();
      return;
    }
    const el = host || build();
    if (el.parentElement !== spot.parent || el.nextElementSibling !== spot.before) spot.parent.insertBefore(el, spot.before);
    if (!el.dataset.ready) {
      el.dataset.ready = "1";
      window.CG_SYSTEM?.start();
      if (sessionStorage.getItem(KEY) === "1") setHidden(true);
    }
  }

  for (const name of ["pushState", "replaceState"]) {
    const orig = history[name];
    history[name] = function () {
      const result = orig.apply(this, arguments);
      schedule();
      return result;
    };
  }
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; sync(); nameTitle(); });
  }
  window.addEventListener("popstate", schedule);
  const watch = () => {
    const app = document.getElementById("app");
    if (!app) return;
    new MutationObserver(() => schedule()).observe(app, { childList: true, subtree: true });
    schedule();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
})();

/* Right-hand execution log for the plant workflow. Does not change the canvas. */
(() => {
  "use strict";
  const ID = "R7fSNgQ3B5dU5mWd";
  const ORDER = [
    "Build", "Build order", "Axle tests", "EDA", "HV10 model", "SEM images", "U-Net", "Microscope",
    "Textbooks", "Passages", "Standards library", "Knowledge graph", "Case team", "Critic",
    "SAP plan", "Release gate", "Quality build", "Heat routes", "WI-HT gate", "Cortex build",
    "SAST", "Security build", "Prometheus", "Plant board"
  ];
  const EXPLAIN = {
    "Build": "Start of the build. This is not a question.",
    "Build order": "Axle tests, the microscope, and the textbooks become the three live sites. Prometheus watches those three. The plant board is last.",
    "Axle tests": "385,000 HV10 and bending tests on 4Cr13 axle steel. The hardness reading starts from this table.",
    "EDA": "First study of that table: chemistry, heat treatment, mean HV10, and the ductile and brittle shares.",
    "HV10 model": "The public desk uses mean HV10 only. Ductile percent is a straight line of hardness. Brittle percent is 100 minus ductile. The notebook model also needs bending force.",
    "SEM images": "Fracture photos. A ductile surface shows dimples. A brittle surface shows cleavage.",
    "U-Net": "The network labels a fracture photo as dimple or cleavage.",
    "Microscope": "The live microscope site. The plant board watches this site.",
    "Textbooks": "48 PDF textbooks: ISO and DIN methods, metallography, and lab procedures.",
    "Passages": "Those books are cut into 3,713 passages. A question keeps a 22,000-character excerpt.",
    "Standards library": "The live standards desk searches those passages. ISO 6507 is Vickers HV10. ISO 6506 is Brinell. ISO 6508 is Rockwell.",
    "Knowledge graph": "The graph ties the motor shaft, the 4Cr13 axle, HV10, ISO 6507, ductile fracture, brittle fracture, and temper.",
    "Case team": "The live case desk: standards, the graph, the hardness reading, the microscope, and the motor twin, then a critic. A synthesizer writes the answer.",
    "Critic": "The critic runs last. It looks for a conflict between the hardness reading and the microscope, and it flags ISO 6508 used for a Vickers reading.",
    "SAP plan": "The quality copilot starts with a rule router over suppliers, lots, HV10, and intent.",
    "Release gate": "The release decision is code: usage decision A, no open Q-notification, and Cpk at least 1.33 over 30 days. The story is supplier V200, an HV10 drift, and a Q1 brittle fracture.",
    "Quality build": "Inspection lots, the trend, the supplier scorecard, and the procedure texts. A grounding critic rejects a number that was not in those facts.",
    "Heat routes": "The same 4Cr13 campaign as heat-treatment routes. V14, vacuum hardening at 230 C, is the series candidate in the warehouse notes. V6 as-quenched is hard and brittle.",
    "WI-HT gate": "WI-HT-4CR13 section 5 is a demo gate in code: 30 percent ductility, 600 HV10, under 5 percent low-ductility share. Those limits are for this demo, not an ISO clause.",
    "Cortex build": "The Cortex desk explains the gate from the warehouse notes. It does not override the gate. A suspended Snowflake account is a billing state.",
    "SAST": "The security desk uses the same shape on the open SAE J1939 CAN stack: Semgrep, builtin C checkers, CodeQL, AFL++, and a reviewer.",
    "Security build": "A critic keeps the findings and maps them to CWE. This desk is a separate plant from the steel.",
    "Prometheus": "Prometheus probes three public sites every 15 seconds: the case desk, the microscope, and the standards desk. The numbers are up or down and answer time, not model scores.",
    "Plant board": "Grafana is the last node. It is the wall display for those three sites. It does not read a question, and it is not the AI."
  };

  let timer = 0;
  let lastKey = "";

  const css = `
    #plant-exec-log {
      position: fixed; top: 56px; right: 0; bottom: 0; width: 340px; z-index: 25;
      background: #141414; border-left: 1px solid #2c2c2c; color: #e7eef6;
      font-family: "IBM Plex Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;
      display: flex; flex-direction: column; padding: 14px 14px 18px;
      box-shadow: -8px 0 24px rgba(0,0,0,.25);
    }
    #plant-exec-log .kicker { margin: 0 0 8px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: #93a2b3; }
    #plant-exec-status { margin: 0 0 12px; font-size: 13px; color: #c5d0dc; }
    #plant-exec-list { list-style: none; margin: 0; padding: 0; overflow: auto; }
    #plant-exec-list li { margin: 0 0 10px; font-family: "IBM Plex Mono", ui-monospace, monospace; font-size: 12px; line-height: 1.45; color: #d7e6d4; }
    #plant-exec-list .t { color: #7f8c99; margin-right: 6px; }
    #plant-exec-list .tag { color: #8fd0ff; }
    #plant-exec-list li[data-kind="open"] .tag { color: #3dd68c; }
    #plant-exec-list li[data-kind="wait"] { color: #8b97a6; }
    #plant-exec-list li[data-kind="wait"] .tag { color: #c4a27a; }
    #plant-exec-list li[data-kind="closed"] { color: #e7b4b4; }
    #plant-exec-list li[data-kind="run"] .tag { color: #ffb06a; }
    .vue-flow__edge path:not(.plant-current):not(.plant-glow) {
      animation: none !important;
    }
    .plant-glow, .plant-current {
      fill: none;
      pointer-events: none;
      stroke-linecap: round;
    }
  `;

  const ON_WIRE = {
    "Build": "Start of the build",
    "Build order": "Seven build paths",
    "Axle tests": "385,000 HV10 tests",
    "EDA": "Chemistry and HV10",
    "HV10 model": "Ductile from hardness",
    "SEM images": "Fracture photos",
    "U-Net": "Dimple or cleavage",
    "Microscope": "Live microscope",
    "Textbooks": "48 textbooks",
    "Passages": "Standards passages",
    "Standards library": "ISO and DIN",
    "Knowledge graph": "4Cr13 facts",
    "Case team": "Case desk",
    "Critic": "Checks the case",
    "SAP plan": "Quality plan",
    "Release gate": "Release check",
    "Quality build": "SAP quality site",
    "Heat routes": "V14 and V6 routes",
    "WI-HT gate": "Heat-treatment gate",
    "Cortex build": "Cortex site",
    "SAST": "J1939 checks",
    "Security build": "Security site",
    "Prometheus": "Watches three sites",
    "Plant board": "Grafana board",
    "Question": "One question",
    "Router": "Which desks open",
    "Materials platform": "Plant board",
    "Standards call": "Search the textbooks",
    "Standards desk": "Standards answer",
    "Case desk": "Case answer",
    "Axle desk": "Hardness reading",
    "Quality call": "Ask SAP quality",
    "SAP quality": "Quality answer",
    "Cortex call": "Ask heat routes",
    "Snowflake Cortex": "Route answer",
    "Security toolchain": "Security answer",
    "Team note": "Joined answer",
    "Reply": "Shown on the form"
  };

  function onPlant() { return location.pathname.indexOf("/workflow/" + ID) !== -1; }

  function nodeNames() {
    const map = new Map();
    document.querySelectorAll(".vue-flow__node").forEach((node) => {
      const id = node.getAttribute("data-id");
      if (!id) return;
      const texts = [];
      node.querySelectorAll("div, span").forEach((el) => {
        if (el.childNodes.length === 1 && el.childNodes[0].nodeType === 3) texts.push(el.textContent.trim());
      });
      const name = texts.find((text) => ON_WIRE[text]);
      if (name) map.set(id, name);
    });
    return map;
  }

  function sourceOf(edge, names) {
    const id = edge.getAttribute("data-id") || "";
    let found = "";
    let length = 0;
    names.forEach((name, nodeId) => {
      if (id.indexOf(nodeId) === 0 && nodeId.length > length) {
        found = name;
        length = nodeId.length;
      }
    });
    return found;
  }

  function writeWires() {
    const canvas = document.querySelector(".vue-flow");
    if (!canvas) return;
    const names = nodeNames();
    const edges = [...canvas.querySelectorAll(".vue-flow__edge")];
    const phraseFor = (edge) => ON_WIRE[sourceOf(edge, names)] || "";
    const apply = (root, phrase) => {
      if (!phrase) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let text;
      while ((text = walker.nextNode())) {
        if (/^\s*\d+\s+items?\s*$/i.test(text.nodeValue || "")) text.nodeValue = " " + phrase + " ";
      }
    };
    edges.forEach((edge) => apply(edge, phraseFor(edge)));
    canvas.querySelectorAll(".vue-flow__edge-label, .vue-flow__edge-labels").forEach((label) => {
      if (!/^\s*\d+\s+items?\s*$/i.test(label.textContent || "")) return;
      const spot = label.getBoundingClientRect();
      const point = { x: spot.left + spot.width / 2, y: spot.top + spot.height / 2 };
      let best = null;
      let bestDistance = Infinity;
      edges.forEach((edge) => {
        const path = edge.querySelector("path");
        if (!path) return;
        const box = path.getBoundingClientRect();
        const distance = Math.hypot(point.x - (box.left + box.width / 2), point.y - (box.top + box.height / 2));
        if (distance < bestDistance) {
          bestDistance = distance;
          best = edge;
        }
      });
      if (best) apply(label, phraseFor(best));
    });
  }
  function esc(value) {
    return String(value ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch]));
  }

  function panel() {
    let el = document.getElementById("plant-exec-log");
    if (el) return el;
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    el = document.createElement("aside");
    el.id = "plant-exec-log";
    el.setAttribute("aria-label", "Execution log");
    el.innerHTML = '<p class="kicker">Execution log</p><p id="plant-exec-status">Click Execute workflow. Every step is explained here.</p><ol id="plant-exec-list"></ol>';
    document.body.appendChild(el);
    return el;
  }
  function clearPanel() {
    const el = document.getElementById("plant-exec-log");
    if (el) el.remove();
  }

  function unflatten(input) {
    if (!Array.isArray(input) || !input.length || !input[0] || typeof input[0] !== "object") return input;
    const box = input.map((item) => Array.isArray(item) ? item.slice() : (item && typeof item === "object" ? Object.assign({}, item) : item));
    const pointer = (value) => (typeof value === "string" && /^\d+$/.test(value) && Number(value) < box.length) ? box[Number(value)] : value;
    box.forEach((item) => {
      if (!item || typeof item !== "object") return;
      if (Array.isArray(item)) {
        for (let i = 0; i < item.length; i += 1) item[i] = pointer(item[i]);
      } else {
        Object.keys(item).forEach((key) => { item[key] = pointer(item[key]); });
      }
    });
    return box[0];
  }

  function unwrap(body) {
    if (body && body.status && body.id !== undefined) return body;
    if (body && body.data && body.data.status && body.data.id !== undefined) return body.data;
    return body;
  }

  async function rest(path) {
    const response = await fetch("/rest" + path, {
      credentials: "include",
      headers: { "browser-id": localStorage.getItem("n8n-browserId") || "", accept: "application/json" }
    });
    if (!response.ok) throw new Error(String(response.status));
    return unwrap(await response.json());
  }

  function executionIdFromPath() {
    const match = location.pathname.match(/\/executions\/(\d+)/);
    return match ? match[1] : "";
  }

  function rowsOf(body) {
    if (!body) return [];
    if (Array.isArray(body)) return body;
    if (Array.isArray(body.results)) return body.results;
    const inner = body.data;
    if (Array.isArray(inner)) return inner;
    if (inner && Array.isArray(inner.results)) return inner.results;
    return [];
  }

  async function latestId() {
    const filter = encodeURIComponent(JSON.stringify({ workflowId: ID }));
    let rows = rowsOf(await rest("/executions?limit=8&filter=" + filter));
    if (!rows.length) rows = rowsOf(await rest("/executions?limit=20")).filter((row) => String(row.workflowId) === ID);
    const live = rows.find((row) => row.status === "running" || row.status === "new");
    const row = live || rows[0];
    return row ? String(row.id) : "";
  }

  function tasksOf(execution) {
    const runData = execution && execution.data && execution.data.resultData && execution.data.resultData.runData;
    const map = {};
    if (!runData) return map;
    Object.keys(runData).forEach((name) => {
      const tasks = runData[name] || [];
      if (tasks.length) map[name] = tasks[tasks.length - 1];
    });
    return map;
  }

  const seenAt = {};
  let runMark = "";

  function nodeTitle(node) {
    const lines = (node.innerText || "").split("\n").map((line) => line.trim()).filter(Boolean);
    return lines.find((line) => EXPLAIN[line] || ON_WIRE[line]) || "";
  }

  function nodeState(node) {
    if (node.querySelector('[data-test-id="canvas-node-status-success"]')) return "success";
    if (node.querySelector('[data-test-id*="error"], [data-test-id*="status-error"]')) return "error";
    const classes = [node.className].concat([...node.querySelectorAll("[class]")].slice(0, 40).map((el) => String(el.className))).join(" ");
    if (/running|spinner/i.test(classes) && !/status-success/i.test(node.innerHTML)) return "running";
    return "";
  }

  function canvasSteps() {
    const steps = {};
    document.querySelectorAll(".vue-flow__node").forEach((node) => {
      const name = nodeTitle(node);
      const state = name && nodeState(node);
      if (!name || !state) return;
      if (!seenAt[name]) seenAt[name] = Date.now();
      steps[name] = state;
    });
    return steps;
  }

  function render(execution, canvas) {
    const statusEl = document.getElementById("plant-exec-status");
    const list = document.getElementById("plant-exec-list");
    if (!statusEl || !list) return;
    const tasks = tasksOf(execution);
    const started = Date.parse((execution && execution.startedAt) || "") || 0;
    const apiState = (execution && execution.status) || "";
    const canvasRunning = Object.keys(canvas).some((name) => canvas[name] === "running");
    const canvasDone = Object.keys(canvas).some((name) => canvas[name] === "success" || canvas[name] === "error");
    const state = canvasRunning ? "running" : (apiState || (canvasDone ? "success" : ""));
    if (!state) {
      statusEl.textContent = "Click Execute workflow. Every step is explained here.";
      if (lastKey !== "idle") {
        lastKey = "idle";
        list.replaceChildren();
      }
      return;
    }
    const mark = (execution && execution.id) || "canvas";
    if (mark !== runMark && (state === "running" || state === "new")) {
      runMark = String(mark);
      Object.keys(seenAt).forEach((name) => delete seenAt[name]);
    }
    const names = [];
    ORDER.forEach((name) => {
      if (tasks[name] || canvas[name] || state === "running" || state === "new") names.push(name);
    });
    Object.keys(tasks).concat(Object.keys(canvas)).forEach((name) => {
      if (names.indexOf(name) === -1) names.push(name);
    });
    const doneCount = names.filter((name) => {
      const task = tasks[name];
      return canvas[name] === "success" || (task && task.executionStatus && task.executionStatus !== "running" && task.executionStatus !== "error");
    }).length;
    const words = { running: "Running", success: "Succeeded", error: "Failed", waiting: "Waiting", canceled: "Stopped", crashed: "Failed", new: "Starting" };
    statusEl.textContent = (words[state] || state) + " · " + doneCount + " of " + ORDER.length + " steps";
    const key = state + ":" + names.map((name) => name + ":" + (canvas[name] || (tasks[name] && tasks[name].executionStatus) || "wait")).join("|");
    if (key === lastKey) return;
    lastKey = key;
    const firstSeen = Math.min.apply(null, Object.values(seenAt).concat([Date.now()]));
    list.replaceChildren();
    names.forEach((name) => {
      const task = tasks[name];
      const canvasState = canvas[name] || "";
      const failed = canvasState === "error" || (task && task.executionStatus === "error");
      const running = !failed && (canvasState === "running" || (task && (!task.executionStatus || task.executionStatus === "running")));
      const done = !failed && !running && (canvasState === "success" || (task && task.executionStatus && task.executionStatus !== "running"));
      if (!done && !failed && !running && state !== "running" && state !== "new") return;
      const item = document.createElement("li");
      const fromTask = task && started && task.startTime ? (task.startTime - started) / 1000 : null;
      const fromCanvas = seenAt[name] ? (seenAt[name] - firstSeen) / 1000 : null;
      const seconds = fromTask !== null ? fromTask.toFixed(1) : (fromCanvas !== null ? fromCanvas.toFixed(1) : "—");
      item.dataset.kind = failed ? "closed" : running ? "run" : done ? "open" : "wait";
      const word = failed ? "not available" : running ? "running" : done ? "available" : "waiting";
      const text = EXPLAIN[name] || ON_WIRE[name] || "";
      item.innerHTML = '<span class="t">' + seconds + 's</span><span class="tag">[' + esc(name) + ']</span> ' + esc(word) + (text ? " · " + esc(text) : "");
      list.appendChild(item);
    });
    const current = list.querySelector('[data-kind="run"]') || list.lastElementChild;
    if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
  }

  async function tick() {
    window.clearTimeout(timer);
    if (!onPlant()) {
      clearPanel();
      lastKey = "";
      timer = window.setTimeout(tick, 1000);
      return;
    }
    panel();
    writeWires();
    let live = false;
    try {
      const canvas = canvasSteps();
      const canvasLive = Object.keys(canvas).some((name) => canvas[name] === "running");
      let execution = null;
      const id = executionIdFromPath() || await latestId();
      if (id) {
        execution = await rest("/executions/" + encodeURIComponent(id) + "?includeData=true");
        if (execution && Array.isArray(execution.data)) execution.data = unflatten(execution.data);
        else if (execution && typeof execution.data === "string") {
          try { execution.data = unflatten(JSON.parse(execution.data)); } catch (error) { /* keep the original */ }
        }
      }
      render(execution, canvas);
      live = canvasLive || (execution && (execution.status === "running" || execution.status === "new" || execution.status === "waiting"));
      if (live && execution) {
        const mark = String(execution.id) + ":run";
        if (mark !== armedRun) {
          armedRun = mark;
          resetCurrents();
        }
      }
    } catch (error) {
      try { render(null, canvasSteps()); } catch (ignore) { /* keep the last lines */ }
    }
    timer = window.setTimeout(tick, live ? 400 : 800);
  }

  function fasterRings() {
    if (!onPlant()) return;
    document.querySelectorAll(".vue-flow__node").forEach((node) => {
      node.querySelectorAll("svg, span, div").forEach((el) => {
        const name = getComputedStyle(el).animationName || "";
        if (name !== "none" && /spin|rotat/i.test(name)) el.style.animationDuration = "0.75s";
      });
    });
  }

  const currents = new Map();
  let armedRun = "";

  function resetCurrents() {
    document.querySelectorAll(".plant-current, .plant-glow").forEach((el) => el.remove());
    currents.clear();
  }

  function arrowPath(edge) {
    const paths = [...edge.querySelectorAll("path")].filter((path) => {
      const d = path.getAttribute("d") || "";
      return d.indexOf("M") === 0 && !path.classList.contains("plant-current") && !path.classList.contains("plant-glow");
    });
    paths.sort((a, b) => (b.getTotalLength() || 0) - (a.getTotalLength() || 0));
    return paths[0] || null;
  }

  function paint(edge, path, state, now) {
    const d = path.getAttribute("d") || "";
    let halo = edge.querySelector(".plant-glow");
    let core = edge.querySelector(".plant-current");
    if (!halo || !core) {
      const parent = path.parentNode;
      halo = document.createElementNS("http://www.w3.org/2000/svg", "path");
      core = document.createElementNS("http://www.w3.org/2000/svg", "path");
      halo.setAttribute("class", "plant-glow");
      core.setAttribute("class", "plant-current");
      parent.appendChild(halo);
      parent.appendChild(core);
    }
    if (core.getAttribute("d") !== d) {
      halo.setAttribute("d", d);
      core.setAttribute("d", d);
      state.length = core.getTotalLength() || 1;
    }
    const length = state.length || 1;
    const moved = Math.max(0, (now - state.born) / 1000) * 16;
    const offset = String(length - Math.min(moved, length));
    halo.style.setProperty("stroke", "#ffb15a", "important");
    halo.style.setProperty("stroke-width", "14px", "important");
    halo.style.setProperty("opacity", "0.55", "important");
    halo.style.setProperty("filter", "drop-shadow(0 0 8px #ff8a1e)", "important");
    core.style.setProperty("stroke", "#ff6a00", "important");
    core.style.setProperty("stroke-width", "5px", "important");
    core.style.setProperty("filter", "drop-shadow(0 0 4px #ffe0b0)", "important");
    [halo, core].forEach((el, index) => {
      el.style.setProperty("fill", "none", "important");
      el.style.setProperty("stroke-linecap", "round", "important");
      el.style.setProperty("stroke-dasharray", (index === 0 ? "52 " : "20 ") + length, "important");
      el.style.setProperty("stroke-dashoffset", offset, "important");
    });
    if (moved >= length + 10) {
      halo.remove();
      core.remove();
      state.done = true;
    }
  }

  function flowCurrent(now) {
    if (!onPlant()) {
      resetCurrents();
      requestAnimationFrame(flowCurrent);
      return;
    }
    document.querySelectorAll('[data-test-id="edge"]').forEach((edge) => {
      const color = edge.style.getPropertyValue("--canvas-edge--color") || "";
      if (color.indexOf("success") === -1) return;
      const key = (edge.getAttribute("data-source-node-name") || "") + ">" + (edge.getAttribute("data-target-node-name") || "");
      if (!key || key === ">") return;
      let state = currents.get(key);
      if (!state) {
        state = { born: now, length: 0, done: false };
        currents.set(key, state);
      }
      if (state.done) return;
      const path = arrowPath(edge);
      if (!path) return;
      paint(edge, path, state, now);
    });
    requestAnimationFrame(flowCurrent);
  }

  tick();
  requestAnimationFrame(flowCurrent);
  window.setInterval(fasterRings, 700);
})();
