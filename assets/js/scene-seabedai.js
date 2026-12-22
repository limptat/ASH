/* ──────────────────────────────────────────────────────────────────────────
   ASH — SeabedAI's login graphic in its band: the seabed floor

   Copied from the floor() function in seabedAI/platform/assets/js/login.js. It
   draws everything on the two canvases in index.html; the colours are the
   --floor-* values in src/styles.css.
   Changes for the gateway: the floor starts just under the band's wavy edge
   (floorEdge); the view and the size of a scan follow the low, wide band; the
   scans stay left of the fade before the logo (--clear); there is no colour mode
   to follow.
   When the login page changes, build/sync-logins.py says so.

   Angular mapping
     the directive on SeabedAI's <app-seabed-floor>, shared with its login page.
   ────────────────────────────────────────────────────────────────────────── */
/* ── The seabed floor ──────────────────────────────────────────────────────
   The solid ground at the bottom of the sea, seen from just above it. Sand ripples run across the floor in
   fine lines, in perspective, following the gentle rise and fall of the ground, and fade into deep water
   towards the horizon. Light from the surface, far above, moves slowly over the floor as caustics: where it
   crosses a ripple crest, the crest glints. A few flakes of marine snow sink through the water.
   Short scans keep appearing all over the floor, one after another, like the sonar contacts on AIROV's login: each
   slides in, stops where it finds something while sonar rings spread over the sand, and moves out (see "The scans").
   Everything moves slowly and stays faint, so the band stays calm beside the logo.
   Two canvases: .floor-lines (the ripples, drawn once for each size and colour mode) and .floor-light (the
   caustics, the scan, its finds and the snow, drawn every frame at low cost). Colours come from the --floor-* values in
   src/styles.css. With reduced motion the floor is drawn once, with a scan stopped at a find, and stays still. */
