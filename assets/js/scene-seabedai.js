/* ──────────────────────────────────────────────────────────────────────────
   ASH — SeabedAI's login graphic in its band: the seabed floor

   Copied from the floor() function in seabedAI/platform/assets/js/login.js. It
   draws everything on the two canvases in index.html; the colours are the
   --floor-* values in src/styles.css.
   Changes for the gateway: the horizon is higher and the ripples run further, as
   the band is low; what the scan finds stays left of the fade before the logo
   (--clear); there is no colour mode to follow.
   When the login page changes, build/sync-logins.py says so.

   Angular mapping
     the directive on SeabedAI's <app-seabed-floor>, shared with its login page.
   ────────────────────────────────────────────────────────────────────────── */
/* ── The seabed floor ──────────────────────────────────────────────────────
   The solid ground at the bottom of the sea, seen from just above it. Sand ripples run across the floor in
   fine lines, in perspective, following the gentle rise and fall of the ground, and fade into deep water
   towards the horizon. Light from the surface, far above, moves slowly over the floor as caustics: where it
   crosses a ripple crest, the crest glints. A few flakes of marine snow sink through the water.
   A survey pass crosses the floor from left to right every 16 s, lighting the ripples, and finds something:
   a soft point with a ring on the sand, which stays a few seconds and fades (see "The scan" below).
   Everything moves slowly and stays faint, so the band stays calm beside the logo.
   Two canvases: .floor-lines (the ripples, drawn once for each size and colour mode) and .floor-light (the
   caustics, the scan, its finds and the snow, drawn every frame at low cost). Colours come from the --floor-* values in
   src/styles.css. With reduced motion the floor is drawn once, just after the scan has found something, and stays still. */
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
    };
    const probe = document.createElement('canvas').getContext('2d');
    probe.fillStyle = C.glint;                 // the canvas spells any CSS colour as #rrggbb
    C.rgb = [1, 3, 5].map((i) => parseInt(String(probe.fillStyle).slice(i, i + 2), 16));
  }

  /* The view: a camera just above the floor, looking towards a horizon near the top of the band.
     World units: x across, z away from the viewer, y up. Ripples are LAM apart. */
  const CAM = 1.5, LAM = 0.34;
  let W = 0, H = 0, dpr = 1, f = 0, hz = 0, zNear = 0, zFar = 0, ripples = [];
  const ground = (x, z) => 1.1 * (noise(x * 0.09 + 3.1, z * 0.09) - 0.5) + 0.22 * Math.sin(x * 0.21 + z * 0.13);   // the floor's gentle rise and fall
  const screen = (x, z, y) => [W / 2 + (f * x) / z, hz + (f * (CAM - y)) / z];

  function layout() {
    W = panel.clientWidth; H = panel.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    hz = H * 0.12; f = H * 0.9;                 // gateway: a low band, so the horizon is higher up in it
    zNear = (f * CAM) / (H - hz) * 0.85;
    zFar = Math.sqrt((f * CAM * LAM) / 2.2);   // past here two ripples are under 2.2px apart: deep water takes over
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
      const fade = 1 - smooth(zFar * 0.35, zFar, zc);          // deep water swallows the far floor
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
    layLight(litA, caustic.a, 0.05 * t, 0.032 * t);              // world units per second
    layLight(litB, caustic.b, 0.37 - 0.037 * t, 0.21 + 0.046 * t);
    const l = litA.getContext('2d');
    l.globalCompositeOperation = 'destination-in'; l.drawImage(litB, 0, 0);
    g.globalAlpha = C.wash; g.drawImage(litA, 0, 0);               // a faint wash of light over the floor
    l.drawImage(mask, 0, 0);                                         // glints: the light, only on the crests
    l.globalCompositeOperation = 'source-over';
    g.globalAlpha = C.glintAlpha; g.drawImage(litA, 0, 0);
    g.globalAlpha = 1;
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

  /* The scan: a survey pass crosses the floor from left to right, an upright line from the deep water down to the
     near sand. Behind it the ripple crests light up, then slowly fade, as if the floor had just been surveyed.
     As it goes it finds something, once or twice a pass: a soft point on the floor that brightens as the line
     crosses it, one faint ring spreading out over the sand, and a small ring that marks it while it stays.
     No labels and no boxes, so the panel stays calm. Passes and finds come from fixed seeds: every visit plays
     the same. */
  const SCAN = 14, REST = 2, CYCLE = SCAN + REST;          // seconds: a pass, then a pause
  const scanCv = document.createElement('canvas');
  const fadeAt = (z) => 1 - smooth(zFar * 0.35, zFar, z);   // deep water swallows the far floor
  const rgba = (a) => `rgba(${C.rgb[0]},${C.rgb[1]},${C.rgb[2]},${a})`;
  let clear = 1;                                           // how far across the graphic is at full strength (--clear)
  const finds = new Map();
  function measureClear() {                                // gateway: finds stay left of the fade before the logo
    clear = (parseFloat(getComputedStyle(panel).getPropertyValue('--clear')) || 100) / 100;
    finds.clear();
  }
  const izOfY = (fr) => ((H - hz) * fr) / (f * CAM);        // a height on the floor (0 horizon, 1 bottom), in 1/z
  const wake = () => W * 0.42;                             // how far behind the line the floor stays lit
  const scanX = (u) => -20 + (W + wake() + 20) * u;        // the line runs on until its wake has left too
  function findsOf(k) {                                    // what pass k finds: one or two things
    if (finds.has(k)) return finds.get(k);
    const r = rng(4001 + k * 7919), hits = [], want = r() < 0.55 ? 2 : 1;
    for (let tries = 0; tries < 40 && hits.length < want; tries++) {
      const z = 1 / (izOfY(0.24) + izOfY(0.28) * r());      // even steps down the screen
      const sx = W * clear * (0.12 + 0.82 * r()), x = ((sx - W / 2) * z) / f;
      if (hits.some((h) => Math.abs(h.sx - sx) < W * 0.25)) continue;
      hits.push({ x, z, sx, at: k * CYCLE + (SCAN * (sx + 20)) / (W + wake() + 20) });   // when the line reaches it
    }
    finds.set(k, hits);
    return hits;
  }
  function drawScan(t) {
    const g = light.getContext('2d'), k = Math.floor(t / CYCLE), u = (t - k * CYCLE) / SCAN;
    if (u < 1) {
      const x = scanX(u), L = wake(), top = Math.floor(hz + (0.6 * f * CAM) / zFar), bottom = H;   // from the far floor down
      const x0 = Math.max(0, Math.floor(x - L)), x1 = Math.min(W, Math.ceil(x + 10));
      const upright = (c) => {                             // fades into deep water at the top
        const v = c.createLinearGradient(0, top, 0, bottom);
        v.addColorStop(0, rgba(0)); v.addColorStop(0.1, rgba(0.35)); v.addColorStop(0.3, rgba(1)); v.addColorStop(1, rgba(0.8));
        return v;
      };
      if (x1 > x0) {
        // The lit floor, on its own canvas: strongest at the line, a long soft wake to its left...
        const s = scanCv.getContext('2d');
        s.setTransform(dpr, 0, 0, dpr, 0, 0);
        s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1;
        s.save(); s.beginPath(); s.rect(x0, top, x1 - x0, bottom - top); s.clip();   // only the lit strip is worked on
        s.clearRect(x0, top, x1 - x0, bottom - top);
        const h = s.createLinearGradient(x - L, 0, x + 10, 0), at = L / (L + 10);
        for (const q of [0, 0.25, 0.5, 0.7, 0.85, 0.94, 1]) h.addColorStop(q * at, rgba(q ** 2.4));
        h.addColorStop(1, rgba(0));
        s.fillStyle = h; s.fillRect(x0, top, x1 - x0, bottom - top);
        s.globalCompositeOperation = 'destination-in';
        s.fillStyle = upright(s); s.fillRect(x0, top, x1 - x0, bottom - top);
        // ...as a faint glow over the sand, and strongly on the ripple crests
        const box = [x0 * dpr, top * dpr, (x1 - x0) * dpr, (bottom - top) * dpr];
        const put = () => g.drawImage(scanCv, ...box, ...box);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = C.scanAlpha * C.scanWash; put();
        s.setTransform(1, 0, 0, 1, 0, 0);
        s.drawImage(mask, ...box, ...box);
        s.restore();
        g.globalAlpha = C.scanAlpha; put();
      }
      // The line itself: fine, upright, with a soft halo
      if (x > -10 && x < W + 10) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = upright(g);
        for (const [w, a] of [[7, 0.05], [3, 0.12], [1, 0.55]]) {
          g.globalAlpha = C.scanAlpha * a; g.fillRect(x - w / 2, top, w, bottom - top);
        }
      }
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const kk of [k - 1, k]) {
      if (kk < 0) continue;
      for (const h of findsOf(kk)) if (t >= h.at && t - h.at < 12) drawFind(g, h, t - h.at);
    }
    g.globalAlpha = 1;
  }
  function drawFind(g, h, age) {
    const life = smooth(0, 0.25, age) * (1 - smooth(8, 12, age)) * fadeAt(h.z) * C.findAlpha;
    if (life <= 0.01) return;
    const [x, y] = screen(h.x, h.z, ground(h.x, h.z)), s = clamp(f / h.z / 300, 0.6, 1.3);   // nearer, a little larger
    const flare = 0.55 + 0.45 * Math.exp(-age / 1.2);                // bright as the scan crosses it, then it settles
    const R = 18 * s, glow = g.createRadialGradient(x, y, 0, x, y, R);
    glow.addColorStop(0, rgba(0.42)); glow.addColorStop(0.45, rgba(0.12)); glow.addColorStop(1, rgba(0));
    g.globalAlpha = life * flare; g.fillStyle = glow;
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    g.fillStyle = rgba(1);
    g.beginPath(); g.arc(x, y, 1.9 * s, 0, Math.PI * 2); g.fill();
    // Rings on the sand: one spreading out as it is found, and a small one that marks it while it stays
    g.strokeStyle = rgba(1); g.lineWidth = 1;
    const ring = (rad, a) => {
      if (a <= 0.01) return;
      g.globalAlpha = a; g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const th = (Math.PI * 2 * i) / 40, rx = h.x + rad * Math.cos(th), rz = h.z + rad * Math.sin(th);
        const [sx, sy] = screen(rx, rz, ground(rx, rz));
        i ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
      }
      g.stroke();
    };
    if (age < 2.8) { const e = age / 2.8; ring(0.05 + 0.45 * (1 - (1 - e) ** 3), life * 0.55 * (1 - e) ** 1.5); }
    ring(0.085, life * 0.38);
  }
  function stillTime() {                                   // reduced motion: the line just past a find, mid-floor
    for (let k = 0; k < 60; k++) for (const h of findsOf(k)) if (h.sx > W * clear * 0.5 && h.sx < W * clear * 0.9) return h.at + 1;
    return SCAN * 0.45;
  }

  /* Run */
  let raf = 0, t0 = performance.now();
  function build() {
    readColours();
    layout();
    if (W < 40 || H < 40) return;
    drawRipples();
    light.width = lines.width; light.height = lines.height;
    litA.width = litB.width = lines.width; litA.height = litB.height = lines.height;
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
