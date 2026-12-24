/* ──────────────────────────────────────────────────────────────────────────
   ASH — Smart GeoRisk's login graphic in the header of its page: the seabed relief

   Copied from the glints() function in SmartGeoRisk/platform/assets/js/login.js.
   The relief is in sgr.html, its styles are in src/styles.css.
   Changes for the header: the lights use the part of the terrain that shows, and stop clear of the logo, the words and each other.
   Every profile goes on to the right, as far as a wide header needs (extend). They wait while the header is off screen (bands.js).
   It also draws Smart GeoRisk's card on the home page (.tile), which shows a part of the terrain.
   When the login page changes, build/sync-logins.py says so.

   Angular mapping
     the directive on Smart GeoRisk's <app-seabed-relief>, shared with its login page.
   ────────────────────────────────────────────────────────────────────────── */
// Glints: short lights that start one by one, every 1.5 to 2.8 s, each on a relief profile picked at random.
// A light is one line with a gradient: bright at the head, fading smoothly to nothing at the tail, over a wider,
// fainter copy for its glow. Behind it the terrain line it passes lights up in a long fading wake. It runs in and
// slows to a stop with its head on a visible spot in the middle of the panel; its tail glides in after it and the
// line fades into a glowing dot there. From the dot a small structure draws itself (one of nine offshore
// structures, see BUILDS), holds, and fades away. Then the line grows out of the dot the same way,
// picking up speed, and runs out. Each frame is drawn here (requestAnimationFrame).
// Angular: a small directive on <app-seabed-relief>, started in afterNextRender.
(function glints() {
  const MAX = 10;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.querySelector('svg.relief'), scene = svg?.parentElement;
  if (!svg) return;
  const card = scene.closest('.tile');

  // The login drawing stops at 1075 of its 1000 units, and the header is wider. So every profile goes on with the same
  // relief: from FROM it turns smoothly into its own mirror image, and the nearer ones still hide the ones behind
  if (!card) (function extend() {
    const FROM = 930, TO = 1070, MIRROR = 1660, END = 1570;
    svg.querySelectorAll('.profile').forEach((line) => {
      const n = line.getAttribute('d').slice(1).trim().split(/\s+/).map(Number), pts = [];
      for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
      if (pts[pts.length - 1][0] > END) return;             // the near ones are long enough
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), step = xs[1] - xs[0], out = [];
      for (let x = xs[0]; x <= END; x += step) {
        const t = Math.min(1, Math.max(0, (x - FROM) / (TO - FROM))), k = t * t * (3 - 2 * t);
        const y = (k < 1 ? at(xs, ys, x) * (1 - k) : 0) + (k > 0 ? at(xs, ys, MIRROR - x) * k : 0);
        out.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      const d = `M${out.join(' ')}`, fill = line.previousElementSibling;
      line.setAttribute('d', d);
      if (fill?.classList.contains('occlude')) fill.setAttribute('d', `${d} L${END} 1100 L${xs[0]} 1100Z`);
    });
  })();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Each profile's points, length along the line, and height at the centre, read once
  const box = svg.getBoundingClientRect(), shown = scene.getBoundingClientRect();
  const MID = card ? (1000 * (shown.left + shown.width / 2 - box.left)) / box.width : 500;   // the middle of what shows
  const lines = [...svg.querySelectorAll('.profile')].map((el) => {
    const n = el.getAttribute('d').slice(1).trim().split(/\s+/).map(Number);
    const x = [], y = [], len = [0];
    for (let i = 0; i < n.length; i += 2) { x.push(n[i]); y.push(n[i + 1]); }
    for (let i = 1; i < x.length; i++) len.push(len[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]));
    return { el, x, y, len, mid: at(x, y, MID), busy: false };
  });
  function at(xs, vs, x) { // value of vs where xs crosses x (xs rises left to right)
    let i = 1;
    while (i < xs.length - 1 && xs[i] < x) i++;
    const t = Math.min(1, Math.max(0, (x - xs[i - 1]) / (xs[i] - xs[i - 1])));
    return vs[i - 1] + (vs[i] - vs[i - 1]) * t;
  }
  const pointAt = (l, d) => [at(l.len, l.x, d), at(l.len, l.y, d)];   // the point at a length along a profile
  // A point on a profile is hidden when a nearer profile (later in the SVG) passes above it there
  function seen(l, x) {
    const y = at(l.x, l.y, x);
    for (let k = lines.indexOf(l) + 1; k < lines.length; k++) if (at(lines[k].x, lines[k].y, x) < y - 1) return false;
    return true;
  }
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  // What gets built where a light stops: line drawings in screen pixels, standing on the spot (0, 0), drawn in order
  // from the base up. Never the same one twice in a row.
  const BUILDS = [
    // offshore jacket platform with derrick and crane
    'M-9 0L-6-18M9 0L6-18M-8.2-5L6.8-13M8.2-5L-6.8-13M-11-18H11M-9-18V-23H5V-18M7-18L8.5-32L10-18M7.6-24H9.4M-9-23L-16-28',
    // offshore wind turbine
    'M-3 0H3M0 0V-30M0-30V-42M0-30L10.4-24M0-30L-10.4-24M-1.4-30A1.4 1.4 0 1 0 1.4-30A1.4 1.4 0 1 0-1.4-30',
    // terminal: storage tanks and a jetty with a loading arm
    'M-16 0H20M-14 0V-10Q-9-14-4-10V0M-2 0V-8Q2-11 6-8V0M6-3H18M10-3V0M14-3V0M18-3V0M16-3V-12L12-16',
    // jack-up rig with derrick and helideck
    'M-12 0V-38M12 0V-38M-16-20H16L13-26H-13ZM-5-26L-2-39L1-26M-4-30.5H0M7-26V-29H15',
    // survey vessel with its multibeam swath reaching the seabed
    'M-18 0L-1-25M-9 0L-0.5-25M0 0V-25M9 0L0.5-25M18 0L1-25M-16-30H14L10-25H-12ZM-6-30V-35H2V-30M-2-35V-40M10-30L14-36L17-30',
    // subsea wellhead (christmas tree) on its frame
    'M-10 0H10M-8 0V-4H8V0M-3-4V-16H3V-4M-3-8H-8M-8-10V-6M3-12H8M8-14V-10M-4-16H4M-2-16V-19H2V-16',
    // anchor with its mooring line rising to a vessel
    'M-8-6Q-7 0 0 0Q7 0 8-6M-8-6L-10-3.5M8-6L10-3.5M0 0V-14M-5-11H5M-2-16A2 2 0 1 0 2-16A2 2 0 1 0-2-16M1.4-17.4L14-32',
    // geotechnical CPT rig pushing its rod into the seabed
    'M-11 0L0-26L11 0M3 0L0-26M-6.3-11.5H6.3M-3-26H3V-30H-3ZM0-30V7',
    // pipeline end (PLET) with its valve
    'M-24-1.5H24M-24 1.5H24M-6-1.5V-8H6V-1.5M0-8V-10M-3-13A3 3 0 1 0 3-13A3 3 0 1 0-3-13',
  ];
  let lastBuild = -1;

  // A light: its gradient (tail transparent, head full), the glow and the line that use it, its wake, its dot and
  // the structure it builds
  let defs = svg.querySelector('defs');
  if (!defs) { defs = document.createElementNS(NS, 'defs'); svg.prepend(defs); }
  const lights = [];
  function makeLight() {
    const id = `glint-${lights.length}`;
    const grad = document.createElementNS(NS, 'linearGradient');
    grad.setAttribute('id', id);
    grad.setAttribute('class', 'glint-grad');
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    [[0, 0], [0.45, 0.18], [0.8, 0.6], [1, 1]].forEach(([o, a]) => {   // offset from tail to head, opacity
      const st = document.createElementNS(NS, 'stop');
      st.setAttribute('offset', o);
      st.setAttribute('stop-opacity', a);
      grad.appendChild(st);
    });
    defs.appendChild(grad);
    const wakeGrad = grad.cloneNode(false);                // the wake: transparent far back, faint at the head
    wakeGrad.setAttribute('id', `${id}-wake`);
    [[0, 0], [0.7, 0.35], [1, 0.9]].forEach(([o, a]) => {
      const st = document.createElementNS(NS, 'stop');
      st.setAttribute('offset', o);
      st.setAttribute('stop-opacity', a);
      wakeGrad.appendChild(st);
    });
    defs.appendChild(wakeGrad);
    const path = (cls, g) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); p.setAttribute('stroke', `url(#${g})`); return p; };
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('class', 'glint-dot');
    const build = document.createElementNS(NS, 'path');
    build.setAttribute('class', 'glint-build');
    build.setAttribute('pathLength', '1');                // so it draws in from 0 to 1, whatever its length
    const light = { grad, wakeGrad, wake: path('glint-wake', `${id}-wake`), glow: path('glint-glow', id), line: path('glint', id), dot, build, running: false };
    lights.push(light);
    return light;
  }

  // Every frame: draw each running light at its time
  const active = new Set();
  function frame(now) {
    active.forEach((a) => { if (draw(a, now - a.t0)) { active.delete(a); a.l.busy = false; a.light.running = false; } });
    if (active.size) requestAnimationFrame(frame);
  }
  function draw(a, t) {
    const { light, l, dir, L, W, spot, edgeIn, D1, D4, T1, T4, M, B, ms, s, total } = a;
    const done = t >= ms; if (done) t = ms;
    const tB = T1, tC = T1 + M, tD = T1 + M + B;
    let head, len, op, dOp = 0, dSc = 0.35, wake, wOp, bDraw = 0, bOp = 0;
    if (t < tB) {                                         // runs in, slowing to a stop with its head on the spot
      const u = t / T1;
      head = edgeIn + dir * D1 * (1 - (1 - u) ** 2.2); len = L; op = smooth(0, Math.min(400, T1 / 2), t);
      wake = Math.min(W, Math.abs(head - edgeIn)); wOp = op;   // the line lights up behind it, from where it came in
    } else if (t < tC) {                                  // the tail glides in; the line fades into the dot
      const u = (t - tB) / M;
      head = spot; len = L * (1 - inOut(u)); op = 1 - smooth(0.5, 1, u);
      dOp = smooth(0.25, 0.85, u); dSc = 0.35 + 0.65 * (1 - (1 - smooth(0.2, 1, u)) ** 3);
      wake = Math.min(W, D1); wOp = 1;
    } else if (t < tD) {                                  // a structure draws itself from the dot, holds, and fades
      const v = t - tC;
      head = spot; len = 0; op = 0;
      dOp = 0.8 + 0.2 * Math.cos(2 * Math.PI * 2 * v / B); dSc = 1 - 0.35 * smooth(0, 300, v) * (1 - smooth(B - 450, B, v));   // smaller while it builds
      bDraw = 1 - (1 - clamp(v / 900)) ** 3; bOp = 1 - smooth(B - 450, B, v);
      wake = Math.min(W, D1) * (1 - inOut(clamp(v / B))); wOp = 1 - smooth(0, B, v);   // the wake drains into the spot
    } else {                                              // the line grows out of the dot, picking up speed, and runs out
      const u = (t - tD) / T4, went = D4 * u ** 1.8;      // how far the head has gone from the spot
      head = spot + dir * went; len = Math.min(L, went);
      op = smooth(0, 250, t - tD) * (1 - smooth(ms - 400, ms, t));
      dOp = 1 - smooth(0, 350, t - tD); dSc = 1 - 0.6 * smooth(0, 350, t - tD);
      wake = Math.min(W, went); wOp = op;
    }
    const tail = head - dir * len, start = Math.min(head, tail);
    const [tx, ty] = pointAt(l, tail), [hx, hy] = pointAt(l, head);
    light.grad.setAttribute('x1', tx.toFixed(1)); light.grad.setAttribute('y1', ty.toFixed(1));
    light.grad.setAttribute('x2', hx.toFixed(1)); light.grad.setAttribute('y2', hy.toFixed(1));
    for (const p of [light.glow, light.line]) {
      p.style.strokeDasharray = `${Math.max(len, 0.01).toFixed(2)} ${total + L}`;
      p.style.strokeDashoffset = (-start).toFixed(2);
    }
    // The wake: the stretch of terrain line behind the head, tinted with its own gradient
    const wTail = head - dir * wake, [wx, wy] = pointAt(l, wTail);
    light.wakeGrad.setAttribute('x1', wx.toFixed(1)); light.wakeGrad.setAttribute('y1', wy.toFixed(1));
    light.wakeGrad.setAttribute('x2', hx.toFixed(1)); light.wakeGrad.setAttribute('y2', hy.toFixed(1));
    light.wake.style.strokeDasharray = `${Math.max(wake, 0.01).toFixed(2)} ${total + W}`;
    light.wake.style.strokeDashoffset = (-Math.min(head, wTail)).toFixed(2);
    light.wake.style.opacity = wOp * 0.5;
    light.build.style.strokeDashoffset = (1 - bDraw).toFixed(3);
    light.build.style.opacity = bOp;
    light.line.style.opacity = op;
    light.glow.style.opacity = op * 0.22;
    light.dot.style.opacity = dOp;
    light.dot.setAttribute('r', ((4 / s) * dSc).toFixed(2));   // 4 px on screen at full size
    if (done) { light.line.style.opacity = light.glow.style.opacity = light.wake.style.opacity = light.dot.style.opacity = light.build.style.opacity = 0; }
    return done;
  }

  function launch() {
    const light = lights.find((g) => !g.running) || (lights.length < MAX ? makeLight() : null);
    if (!light || !run(light)) return setTimeout(launch, 1000);
    setTimeout(launch, 1540 + Math.random() * 1260);  // always before the current one's dot fades: never none
  }

  function run(light) {
    const r = svg.getBoundingClientRect(), f = scene.getBoundingClientRect();
    if (!r.width || !r.height || document.hidden || ASH.bands.away(scene)) return false;
    // The part of the viewBox that shows in the band
    const s = r.width / 1000;
    const x0 = (f.left - r.left) / s, x1 = (f.right - r.left) / s;
    const y0 = (f.top - r.top) / s, h = f.height / s;
    const words = ASH.bands.words(scene);
    const y1 = y0 + h * (card ? 0.76 : 0.94);      // in a card: above the fade that its logo stands on
    // A free profile with room above it for the structure (44 px, in a header under the 25 px of the wavy edge), spread evenly over the height of the terrain,
    // not over the profiles (the far ones are close together)
    const pool = lines.filter((l) => !l.busy && l.mid > y0 + (card ? 48 : 69) / s && l.mid < y1);
    if (!pool.length) return false;
    const lo = Math.min(...pool.map((p) => p.mid)), hi = Math.max(...pool.map((p) => p.mid));
    const want = lo + Math.random() * (hi - lo);
    const l = pool.reduce((best, p) => (Math.abs(p.mid - want) < Math.abs(best.mid - want) ? p : best));

    // Where the head stops: a spot that nearer profiles don't hide, with room for its structure clear of the logo and
    // the words, and away from the structures already standing (the band is low, so they would overlap)
    const open = (x) => {
      const px = r.left + x * s, py = r.top + at(l.x, l.y, x) * s;
      return px < words.left - 36 || px > words.right + 36 || py < words.top - 12 || py > words.bottom + 56;
    };
    let sx = null;
    const taken = [...active].map((a) => a.sx);
    for (let t = 0; t < 14 && sx === null; t++) {
      const x = x0 + 30 / s + (x1 - x0 - 60 / s) * Math.random();
      if (open(x) && seen(l, x) && taken.every((o) => Math.abs(o - x) > 70 / s)) sx = x;
    }
    if (sx === null) return false;
    l.busy = true; light.running = true;

    // Distances along the line (map units). dir is +1 towards higher lengths, -1 the other way.
    const L = 100, total = l.len[l.len.length - 1], dir = Math.random() < 0.5 ? 1 : -1;
    const spot = at(l.x, l.len, sx);
    const edgeIn = at(l.x, l.len, dir > 0 ? x0 : x1), edgeOut = at(l.x, l.len, dir > 0 ? x1 : x0);
    const D1 = Math.abs(spot - edgeIn), D4 = Math.abs(edgeOut - spot) + L;   // head travel in, and out (until the tail leaves)
    // Timing: 3.5 to 4.9 s of travel shared by the two runs, 0.42 s into the dot, 1.05 s of pulsing
    const travel = 3500 + Math.random() * 1350, T1 = travel * D1 / (D1 + D4), T4 = travel - T1;
    // ... and at the stop: 0.42 s into the dot, then 1.85 s for the structure (0.9 s drawing, a hold, 0.45 s fading)
    const M = 420, B = 1850, W = 320;                     // W: the longest wake, in map units

    // Place it after its profile (nearer profiles keep hiding it) and the dot on top of everything
    const d = l.el.getAttribute('d');
    light.wake.setAttribute('d', d); light.glow.setAttribute('d', d); light.line.setAttribute('d', d);
    light.wake.style.strokeWidth = (1.6 / s).toFixed(2);
    light.glow.style.strokeWidth = (7 / s).toFixed(2);   // px on screen
    light.line.style.strokeWidth = (2.2 / s).toFixed(2);
    l.el.after(light.wake, light.glow, light.line);
    const sy = at(l.x, l.y, sx);
    let pick = Math.floor(Math.random() * (BUILDS.length - 1));
    if (pick >= lastBuild && lastBuild >= 0) pick++;      // anything but the last one
    lastBuild = pick;
    light.build.setAttribute('d', BUILDS[pick]);
    light.build.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${(1 / s).toFixed(4)})`);   // 1 unit = 1 px
    svg.append(light.build, light.dot);                   // on top of the terrain, the dot over the structure's base
    light.dot.setAttribute('cx', sx.toFixed(1));
    light.dot.setAttribute('cy', sy.toFixed(1));

    const a = { light, l, dir, L, W, spot, edgeIn, D1, D4, T1, T4, M, B, ms: T1 + M + B + T4, s, sx, total, t0: performance.now() };
    draw(a, 0);
    if (!active.size) requestAnimationFrame(frame);
    active.add(a);
    return true;
  }

  ASH.bands.start(scene, () => setTimeout(launch, 1400));   // the first one, after the profiles have appeared
})();