(function floor() {
  const lines = document.querySelector('canvas.floor-lines');
  const light = document.querySelector('canvas.floor-light');
  if (!lines || !light) return;
  const panel = lines.parentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  function rng(seed) {
    return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function noiseOf(rnd) {                    // smooth value noise, 0..1
    const P = new Uint8Array(512), V = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; V[i] = rnd(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]], c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    return (x, y) => 0.6 * n(x, y) + 0.3 * n(x * 2.1 + 5.3, y * 2.1 - 1.7) + 0.1 * n(x * 4.3 - 2.9, y * 4.3 + 8.1);
  }
  const rnd = rng(7121);                     // the same floor every visit: it is the brand, not a survey
  const noise = noiseOf(rnd);

  /* Colours, from CSS so they follow the mode */
  let C = null;
  function readColours() {
    const cs = getComputedStyle(panel);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    C = {
      line: v('--floor-line', '#E8F2F6'), lineAlpha: parseFloat(v('--floor-line-alpha', '0.2')),
      glint: v('--floor-glint', '#00CCFF'), glintAlpha: parseFloat(v('--floor-glint-alpha', '0.8')),
      wash: parseFloat(v('--floor-wash', '0.05')),
      snow: v('--floor-snow', '#E8F2F6'), snowAlpha: parseFloat(v('--floor-snow-alpha', '0.35')),
      scanAlpha: parseFloat(v('--floor-scan-alpha', '0.9')), scanWash: parseFloat(v('--floor-scan-wash', '0.06')),
      findAlpha: parseFloat(v('--floor-find-alpha', '0.85')),
      core: v('--floor-core', '#FFFFFF'), coreAlpha: parseFloat(v('--floor-core-alpha', '0.12')),
    };
    const probe = document.createElement('canvas').getContext('2d');
    const rgbOf = (colour) => { probe.fillStyle = colour; return [1, 3, 5].map((i) => parseInt(String(probe.fillStyle).slice(i, i + 2), 16)); };
    C.rgb = rgbOf(C.glint); C.coreRgb = rgbOf(C.core);   // the canvas spells any CSS colour as #rrggbb
  }

  /* The view: a camera just above the floor, looking down over it, so the ripples run up the panel to just below the logo.
     World units: x across, z away from the viewer, y up. Ripples are LAM apart. */
  const CAM = 2.2, LAM = 0.25;
  let W = 0, H = 0, dpr = 1, f = 0, hz = 0, zNear = 0, zFar = 0, ripples = [];
  const ground = (x, z) => 1.6 * (noise(x * 0.09 + 3.1, z * 0.09) - 0.5) + 0.3 * Math.sin(x * 0.21 + z * 0.13);   // the floor's gentle rise and fall
  const screen = (x, z, y) => [W / 2 + (f * x) / z, hz + (f * (CAM - y)) / z];

  const floorEdge = () => H * 0.24;            // gateway: how far down the band the last ripples lie, just under its wavy edge
  function layout() {
    W = panel.clientWidth; H = panel.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    f = Math.max(H * 0.9, W * 0.55);           // gateway: the band is wide and low, so the view follows its width
    zFar = Math.sqrt((f * CAM * LAM) / 3);     // past here two ripples are under 3px apart: deep water takes over
    hz = floorEdge() - (f * CAM) / zFar;       // the horizon itself lies above the last ripple, out of sight
    zNear = (f * CAM) / (H - hz) * 0.85;
    ripples = [];
    for (let k = 0, zc = zNear; zc < zFar; k++, zc += LAM) {
      const pts = [], N = 110;
      const half = ((W / 2 + 40) * (zc + LAM * 1.9)) / f;   // wide enough at the furthest a crest wanders back
      for (let i = 0; i <= N; i++) {
        const x = -half + (2 * half * i) / N;
        // crests meander together (the noise is shared by neighbours), with a small sway of their own
        const z = zc + LAM * (2.6 * (noise(x * 0.22 + 9, zc * 0.22) - 0.5) + 0.22 * Math.sin(x * 1.25 + k * 0.9) + 0.18 * (noise(x * 0.9, k * 0.5) - 0.5));
        pts.push(screen(x, z, ground(x, z)));
      }
      const fade = 1 - smooth(zFar * 0.45, zFar * 1.1, zc);          // deep water swallows the far floor
      const near = 0.75 + 0.25 * (1 - smooth(zNear, zNear * 3, zc));
      ripples.push({ pts, z: zc, a: fade * near, w: zc < zNear * 2 ? 1.1 : 0.9 });
    }
  }

  // The ripples, drawn once: on .floor-lines in the line colour, and as a white mask for the glints
  const mask = document.createElement('canvas');
  function drawRipples() {
    for (const [cv, colour, alpha, widen] of [[lines, C.line, C.lineAlpha, 1], [mask, '#fff', 1, 1.6]]) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = colour;
      for (const r of ripples) {
        if (r.a <= 0.01) continue;
        g.globalAlpha = alpha * r.a; g.lineWidth = r.w * widen;
        g.beginPath();
        r.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }
    }
  }

  // The caustic light: a web of bright cell edges (tileable), in the glint colour, its strength in the alpha
  const TEX = 256, TILE = 2.4;               // one tile covers TILE world units of floor
  let caustic = null;
  let web = null;                            // the web's strength per texel, worked out once
  function makeWeb() {
    const r = rng(311), cells = [];
    for (let i = 0; i < 18; i++) { const x = r() * TEX, y = r() * TEX; for (const ox of [-TEX, 0, TEX]) for (const oy of [-TEX, 0, TEX]) cells.push(x + ox, y + oy); }
    web = new Uint8ClampedArray(TEX * TEX);
    for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
      let f1 = 1e9, f2 = 1e9;
      for (let i = 0; i < cells.length; i += 2) {
        const dx = x - cells[i], dy = y - cells[i + 1], dd = dx * dx + dy * dy;
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const edge = Math.sqrt(f2) - Math.sqrt(f1);               // small near a cell's edge
      web[y * TEX + x] = Math.round(255 * (0.16 + 0.84 * Math.exp(-edge / 5.5)));
    }
  }
  function makeCaustic() {
    if (!web) makeWeb();
    const cv = Object.assign(document.createElement('canvas'), { width: TEX, height: TEX });
    const g = cv.getContext('2d'), img = g.createImageData(TEX, TEX), d = img.data;
    g.fillStyle = C.glint;                     // the canvas spells any CSS colour as #rrggbb (CSS may give #0cf)
    const hex = String(g.fillStyle).replace('#', ''), rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (let i = 0, k = 0; i < web.length; i++, k += 4) { d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = web[i]; }
    g.putImageData(img, 0, 0);
    caustic = { a: litA.getContext('2d').createPattern(cv, 'repeat'), b: litB.getContext('2d').createPattern(cv, 'repeat') };
  }

  // Marine snow: a few flakes sinking slowly, nearer ones larger and quicker
  let snow = [];
  function makeSnow() {
    const r = rng(99), count = Math.round(clamp((W * H) / 16000, 18, 70));
    snow = Array.from({ length: count }, () => {
      const near = r() ** 2;
      return { x: r() * W, y: r() * H, s: 0.5 + near * 1.3, v: 4 + near * 9, a: 0.3 + 0.7 * r(), ph: r() * 6.28, sw: 3 + r() * 6 };
    });
  }

  // One frame of light: the caustic web laid on the floor in perspective, band by band, in two layers drifting
  // across each other (their product shimmers); then kept only where it meets a ripple crest
  const litA = document.createElement('canvas'), litB = document.createElement('canvas');
  const litC = document.createElement('canvas');           // the finished light: wash and glints together
  let lightAge = 0;
  function layLight(cv, pat, du, dv) {
    const l = cv.getContext('2d');
    l.setTransform(dpr, 0, 0, dpr, 0, 0);
    l.clearRect(0, 0, W, H);
    const yTop = hz + (f * CAM) / zFar, BAND = 6;
    for (let y0 = Math.floor(yTop); y0 < H; y0 += BAND) {
      const y1 = Math.min(H, y0 + BAND), z0 = (f * CAM) / (y0 - hz), z1 = (f * CAM) / (y1 - hz);
      const z = (z0 + z1) / 2, s = (f * TILE) / (z * TEX);        // screen px per texel, across
      const v0 = (z0 / TILE + dv) * TEX, v1 = (z1 / TILE + dv) * TEX, dy = (y1 - y0) / (v1 - v0);
      pat.setTransform(new DOMMatrix([s, 0, 0, dy, W / 2 - (f / z) * TILE * du, y0 - dy * v0]));
      l.fillStyle = pat;
      l.fillRect(0, y0, W, y1 - y0);
    }
    l.setTransform(1, 0, 0, 1, 0, 0);
  }
  function drawLight(t) {
    const g = light.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, light.width, light.height);
    if (!caustic) return;
    if (!still && lightAge++ % 2) { g.drawImage(litC, 0, 0); return; }   // it moves so slowly that every other frame is enough
    layLight(litA, caustic.a, 0.05 * t, 0.032 * t);              // world units per second
    layLight(litB, caustic.b, 0.37 - 0.037 * t, 0.21 + 0.046 * t);
    const l = litA.getContext('2d');
    l.globalCompositeOperation = 'destination-in'; l.drawImage(litB, 0, 0);
    const c = litC.getContext('2d');
    c.globalAlpha = 1; c.clearRect(0, 0, litC.width, litC.height);
    c.globalAlpha = C.wash; c.drawImage(litA, 0, 0);               // a faint wash of light over the floor
    l.drawImage(mask, 0, 0);                                         // glints: the light, only on the crests
    l.globalCompositeOperation = 'source-over';
    c.globalAlpha = C.glintAlpha; c.drawImage(litA, 0, 0);
    g.drawImage(litC, 0, 0);
  }
  function drawSnow(t) {
    const g = light.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.snow;
    for (const p of snow) {
      const y = (p.y + p.v * t) % (H + 10) - 5, x = p.x + Math.sin(t * 0.3 + p.ph) * p.sw;
      g.globalAlpha = C.snowAlpha * p.a * (0.35 + 0.65 * smooth(0, H * 0.25, y));   // thinner high up
      g.beginPath(); g.arc(x, y, p.s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  /* The scans: like AIROV's sonar contacts, one after another, all over the floor, without a break. Each is a short
     pair of lines with a soft white glow between them: it slides in from the left, lighting the ripples it crosses,
     stops where it has found something while sonar rings spread over the sand, then moves out to the right and is
     gone. The next one has already started somewhere else, so two or three are always on the floor. They are
     smaller further away, and stay left of the fade before the logo. No labels and no boxes, so the panel stays
     calm. The places come from a fixed seed and repeat: every visit plays the same. */
  const EVERY = 1.7;                                       // seconds from one scan to the next
  const IN = 1.4, HOLD = 1.8, OUT = 1.2, LIFE = IN + HOLD + OUT;
  const PINGS = [0, 0.6], PING = 1.5;                      // the sonar: when each ring sets out, and how long it runs
  const PLACES = 24;                                       // then round again
  const scanCv = document.createElement('canvas');
  const fadeAt = (z) => 1 - smooth(zFar * 0.45, zFar * 1.1, z);   // deep water swallows the far floor
  const rgba = (a, c = C.rgb) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  let clear = 1;                                           // gateway: how far across the graphic is at full strength (--clear)
  let places = null;
  function measureClear() {
    clear = (parseFloat(getComputedStyle(panel).getPropertyValue('--clear')) || 100) / 100;
    places = null;
  }
  // 0..1 at an even speed, slowing to rest over the last part (run backwards, it sets off from rest)
  const glide = (p) => (p < 0.4 ? 1.4286 * p : 0.5714 + 1.4286 * (p - 0.4 - (p - 0.4) ** 2 / 1.2));
  function makePlaces() {
    const r = rng(4001), edge = hz + (f * CAM) / zFar;       // the last ripples
    const gap = clamp(H * 0.045, 8, 14), tall = clamp(H * 0.36, 56, 120),   // gateway: from the band's height
            run = clamp(W * 0.13, 36, 120);
    places = [];
    for (let k = 0; k < PLACES; k++) {
      let hit = null;
      for (let tries = 0; tries < 400 && !hit; tries++) {
        const fr = 0.06 + 0.66 * r(), z = 1 / (1 / zFar + ((H - hz) / (f * CAM) - 1 / zFar) * fr);   // even steps down the screen
        const sx = Math.round(W * clear * (0.06 + 0.88 * r())) + 0.5, x = ((sx - W / 2) * z) / f, sy = screen(x, z, ground(x, z))[1];
        const s = 0.62 + 0.62 * fr, G = Math.round(gap * s), h = Math.round(tall * s), reach = Math.min(0.12 * W, 0.17 * H) * s;
        const box = [Math.min(sx - run * s - G, sx - reach), sy - h / 2, Math.max(sx + run * s * 0.7 + G, sx + reach), sy + h / 2];
        if (box[1] < edge - 8 || box[3] > H * 0.88) continue;
        const room = tries < 120 ? 0.34 : tries < 240 ? 0.16 : 0;   // well apart from the ones still on the floor, if there's room
        const near = [places[k - 1], places[k - 2], ...(k > PLACES - 3 ? [places[0], places[1]] : [])];
        if (near.some((q) => q && Math.hypot(q.sx - sx, (q.sy - sy) * 1.3) < W * room)) continue;
        hit = { x, z, sx, sy, s, G, h, run: run * s, reach: (reach * z) / f, a: 0.45 + 0.55 * fadeAt(z) };
      }
      places.push(hit);
    }
  }
  function drawScan(t) {
    if (!places) makePlaces();
    const g = light.getContext('2d'), k = Math.floor(t / EVERY), back = Math.ceil((LIFE + 1) / EVERY);
    for (let n = Math.max(0, k - back); n <= k; n++) {
      const p = places[n % PLACES], age = t - n * EVERY;
      if (p) { if (age < LIFE) drawBar(g, p, age); drawFind(g, p, age - IN + 0.25); }
    }
    g.globalAlpha = 1;
  }
  function drawBar(g, p, age) {
    const held = age - IN, off = held - HOLD;
    const x = p.sx + (held < 0 ? -p.run * (1 - glide(age / IN)) : off > 0 ? p.run * 0.7 * (1 - glide(1 - off / OUT)) : 0);
    const show = p.a * smooth(0, 0.7, age) * (1 - smooth(0.25, OUT, off));
    if (show <= 0.01) return;
    const lit = held < 0 ? 1 : 1 - 0.45 * smooth(0, 0.8, held);          // the lit ripples dim as the sonar takes over
    const { G, h } = p, lead = x + G, L = p.run * 1.5 + G, top = Math.round(p.sy - h / 2), halo = 8;
    const x0 = Math.floor(Math.max(0, lead - L)), x1 = Math.ceil(Math.min(W, lead + halo + 1));
    if (x1 <= x0) return;
    const c = scanCv.getContext('2d');
    const upright = c.createLinearGradient(0, top, 0, top + h);          // soft at both ends
    for (const [q, a] of [[0, 0], [0.12, 0.3], [0.32, 1], [0.68, 1], [0.88, 0.3], [1, 0]]) upright.addColorStop(q, rgba(a));
    const box = [x0 * dpr, top * dpr, (x1 - x0) * dpr, h * dpr];
    const put = (a) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(scanCv, ...box, ...box); };
    const begin = () => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(x0, top, x1 - x0, h); };
    const soften = () => { c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.fillStyle = upright; c.fillRect(x0, top, x1 - x0, h); };
    c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.beginPath(); c.rect(x0, top, x1 - x0, h); c.clip();
    // The floor it has just crossed: a faint glow over the sand, and strongly on the ripple crests
    begin();
    const wake = c.createLinearGradient(lead - L, 0, lead, 0);
    for (const q of [0, 0.25, 0.5, 0.7, 0.85, 1]) wake.addColorStop(q, rgba(q ** 1.8));
    c.fillStyle = wake; c.fillRect(x0, top, Math.max(0, lead - x0), h);
    soften();
    put(C.scanAlpha * C.scanWash * lit * show);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(mask, ...box, ...box);
    put(C.scanAlpha * lit * show);
    // The pair of lines, each with a soft halo, and the glow between them
    begin();
    const across = c.createLinearGradient(x - G, 0, x + G, 0);
    for (const [q, a] of [[0, 0.35], [0.25, 0.8], [0.5, 1], [0.75, 0.8], [1, 0.35]]) across.addColorStop(q, rgba(a, C.coreRgb));
    c.globalAlpha = C.coreAlpha; c.fillStyle = across; c.fillRect(x - G, top, 2 * G, h);
    c.fillStyle = rgba(1);
    for (const side of [-G, G]) for (const [w, a] of [[15, 0.03], [7, 0.06], [3, 0.24], [1, 0.9]]) {
      c.globalAlpha = C.scanAlpha * a; c.fillRect(x + side - w / 2, top, w, h);
    }
    soften();
    put(show);
    c.restore();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function drawFind(g, h, age) {
    const life = smooth(0, 0.35, age) * (1 - smooth(HOLD + 0.5, HOLD + OUT + 0.6, age)) * h.a * C.findAlpha;
    if (life <= 0.01) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const x = h.sx, y = h.sy, R = 19 * h.s, glow = g.createRadialGradient(x, y, 0, x, y, R);
    glow.addColorStop(0, rgba(0.5)); glow.addColorStop(0.45, rgba(0.14)); glow.addColorStop(1, rgba(0));
    g.globalAlpha = life * (0.6 + 0.4 * Math.exp(-age / 2)); g.fillStyle = glow;
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    g.fillStyle = rgba(1);
    g.beginPath(); g.arc(x, y, 2.3 * h.s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = rgba(1);
    const ring = (rad, a, w) => {                          // a ring lying on the sand, following the ground
      if (a <= 0.01) return;
      g.globalAlpha = a; g.lineWidth = w; g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const th = (Math.PI * 2 * i) / 48, rx = h.x + rad * Math.cos(th), rz = h.z + rad * Math.sin(th);
        const [sx, sy] = screen(rx, rz, ground(rx, rz));
        i ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
      }
      g.stroke();
    };
    for (const at of PINGS) {                              // the sonar
      const e = (age - 0.25 - at) / PING;
      if (e > 0 && e < 1) ring(h.reach * (0.08 + 0.92 * (1 - (1 - e) ** 2)), life * 0.8 * (1 - e) ** 1.2, 1.25);
    }
    ring(h.reach * 0.14, life * 0.45, 1);                  // and a small ring that marks the find
  }
  function stillTime() {                                   // reduced motion: one stopped at its find, others coming and going
    if (!places) makePlaces();
    for (let k = 2; k < PLACES; k++) {
      const [a, b, c] = [places[k], places[k - 1], places[k - 2]];
      if (a && b && c && a.sx > W * clear * 0.35 && a.sx < W * clear && a.s > 0.75) return k * EVERY + IN + 0.65;
    }
    return 2 * EVERY + IN + 0.65;
  }

  /* Run */
  let raf = 0, t0 = performance.now();
  function build() {
    readColours();
    layout();
    if (W < 40 || H < 40) return;
    drawRipples();
    light.width = lines.width; light.height = lines.height;
    litA.width = litB.width = litC.width = lines.width; litA.height = litB.height = litC.height = lines.height; lightAge = 0;
    scanCv.width = lines.width; scanCv.height = lines.height;
    makeCaustic(); makeSnow(); measureClear();
    draw(still ? stillTime() : (performance.now() - t0) / 1000);
  }
  function draw(t) { drawLight(t); drawScan(t); drawSnow(t); }
  function frame(now) { draw((now - t0) / 1000); raf = requestAnimationFrame(frame); }

  build();
  if (!still) raf = requestAnimationFrame(frame);
  panel.classList.add('is-ready');

  // A new size: lay the floor out again (after the window settles)
  let size = [panel.clientWidth, panel.clientHeight], timer = 0;
  new ResizeObserver(() => {
    const now = [panel.clientWidth, panel.clientHeight];
    if (Math.abs(now[0] - size[0]) < 2 && Math.abs(now[1] - size[1]) < 2) return;
    size = now; clearTimeout(timer); timer = setTimeout(build, 200);
  }).observe(panel);
})();
