"use strict";
/* Full-screen template viewer: the drawing in real millimetres, with zoom (pinch, wheel or buttons), drag to move,
   a 10 mm grid, each LightBurn layer in its own colour and a tape measure that snaps to the drawing's corners.
   lwView.open({title, get}) where get() resolves to {w, h, k?, ls:[{i, n, d}]}: sizes in mm (k scales an old drawing to mm). */
(() => {
  const PAL = ["#000000", "#0000ff", "#ff0000", "#00b000", "#b0a000", "#ff8000", "#00b0b0", "#ff00ff", "#909090", "#0000a0", "#a00000", "#00a000", "#a0a000", "#c08000", "#00a0ff", "#a000a0", "#808080", "#7d87b9", "#bb7784", "#4a6fe3", "#d33f6a", "#5aa05a", "#c98a50", "#d080b0", "#e070b0", "#500a78", "#b45a00", "#004754", "#40b040", "#c0a020"];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mm = v => (Math.round(v * 10) / 10).toLocaleString("en-GB") + " mm";
  let V = null;

  function close() {
    if (!V) return; V.el.remove(); document.body.style.overflow = V.over; document.removeEventListener("keydown", V.key, true); V = null;
  }
  async function open(o) {
    close();
    const el = document.createElement("div"); el.className = "tv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", o.title || "Template");
    el.innerHTML = `<div class="tv-top"><div class="tv-t"><b>${esc(o.title)}</b><small class="tv-sub">Loading the drawing…</small></div><button class="x" data-tv="close" aria-label="Close">×</button></div>
      <div class="tv-stage"><svg class="tv-svg" xmlns="http://www.w3.org/2000/svg"></svg><div class="tv-read" hidden></div></div>
      <div class="tv-leg"></div>
      <div class="tv-bar"><button class="btn ghost small" data-tv="out" aria-label="Zoom out">−</button><button class="btn ghost small" data-tv="fit">Fit</button><button class="btn ghost small" data-tv="in" aria-label="Zoom in">+</button>
      <button class="btn ghost small" data-tv="grid" aria-pressed="true">Grid</button><button class="btn ghost small" data-tv="tape" aria-pressed="false">Measure</button></div>`;
    document.body.append(el);
    V = { el, o, over: document.body.style.overflow, grid: true, tape: false, pts: [], hide: new Set(), ptr: new Map() };
    document.body.style.overflow = "hidden";
    V.key = e => { if (!V) return; if (e.key === "Escape") { e.stopPropagation(); close() } else if (e.key === "+" || e.key === "=") zoom(1.4); else if (e.key === "-") zoom(1 / 1.4) };
    document.addEventListener("keydown", V.key, true);
    el.addEventListener("click", click);
    const me = V;
    let hd = null; try { hd = await o.get() } catch (e) { console.error(e) }
    if (V !== me) return;
    if (!hd || !hd.ls || !hd.ls.some(l => l.d)) { el.querySelector(".tv-sub").textContent = "Couldn't draw this template."; return }
    V.hd = hd; V.known = !hd.rough || !!hd.k;
    const W = hd.w * (hd.k || 1), H = hd.h * (hd.k || 1); V.W = W; V.H = H;
    el.querySelector(".tv-sub").textContent = V.known ? `${mm(W)} × ${mm(H)} overall${hd.rough ? ". Outline only: pick the LightBurn file again on the order for the full detail" : ""}` : "Sizes aren't known for this older drawing. Pick the LightBurn file again on the order to see it in millimetres";
    if (!V.known) { el.querySelector('[data-tv="grid"]').hidden = true; el.querySelector('[data-tv="tape"]').hidden = true; V.grid = false }
    // every corner of the drawing, for the tape measure to snap to
    V.snap = []; for (const l of hd.ls) { const n = (l.d.match(/-?[\d.]+/g) || []).map(Number), k = hd.k || 1; for (let i = 0; i + 1 < n.length && V.snap.length < 60000; i += 2) V.snap.push([n[i] * k, n[i + 1] * k]) }
    const many = hd.ls.length > 1;
    el.querySelector(".tv-leg").innerHTML = many ? hd.ls.map(l => `<button class="tv-chip" data-tv="layer" data-i="${l.i}" aria-pressed="true"><i style="background:${PAL[l.i % PAL.length]}"></i>${esc(l.n)}</button>`).join("") : "";
    const st = el.querySelector(".tv-stage");
    st.addEventListener("pointerdown", down); st.addEventListener("pointermove", move); st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
    st.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY) }, { passive: false });
    new ResizeObserver(() => V && V.el === el && (V.vb ? show() : fit())).observe(st);
    fit();
  }

  function box() { return V.el.querySelector(".tv-stage").getBoundingClientRect() }
  function fit() {
    const r = box(); if (!r.width || !r.height) return; const p = Math.max(V.W, V.H) * .06, w = V.W + 2 * p, h = V.H + 2 * p, s = Math.max(w / r.width, h / r.height);
    V.vb = [-p - (r.width * s - w) / 2, -p - (r.height * s - h) / 2, r.width * s, r.height * s]; show();
  }
  function zoom(f, cx, cy) {
    if (!V || !V.vb) return; const r = box(); if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2 }
    const [x, y, w, h] = V.vb, nw = Math.min(Math.max(w / f, 2), Math.max(V.W, V.H) * 20), g = nw / w, ux = (cx - r.left) / r.width, uy = (cy - r.top) / r.height;
    V.vb = [x + ux * w * (1 - g), y + uy * h * (1 - g), nw, h * g]; show();
  }
  const toMm = (cx, cy) => { const r = box(), [x, y, w, h] = V.vb; return [x + (cx - r.left) / r.width * w, y + (cy - r.top) / r.height * h] };

  function show() {
    const [x, y, w, h] = V.vb, r = box(), px = w / r.width, hd = V.hd, k = hd.k || 1; let g = "";
    if (V.grid) {
      // 10 mm squares, every 50 mm a bit darker. Finer 1 mm lines once zoomed right in
      const step = px < .06 ? 1 : px < 2 ? 10 : 50, a = Math.floor(x / step) * step, b = Math.floor(y / step) * step;
      for (let X = a; X <= x + w; X += step) g += `<line x1="${X}" y1="${y}" x2="${X}" y2="${y + h}" class="${Math.round(X) % 50 ? Math.round(X) % 10 ? "g1" : "g10" : "g50"}"/>`;
      for (let Y = b; Y <= y + h; Y += step) g += `<line x1="${x}" y1="${Y}" x2="${x + w}" y2="${Y}" class="${Math.round(Y) % 50 ? Math.round(Y) % 10 ? "g1" : "g10" : "g50"}"/>`;
    }
    const ls = hd.ls.filter(l => !V.hide.has(String(l.i))).map(l => `<path d="${l.d}" stroke="${PAL[l.i % PAL.length]}"/>`).join("");
    let t = "";
    if (V.pts.length) {
      const [p, q] = V.pts, dot = c => `<circle cx="${c[0]}" cy="${c[1]}" r="${4 * px}" class="tv-dot"/>`;
      t = dot(p) + (q ? `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" class="tv-tape"/>` + dot(q) : "");
    }
    const svg = V.el.querySelector(".tv-svg"); svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
    svg.innerHTML = `<g class="tv-grid">${g}</g><g class="tv-draw"${k !== 1 ? ` transform="scale(${k})"` : ""}>${ls}</g>${t}`;
    const rd = V.el.querySelector(".tv-read");
    if (V.tape) {
      rd.hidden = false; const [p, q] = V.pts;
      rd.innerHTML = !p ? "Tap a point on the drawing to measure from" : !q ? "Now tap where to measure to" : `<b>${mm(Math.hypot(q[0] - p[0], q[1] - p[1]))}</b><span>across ${mm(Math.abs(q[0] - p[0]))}, high ${mm(Math.abs(q[1] - p[1]))}</span>`;
    } else rd.hidden = true;
  }

  function click(e) {
    const b = e.target.closest("[data-tv]"); if (!b || !V) return; const a = b.dataset.tv;
    if (a === "close") return close();
    if (!V.hd) return;
    if (a === "in") zoom(1.6); else if (a === "out") zoom(1 / 1.6); else if (a === "fit") fit();
    else if (a === "grid") { V.grid = !V.grid; b.setAttribute("aria-pressed", V.grid); show() }
    else if (a === "tape") { V.tape = !V.tape; V.pts = []; b.setAttribute("aria-pressed", V.tape); show() }
    else if (a === "layer") { const i = b.dataset.i, off = !V.hide.has(i); off ? V.hide.add(i) : V.hide.delete(i); b.setAttribute("aria-pressed", !off); show() }
  }

  // one finger drags, two pinch. A tap with the tape measure on drops a point, snapped to the nearest corner close by
  function down(e) { if (!V.vb) return; e.currentTarget.setPointerCapture(e.pointerId); V.ptr.set(e.pointerId, [e.clientX, e.clientY]); V.moved = 0; V.pinch = null }
  function move(e) {
    if (!V.ptr.has(e.pointerId)) return; const old = V.ptr.get(e.pointerId), now = [e.clientX, e.clientY]; V.ptr.set(e.pointerId, now);
    if (V.ptr.size === 2) {
      const [a, b] = [...V.ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (V.pinch) { zoom(d / V.pinch.d, m[0], m[1]); pan(m[0] - V.pinch.m[0], m[1] - V.pinch.m[1]) }
      V.pinch = { d, m }; V.moved = 99; return
    }
    if (V.ptr.size === 1 && !V.pinch) { V.moved += Math.abs(now[0] - old[0]) + Math.abs(now[1] - old[1]); if (V.moved > 6) pan(now[0] - old[0], now[1] - old[1]) }
  }
  function pan(dx, dy) { const r = box(), [x, y, w, h] = V.vb; V.vb = [x - dx / r.width * w, y - dy / r.height * h, w, h]; show() }
  function up(e) {
    if (!V.ptr.has(e.pointerId)) return; V.ptr.delete(e.pointerId);
    if (V.ptr.size) return; const tap = V.moved <= 6 && !V.pinch; V.pinch = null;
    if (!tap || !V.tape || e.type === "pointercancel") return;
    const at = toMm(e.clientX, e.clientY), r = box(); let best = 14 * V.vb[2] / r.width, p = at;
    for (const s of V.snap) { const d = Math.hypot(s[0] - at[0], s[1] - at[1]); if (d < best) { best = d; p = s } }
    V.pts = V.pts.length === 1 ? [V.pts[0], p] : [p]; show();
  }

  window.lwView = { open, close, isOpen: () => !!V };
})();
