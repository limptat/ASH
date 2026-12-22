/* ──────────────────────────────────────────────────────────────────────────
   ASH — ARAH's login graphic in the header of its page: the city

   Copied from the city() function in arah/platform/assets/js/login.js. The
   drawing it moves is in arah.html, its styles are in src/styles.css.
   Changes for the header: only the routes that lie in the part you see are driven
   (inView); the traffic, the train and the ships go on into the part of the picture that
   build/extend-graphics.py draws to the right (more); the words are in the
   middle, so routes keep clear of them; and it waits while the header is off screen (bands.js).
   When the login page changes, build/sync-logins.py says so.

   Angular mapping
     the directive on ARAH's <app-city>, shared with its login page.
   ────────────────────────────────────────────────────────────────────────── */
(function city() {
  const NS = 'http://www.w3.org/2000/svg';
  const map = document.querySelector('svg.roads');
  const svg = document.querySelector('svg.roads-live');
  if (!map || !svg) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = svg.parentElement;
  const data = JSON.parse(document.getElementById('roads-data')?.textContent || '{}');
  const { Z0, YH, YN } = data.proj, M = data.proj.m || 2.5;
  // The city beyond the login drawing: new ends for the lines that are cut off at its edge, and lines of its own
  const more = JSON.parse(document.getElementById('roads-more')?.textContent || 'null');
  if (more) {
    const inside = ([x, z]) => 500 + (x * Z0) / (z + Z0) <= more.edge;
    const join = (line, tail) => {
      const from = line.findIndex(inside), kept = from < 0 ? line : line.slice(from), last = kept.findIndex((p) => !inside(p));
      return [...(last < 0 ? kept : kept.slice(0, last)), ...tail];
    };
    data.traffic = [...(data.traffic || []).map((t, i) => (more.ends[i] ? { ...t, p: join(t.p, more.ends[i]), n: t.n * 3 } : t)), ...more.traffic];
    if (data.rail) data.rail = join(data.rail, more.rail);
    if (data.port) data.port.in = [...more.in, ...data.port.in];
  }
  const trafficLayer = svg.querySelector('.traffic-layer');
  const routesLayer = svg.querySelector('.routes-layer');
  const defs = svg.querySelector('defs');

  // The tilt, the same as the static map: s is the scale at depth z (1 at the near edge)
  const project = (x, z) => { const s = Z0 / (z + Z0); return { X: 500 + x * s, Y: YH + (YN - YH) * s, s }; };
  // A polyline in map space with its length along the line, sampled every ~20 units so the tilt stays smooth
  function line(pts) {
    const x = [], z = [], len = [0];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 20));
      for (let k = 0; k < n; k++) { x.push(ax + ((bx - ax) * k) / n); z.push(az + ((bz - az) * k) / n); }
    }
    x.push(pts[pts.length - 1][0]); z.push(pts[pts.length - 1][1]);
    for (let i = 1; i < x.length; i++) len.push(len[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
    // on screen: the same vertices projected, with their length along the projected line
    const P = x.map((xx, i) => project(xx, z[i])), slen = [0];
    for (let i = 1; i < P.length; i++) slen.push(slen[i - 1] + Math.hypot(P[i].X - P[i - 1].X, P[i].Y - P[i - 1].Y));
    return { x, z, len, total: len[len.length - 1], P, slen, stotal: slen[slen.length - 1] };
  }
  function at(l, dist) {            // map point, screen point, screen heading (0 = up) and screen length at a distance
    const D = Math.min(l.total, Math.max(0, dist));
    let lo = 1, hi = l.len.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (l.len[m] < D) lo = m + 1; else hi = m; }
    const i = lo, t = (D - l.len[i - 1]) / (l.len[i] - l.len[i - 1] || 1);
    const x = l.x[i - 1] + (l.x[i] - l.x[i - 1]) * t, z = l.z[i - 1] + (l.z[i] - l.z[i - 1]) * t;
    const p = project(x, z), a = l.P[i - 1], b = l.P[i];
    return { x, z, X: p.X, Y: p.Y, s: p.s, a: Math.atan2(b.X - a.X, -(b.Y - a.Y)), sl: l.slen[i - 1] + (l.slen[i] - l.slen[i - 1]) * t };
  }
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const inOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
  const deg = (r) => (r * 180) / Math.PI;
  const fog = (Y) => 0.38 + 0.62 * smooth(0, 360, Y);   // the same haze as the static map: dimmer toward the top
  const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  // px per viewBox unit (preserveAspectRatio slice): the moving parts are sized in screen pixels
  let k = 1;
  const measure = () => { const r = svg.getBoundingClientRect(); if (!r.width || !r.height) return false; k = Math.max(r.width, r.height) / 1000; return true; };
  measure();
  new ResizeObserver(measure).observe(svg);

  /* ── Traffic ─────────────────────────────────────────────────────────── */
  // Lights on the arterials and the expressway, both ways, each keeping to the left of its road (as in Malaysia).
  // Each line comes with how many lights it carries (n) and how far from its centre they drive (w, in map units).
  const traffic = [];
  (data.traffic || []).forEach(({ p, n, w }) => {
    const l = line(p);
    for (let i = 0; i < n; i++) {
      const dot = el('circle', { class: 'traffic' });
      trafficLayer.appendChild(dot);
      traffic.push({ dot, l, dir: i % 2 ? -1 : 1, d: Math.random() * l.total, v: 22 + Math.random() * 20, side: w * (0.8 + Math.random() * 0.4) });
    }
  });
  function placeTraffic(dt) {
    for (const t of traffic) {
      t.d += t.dir * t.v * dt;
      if (t.d > t.l.total) t.d -= t.l.total; else if (t.d < 0) t.d += t.l.total;
      const D = Math.min(t.l.total, Math.max(0, t.d));
      let i = 1; while (i < t.l.len.length - 1 && t.l.len[i] < D) i++;
      const dx = t.l.x[i] - t.l.x[i - 1], dz = t.l.z[i] - t.l.z[i - 1], n = Math.hypot(dx, dz) || 1;
      const q = at(t.l, D), side = -t.dir * t.side;                 // to the left of the direction of travel
      const p = project(q.x + (dz / n) * side, q.z - (dx / n) * side);
      t.dot.setAttribute('cx', p.X.toFixed(1)); t.dot.setAttribute('cy', p.Y.toFixed(1));
      t.dot.setAttribute('r', ((0.5 + 1.9 * p.s) / k).toFixed(2));
      t.dot.style.opacity = (0.6 * fog(p.Y)).toFixed(2);
    }
  }

  /* ── The harbour ─────────────────────────────────────────────────────── */
  // Vessels are boxes in map space, [centre forward, centre right, length, width, base height, height], drawn far to near.
  // Two ships lie at the quay, others come in and go out, and two ferries (the same at both ends) shuttle from the pier.
  const port = data.port, portLayer = svg.querySelector('.port-layer');
  const CARGO = { L: 190, B: 27, h: 11, blunt: true, blocks: [[-74, 0, 15, 23, 11, 27], ...[-48, -25, -2, 21, 44].map((f, i) => [f, 0, 20, 23, 11, [12, 18, 15, 18, 9][i]])] };
  const FERRY = { L: 92, B: 27, h: 8, blocks: [[0, 0, 58, 23, 8, 9], [0, 0, 34, 16, 17, 8], [0, 0, 7, 7, 25, 7]] };
  const LIFT = 0.9, EYE = -Z0;                   // how tall things look, as on the static map, and where you stand
  function vessel(kind, cls) {
    const g = portLayer.appendChild(el('g', { class: cls }));
    const wakes = [1, -1].map(() => g.appendChild(el('path', { class: 'wake' })));
    const parts = [{ ring: kind.blunt
      ? [[-0.5, -0.42], [-0.46, -0.5], [0.3, -0.5], [0.5, 0], [0.3, 0.5], [-0.46, 0.5], [-0.5, 0.42]]
      : [[-0.5, 0], [-0.32, -0.5], [0.32, -0.5], [0.5, 0], [0.32, 0.5], [-0.32, 0.5]], hull: true },
    ...kind.blocks.map((b) => ({ b }))].map((p) => ({ ...p,
      side: g.appendChild(el('path', { class: p.hull ? 'hull' : 'deck-side' })), top: g.appendChild(el('path', { class: 'deck-top' })) }));
    return (x, z, ux, uz, speed = 0) => {
      const at3 = (f, r, h) => { const p = project(x + f * ux + r * uz, z + f * uz - r * ux); return [p.X, p.Y - h * p.s * LIFT]; };
      const pt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      // blocks at the same height go far to near, so nearer ones cover those behind
      const order = parts.slice(1).sort((a, b) => a.b[4] - b.b[4] || b.b[0] * uz - a.b[0] * uz);
      order.forEach((p) => g.append(p.side, p.top));
      for (const p of parts) {
        const [cf, cr, len, wid, base, high] = p.hull ? [0, 0, kind.L, kind.B, 0, kind.h] : p.b;
        const ring = p.hull ? p.ring.map(([f, r]) => [f * len, r * wid]) : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([f, r]) => [cf + f * len, cr + r * wid]);
        let side = '';
        ring.forEach((a, i) => {                 // only the sides that face you
          const b = ring[(i + 1) % ring.length], mf = (a[0] + b[0]) / 2 - cf, mr = (a[1] + b[1]) / 2 - cr;
          let nf = b[1] - a[1], nr = a[0] - b[0];
          if (nf * mf + nr * mr < 0) { nf = -nf; nr = -nr; }
          if ((nf * ux + nr * uz) * -x + (nf * uz - nr * ux) * (EYE - z) <= 0) return;
          side += `M${pt(at3(a[0], a[1], base))}L${pt(at3(b[0], b[1], base))}L${pt(at3(b[0], b[1], base + high))}L${pt(at3(a[0], a[1], base + high))}Z`;
        });
        p.side.setAttribute('d', side || 'M0 0');
        p.top.setAttribute('d', `M${ring.map((q) => pt(at3(q[0], q[1], base + high))).join('L')}Z`);
      }
      wakes.forEach((w, i) => {
        const sg = i ? -1 : 1, dir = speed < 0 ? -1 : 1, stern = -kind.L * 0.4 * dir;
        w.setAttribute('d', `M${pt(at3(stern, sg * kind.B * 0.42, 0))}L${pt(at3(stern - 95 * dir, sg * kind.B * 1.5, 0))}`);
        w.style.opacity = (0.35 * Math.min(1, Math.abs(speed) / 12)).toFixed(2);
      });
      g.style.opacity = (0.35 + 0.65 * fog(project(x, z).Y)).toFixed(2);
    };
  }
  const fleet = [];
  if (port) {
    port.moored.forEach(([x, z, ux, uz]) => vessel(CARGO, 'ship')(x, z, ux, uz));
    const sail = (pts, kind, cls, from, v) => fleet.push({ l: line(pts), draw: vessel(kind, cls), d: from, v, wait: 0, ferry: kind === FERRY, dir: 1, now: 0 });
    const half = (pts) => line(pts).total / 2;       // two on each lane, half a lane apart, so the bay is never empty
    [260, 260 + half(port.out)].forEach((d) => sail(port.out, CARGO, 'ship', d, 17));
    [480, 480 + half(port.in)].forEach((d) => sail(port.in, CARGO, 'ship', d % (2 * half(port.in)), 15));
    sail(port.ferry, FERRY, 'ferry', 330, 26);
    sail(port.ferry, FERRY, 'ferry', 2 * half(port.ferry) - 330, 26); fleet[fleet.length - 1].dir = -1;
  }
  function placeFleet(dt) {
    for (const f of fleet) {
      const { l } = f;
      if (f.wait > 0) f.wait -= dt;
      // ease up to speed and into the pier; ships sail through and start again after a while, out of sight
      const left = f.ferry ? (f.dir > 0 ? Infinity : f.d) : Infinity;
      const target = f.wait > 0 ? 0 : f.dir * f.v * Math.min(1, left / 90 + 0.08);
      f.now += Math.max(-9 * dt, Math.min(9 * dt, target - f.now));
      f.d += f.now * dt;
      if (f.ferry && f.dir < 0 && f.d <= 1) { f.d = 1; f.now = 0; f.dir = 1; f.wait = 6; }
      if (f.d >= l.total) { if (f.ferry) { f.d = l.total; f.now = 0; f.dir = -1; f.wait = 6; } else { f.d = 0; f.wait = 3; f.now = 0; } }
      const p = at(l, f.d), a = at(l, f.d - 45), b = at(l, f.d + 45), n = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const ux = (b.x - a.x) / n, uz = (b.z - a.z) / n;
      const keep = f.ferry ? -f.dir * 24 * Math.sin((Math.PI * f.d) / l.total) : 0;   // the ferries pass port to port
      f.draw(p.x + uz * keep, p.z - ux * keep, ux, uz, f.now);
    }
  }

  /* ── The train ───────────────────────────────────────────────────────── */
  // Four cars on the railway, back and forth, with a pause out of sight at each end
  const rail = data.rail ? line(data.rail) : null, CARS = 4, CAR = 24, GAP = 5;
  const cars = rail ? Array.from({ length: CARS }, () => svg.querySelector('.train-layer').appendChild(el('path', { class: 'train' }))) : [];
  let railD = rail ? rail.total * 0.2 : 0, railDir = 1, railWait = 0;
  function placeTrain(dt) {
    if (!rail) return;
    const len = CARS * (CAR + GAP);
    if (railWait > 0) railWait -= dt; else railD += railDir * 95 * dt;
    if (railD > rail.total || railD < -len) { railD = Math.min(rail.total, Math.max(-len, railD)); railDir = -railDir; railWait = 4; }
    cars.forEach((car, i) => {
      const a = railD + i * (CAR + GAP), hidden = a < 0 || a + CAR > rail.total;
      car.style.opacity = hidden ? 0 : 0.6;
      if (hidden) return;
      const p = at(rail, a), m = at(rail, a + CAR / 2), q = at(rail, a + CAR);
      car.setAttribute('d', `M${p.X.toFixed(1)} ${p.Y.toFixed(1)}L${m.X.toFixed(1)} ${m.Y.toFixed(1)}L${q.X.toFixed(1)} ${q.Y.toFixed(1)}`);
      car.style.strokeWidth = ((1.2 + 2.2 * m.s) / k).toFixed(2);
    });
  }

  /* ── Routes ──────────────────────────────────────────────────────────── */
  const routes = (data.routes || []).map((pts, i) => ({ i, l: line(pts), busy: false }));
  // The header shows a part of the city, so only the routes that lie in it are driven: below the site header,
  // inside the edges, and clear of the logo and the words
  function inView(r, loose = false) {
    const b = svg.getBoundingClientRect(), f = scene.getBoundingClientRect(), band = scene.closest('.band').getBoundingClientRect();
    const x0 = (f.left + 8 - b.left) / k, x1 = (f.right - 8 - b.left) / k;
    const words = ASH.bands.words(scene);
    const w = [words.left - 24, words.top - 24, words.right + 24, words.bottom + 48].map((v, i) => (v - (i % 2 ? b.top : b.left)) / k);
    const y0 = (band.top + 90 - b.top) / k, y1 = (band.bottom - 26 - b.top) / k;
    const end = r.l.P[r.l.P.length - 1];
    const seen = (p) => p.X > x0 && p.X < x1 && p.Y > y0 && p.Y < y1;
    if (loose) return r.l.P.filter(seen).length > r.l.P.length * 0.4 && !r.l.P.some((p) => p.X > w[0] && p.X < w[2] && p.Y > w[1] && p.Y < w[3]);
    return r.l.P.every((p) => seen(p) && !(p.X > w[0] && p.X < w[2] && p.Y > w[1] && p.Y < w[3])) && end.Y > y0 + 40 / k && end.X > x0 + 30 / k && end.X < x1 - 30 / k;   // room for the pin and its time
  }
  // On a very wide screen no whole route may fit: then the ones that show for a good part
  const inViewAll = () => { const whole = routes.filter((r) => inView(r)); return whole.length ? whole : routes.filter((r) => inView(r, true)); };
  // The navigation arrow, lying on the road: [forward, right] in units of its size, with the ARAH chevron's notch
  const ARROW = [[1.25, 0], [-0.9, 0.92], [-0.38, 0], [-0.9, -0.92]];
  // The point on the road at a distance, and the direction of travel, smoothed over the corners so the arrow turns
  function heading(l, D) {
    const a = at(l, D - 9), b = at(l, D + 9), dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1;
    return { ux: dx / n, uz: dz / n };
  }
  function groundPath(pts) { return 'M' + pts.map((p) => `${p.X.toFixed(1)} ${p.Y.toFixed(1)}`).join('L') + 'Z'; }
  // The destination: a location pin, its tip on the spot, with the ARAH symbol in its window, as on the login page
  const PIN = 'M0 0C-3 -5.5 -13 -12 -13 -22a13 13 0 1 1 26 0C13 -12 3 -5.5 0 0Z';
  const SYMBOL = ['M14.6 1.2C14.7 1.2 14.8 1.2 14.8 1.3C15.7 1.7 16.1 2.8 16.6 3.6L18.3 6.4L21 10.9C21.4 11.6 22.5 13.3 22.6 13.9C22.8 14.5 22.7 15.3 22.3 15.9C22 16.5 21.4 16.9 20.7 17.1C20.3 17.2 20.1 17.2 19.7 17.1C18.4 16.9 18.1 16.1 17.5 15.1L16.3 13.3C16.1 12.9 15.8 12.3 15.6 12C15.4 11.8 15.2 11.6 14.9 11.5C14.3 11.1 13.6 11 12.9 11.2C11.9 11.5 11.5 12.2 11 13L10.3 14.3L7.1 19.8L6.2 21.5C6 21.8 5.7 22.2 5.5 22.5C5.3 22.8 5 23.1 4.6 23.3C4 23.6 3.3 23.6 2.6 23.4C2 23.1 1.4 22.6 1.2 22C0.6 20.7 1.1 20 1.7 18.9L2.6 17.4L5.7 12L9.6 5.3L10.8 3.2C11 2.8 11.2 2.4 11.5 2C12.2 1 13.5 0.7 14.6 1.2Z',
    'M31.6 11C32.1 11.2 32.5 11.5 32.7 12C33.1 12.5 33.2 13.2 33.1 13.9C32.9 14.4 32.4 15.2 32.1 15.7L30.9 17.8L26.9 24.8L24.1 29.7C23.6 30.5 23.1 31.4 22.6 32.2C22.4 32.5 22.1 32.8 21.8 32.9C21.2 33.3 20.5 33.4 19.9 33.2C19.5 33.1 18.9 32.9 18.7 32.6C18.1 31.8 17.5 30.7 17 29.8L13.8 24.5L12.4 22.2C12.2 21.8 11.7 21.1 11.6 20.8C11.3 20.1 11.3 19.4 11.6 18.8C11.8 18.1 12.3 17.6 12.9 17.3C13.4 17.2 13.8 17.1 14.3 17.2C15.6 17.3 16 18.1 16.6 19.1L17.7 21C17.9 21.4 18.3 22 18.6 22.4C18.9 22.6 19.2 22.8 19.5 23C20.4 23.3 21.4 23.1 22.1 22.5C22.6 22.1 23.3 20.8 23.7 20.2L27 14.4L27.9 12.8C28.1 12.5 28.3 12 28.6 11.7C28.8 11.4 29.2 11.1 29.5 11C30.2 10.7 30.9 10.7 31.6 11Z'];
  let gradN = 0;
  function build(r) {
    const id = `trail-${gradN++}`;
    const grad = el('linearGradient', { id, class: 'trail-grad', gradientUnits: 'userSpaceOnUse' });
    [[0, 0], [0.55, 0.22], [0.85, 0.65], [1, 1]].forEach(([o, a]) => grad.appendChild(el('stop', { offset: o, 'stop-opacity': a })));
    defs.appendChild(grad);
    const d = 'M' + r.l.P.map((p) => `${p.X.toFixed(1)} ${p.Y.toFixed(1)}`).join(' ');
    const g = el('g');
    const route = el('path', { class: 'route', d });
    const glow = el('path', { class: 'trail', d, stroke: `url(#${id})` });
    const trail = el('path', { class: 'trail', d, stroke: `url(#${id})` });
    const ring = el('circle', { class: 'here-ring' }), here = el('circle', { class: 'here' });
    const pin = el('g'); pin.append(el('path', { class: 'pin', d: PIN }), el('circle', { class: 'pin-hole', cx: 0, cy: -22, r: 10 }));
    SYMBOL.forEach((d, i) => pin.append(el('path', { class: i ? 'pin-down' : 'pin-up', d, transform: 'translate(0 -22) scale(0.42) translate(-17 -17.1)' })));
    const eta = el('text', { class: 'eta', 'text-anchor': 'middle' });
    const ping = el('circle', { class: 'ping' });
    const halo = el('path', { class: 'arrow-halo' }), arrow = el('path', { class: 'arrow' });
    g.append(route, glow, trail, ring, here, ping, pin, eta, halo, arrow);
    routesLayer.appendChild(g);
    return { g, grad, route, glow, trail, ring, here, pin, eta, ping, halo, arrow };
  }

  // One route, frame by frame. t in ms from its start.
  function draw(a, t) {
    const { r, parts, T } = a, l = r.l, SL = l.stotal;
    const { route, glow, trail, ring, here, pin, eta, ping, halo, arrow, grad } = parts;
    const start = at(l, 0), end = at(l, l.total);
    const out = 1 - smooth(T.arrive + 500, T.end, t);
    // 1. You are here: the start dot, with a slow pulse while the route draws
    here.setAttribute('cx', start.X.toFixed(1)); here.setAttribute('cy', start.Y.toFixed(1));
    here.setAttribute('r', (3.4 / k).toFixed(2)); here.style.strokeWidth = (1.5 / k).toFixed(2);
    here.style.opacity = smooth(0, 250, t) * (1 - smooth(T.drive, T.drive + 400, t));
    const pulse = ((t % 1400) / 1400);
    ring.setAttribute('cx', start.X.toFixed(1)); ring.setAttribute('cy', start.Y.toFixed(1));
    ring.setAttribute('r', ((4 + 12 * pulse) / k).toFixed(2)); ring.style.strokeWidth = (1.2 / k).toFixed(2);
    ring.style.opacity = t < T.drive ? 0.7 * (1 - pulse) : 0;
    // 2. The route draws in, turn by turn, and the pin drops at the end with the time and distance
    const drawn = SL * inOut(t / T.plot);
    route.style.strokeWidth = (2 / k).toFixed(2);
    route.style.strokeDasharray = `${Math.max(drawn, 0.01).toFixed(1)} ${(SL + 10).toFixed(1)}`;
    route.style.opacity = (0.75 * smooth(0, 200, t) - 0.35 * smooth(T.drive, T.arrive, t)) * out;
    const drop = smooth(T.plot - 150, T.plot + 250, t);
    pin.setAttribute('transform', `translate(${end.X.toFixed(1)} ${(end.Y - (1 - drop) * 10 / k).toFixed(1)}) scale(${(1 / k).toFixed(3)})`);
    pin.style.opacity = drop * (1 - smooth(T.arrive - 100, T.arrive + 300, t));
    eta.setAttribute('x', end.X.toFixed(1)); eta.setAttribute('y', (end.Y - 41 / k).toFixed(1));
    eta.style.fontSize = (9.5 / k).toFixed(2) + 'px'; eta.style.strokeWidth = (3 / k).toFixed(2) + 'px';
    eta.style.opacity = 0.9 * smooth(T.plot, T.plot + 400, t) * out;
    // 3. Driving: the arrow follows the route, easing off the start and into the stop, with a fading trail.
    // It lies on the road: drawn in map space and projected, so it foreshortens as it drives away from you.
    const driving = t >= T.drive;
    const D = l.total * inOut((t - T.drive) / (T.arrive - T.drive));
    const p = at(l, D), { ux, uz } = heading(l, D);
    const m = (9 + 5 * p.s) / (k * p.s);            // its size in map units, about 9 to 14 px across
    const ground = (f, r) => project(p.x + (f * ux + r * uz) * m, p.z + (f * uz - r * ux) * m);
    arrow.setAttribute('d', groundPath(ARROW.map(([f, r]) => ground(f, r))));
    arrow.style.strokeWidth = (1.3 / k).toFixed(2);
    halo.setAttribute('d', groundPath(Array.from({ length: 28 }, (_, i) => ground(1.75 * Math.cos((i / 28) * 2 * Math.PI), 1.75 * Math.sin((i / 28) * 2 * Math.PI)))));
    halo.style.strokeWidth = (1 / k).toFixed(2);
    const shown = driving ? smooth(T.drive, T.drive + 300, t) * (1 - smooth(T.arrive - 120, T.arrive + 300, t)) : 0;
    arrow.style.opacity = shown; halo.style.opacity = shown;
    const W = Math.min(90, p.sl), tail = p.sl - W;
    let lo = 0; while (lo < l.slen.length - 1 && l.slen[lo + 1] < tail) lo++;
    const q = l.P[lo];
    grad.setAttribute('x1', q.X.toFixed(1)); grad.setAttribute('y1', q.Y.toFixed(1));
    grad.setAttribute('x2', p.X.toFixed(1)); grad.setAttribute('y2', p.Y.toFixed(1));
    const trailOp = driving ? 1 - smooth(T.arrive - 200, T.arrive + 600, t) : 0;
    for (const [path, w, o] of [[glow, 7, 0.2], [trail, 2.4, 1]]) {
      path.style.strokeWidth = (w / k).toFixed(2);
      path.style.strokeDasharray = `${Math.max(W, 0.01).toFixed(1)} ${(SL + 200).toFixed(1)}`;
      path.style.strokeDashoffset = (-tail).toFixed(1);
      path.style.opacity = trailOp * o;
    }
    // 4. Arrival: the destination pings, then the route fades
    const v = clamp((t - T.arrive + 100) / 1300);
    ping.setAttribute('cx', end.X.toFixed(1)); ping.setAttribute('cy', end.Y.toFixed(1));
    ping.setAttribute('r', ((4 + 22 * (1 - (1 - v) ** 2)) / k).toFixed(2));
    ping.style.strokeWidth = (1.4 / k).toFixed(2);
    ping.style.opacity = t > T.arrive - 100 ? 0.9 * (1 - v) : 0;
    if (t >= T.end) { parts.g.remove(); parts.grad.remove(); r.busy = false; return true; }
    return false;
  }

  const active = new Set();
  let last = -1;
  function start(r, t0 = performance.now()) {
    r.busy = true; last = r.i;
    const L = r.l.total;
    const plot = 800 + L * 0.7, drive = plot + 450, arrive = drive + 2400 + L * 2.6, end = arrive + 1500;
    const a = { r, parts: build(r), T: { plot, drive, arrive, end }, t0 };
    const km = (L * M) / 1000, min = Math.max(1, Math.round((km / 28) * 60));   // M metres per map unit, at 28 km/h in town
    a.parts.eta.textContent = `${min} min · ${km.toFixed(1)} km`;
    active.add(a);
    return a;
  }
  function launch(first) {
    const away = ASH.bands.away(scene);
    if (!document.hidden && !away && measure()) {
      const seen = inViewAll(), pool = seen.filter((r) => !r.busy && (seen.length < 2 || r.i !== last));
      const r = first ? seen[0] : pool[Math.floor(Math.random() * pool.length)];
      if (r && active.size < 2) start(r);
    }
    setTimeout(launch, away ? 600 : 5200 + Math.random() * 1400);
  }

  // Reduced motion: a still map with the traffic in place and one route, half driven
  if (still) {
    placeTraffic(0); placeTrain(0); placeFleet(0);
    const r = inViewAll()[0];
    if (!r) return;
    const a = start(r);
    draw(a, a.T.drive + (a.T.arrive - a.T.drive) * 0.55);
    return;
  }

  let prev = performance.now();
  function frame(now) {
    const gap = now - prev, dt = Math.min(0.05, gap / 1000); prev = now;
    if (ASH.bands.away(scene)) { active.forEach((a) => { a.t0 += gap; }); requestAnimationFrame(frame); return; }   // a route goes on where it stopped
    placeTraffic(dt); placeTrain(dt); placeFleet(dt);
    active.forEach((a) => { if (draw(a, now - a.t0)) active.delete(a); });
    requestAnimationFrame(frame);
  }
  ASH.bands.start(scene, () => {
    prev = performance.now(); requestAnimationFrame(frame);
    setTimeout(() => launch(true), 1300);    // the first route, after the map has drawn in
  });
})();
