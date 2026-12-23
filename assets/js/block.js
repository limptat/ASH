/* ──────────────────────────────────────────────────────────────────────────
   ASH — the picture in the hero: one block of ground, in the look of the four login pages

   A block cut out of the coast. Each depth is drawn the way its product's login page draws it:
     the land      ARAH       its login city, turned back from the flat drawing into a 3D model and kept calm: the river, the
                              main roads, the bridge, the stadium and the larger buildings. A few cars, and one route.
     the water     AIROV      its bathymetry contours on the sea, one sonar contact at a time, and an ROV on its line
     the seabed    SeabedAI   its sand ripples in deep blue, glinting in the light, lifting over what lies below
     the ground    SGR        its relief lines on the cut face; a light runs along one and stops, and its dot blinks
   The water is cut back at the front, so the seabed lies open.
   In dark mode every colour is the one of the login page in dark mode: ARAH, AIROV, SAND1-3 and ROCK in the shaders (HEAD).

   It is modelled and drawn here with WebGL 2: no image, no 3D file, no library. The city and the contours are the
   drawings of the login pages, in block-data.js (made by build/block-data.py; load it before this file).

   The four links (.block-mark in index.html) are the products' symbols, each to its product's page. Each stands on its
   own depth. Pointing anywhere on a depth brings it forward, lets the others step back and shows its name; a click
   opens its page.
   VIEW is the view it loads with. Drag the block to turn and tilt it: when you let go, it turns back to VIEW. It stops
   before its left and back sides, which are not modelled. The compass (.compass) turns with it.

   Where it is drawn, by the width of the window:
     1024px and up   .block-stage, right of the words. It reaches below the hero, so the block stands over its bottom edge
     below 1024px    .block-shot, under the words, over the edge in the same way
   Without WebGL 2 the still picture (assets/img/block-home.webp, block-home-dark.webp) shows instead. With reduced motion nothing moves.

   Order of the file: 1 the ground, 2 the login drawings, 3 meshes, 4 shaders, 5 the view, 6 what moves, 7 the loop.

   Angular mapping
     <app-ground-block> in <app-hero>, with the four links as its content.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const stage = document.querySelector('.block-stage'), shot = document.querySelector('.block-shot'), marksBox = document.querySelector('.block-marks'), tools = document.querySelector('.block-tools'), compass = document.querySelector('.compass');
  const plan = window.ASH?.blockData;
  if (!stage || !shot || !marksBox || !plan) return;
  const root = document.documentElement, hero = stage.closest('.hero'), lead = hero.querySelector('.hero-lead');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 64rem)');

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return;                                   // the picture in the page stays
  const anis = gl.getExtension('EXT_texture_filter_anisotropic');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const bell = (v, w) => Math.exp(-((v / w) ** 2));
  const inOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
  function rng(seed) {
    return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rnd = rng(2041);                             // the same block on every visit

  /* ── 1 The ground ─────────────────────────────────────────────────────────
     World units: x from the land (left) out to sea, z towards the viewer, y up; the sea is at y = 0.
     One unit is 1000 units of ARAH's map. CUT is where the water ends, at the front. */
  const X = 1.675, Z = 1.05, FLOOR = -1.12, CUT = 0.1, LAND_X = 0.225;
  const toWorld = ([mx, mz]) => [mx / 1000 - 0.975, 1.05 - (mz - 600) / 1000];
  const PERM = new Uint8Array(512), VAL = new Float32Array(256);
  for (let i = 0; i < 256; i++) { PERM[i] = i; VAL[i] = rnd(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [PERM[i], PERM[j]] = [PERM[j], PERM[i]]; }
  for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, a = xi & 255, b = yi & 255;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const p = VAL[PERM[PERM[a] + b]], q = VAL[PERM[PERM[a + 1] + b]], r = VAL[PERM[PERM[a] + b + 1]], s = VAL[PERM[PERM[a + 1] + b + 1]];
    return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
  }
  const fbm = (x, y) => 0.56 * noise(x, y) + 0.29 * noise(x * 2.1 + 5.3, y * 2.1 - 1.7) + 0.15 * noise(x * 4.4 - 2.9, y * 4.4 + 8.1);

  // The shoreline: out where the river meets the sea, in towards the viewer
  const coast = (z) => -0.03 + 0.05 * bell(z + 0.28, 0.3) - 0.17 * smooth(0.15, 1.05, z) + 0.07 * smooth(-0.6, -1.05, z) + 0.05 * (noise(z * 3.1 + 7, 4.4) - 0.5);
  function height(x, z) {
    const d = x - coast(z);                          // how far out from the shore
    const peak = (px, pz, w, l) => Math.exp(-(((x - px) / w) ** 2) - ((z - pz) / l) ** 2);
    const hills = z > 0 ? 0 : 0.42 * peak(-1.4, -0.84, 0.27, 0.27) + 0.25 * peak(-0.98, -0.99, 0.24, 0.2) + 0.13 * peak(-0.58, -1.02, 0.2, 0.16);
    let y = 0.036 * smooth(0, -0.09, d) + hills * (0.64 + 0.36 * noise(x * 4.2 + 11.4, z * 4.2 + 3.2) + 0.14 * noise(x * 8.8 + 29.2, z * 8.8 + 5));
    if (d > 0) y = -0.02 * smooth(0, 0.03, d) - 0.43 * smooth(-0.02, 0.62, d) - 0.1 * smooth(0.5, 1.5, d) + 0.11 * smooth(0.08, 0.5, d) * (fbm(x * 1.7 + 2, z * 1.7 + 6) - 0.5);
    return y;
  }

  /* ── 2 The login drawings ─────────────────────────────────────────────────
     ARAH's city is drawn in a tilt: s is the scale at depth z, 1 at the near edge (see scene-arah.js). Undoing the tilt
     gives the plan; the length of a wall on screen gives the height of its building. */
  const { Z0, YH, YN } = plan.proj;
  const flat = ([sx, sy], up = 0) => { const s = (sy - YH) / (YN - YH - up); return toWorld([(sx - 500) / s, Z0 / s - Z0]); };
  function parse(d) {                                // the drawing uses only M, L, H, their relative forms and Z
    const all = []; let cur = null, x = 0, y = 0;
    for (const [, c, args] of d.matchAll(/([MmLlHhZz])([^MmLlHhZz]*)/g)) {
      const n = (args.match(/-?\d*\.?\d+/g) || []).map(Number);
      if (c === 'M') { [x, y] = n; cur = [[x, y]]; all.push(cur); for (let i = 2; i < n.length; i += 2) cur.push([x = n[i], y = n[i + 1]]); }
      else if (c === 'l') for (let i = 0; i < n.length; i += 2) cur.push([x += n[i], y += n[i + 1]]);
      else if (c === 'L') for (let i = 0; i < n.length; i += 2) cur.push([x = n[i], y = n[i + 1]]);
      else if (c === 'h') cur.push([x += n[0], y]);
      else if (c === 'z' || c === 'Z') cur.closed = true;
    }
    return all;
  }
  const drawn = (cls) => parse(plan.city[cls] || '');
  const onLand = ([x, z], m = 0) => x > -X + m && z < Z - m && z > -Z + m && x < coast(z) - m;

  // Buildings: a roof outline and the wall that goes with it, in the same order
  const houses = [], ROOM = 0.043;                    // ROOM: the least space between two
  {
    const walls = drawn('wall');
    drawn('roof').forEach((roof, i) => {
      const wall = walls[i]; if (!wall) return;
      let up = 0;
      wall.forEach((p, k) => { const q = wall[(k + 1) % wall.length]; if (Math.abs(p[0] - q[0]) < 0.11) { const base = Math.max(p[1], q[1]); up = Math.max(up, (Math.abs(p[1] - q[1]) * (YN - YH)) / (base - YH)); } });
      if (!up) return;
      const pts = roof.map((p) => flat(p, up)).filter((p, k, a) => { const q = a[(k + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.0015; });
      if (pts.length < 3 || !pts.every((p) => onLand(p, 0.018))) return;
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length, g = height(cx, cz);
      if (g > 0.13) return;                          // the hills stay free
      const size = Math.abs(pts.reduce((s, p, k) => { const q = pts[(k + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
      houses.push({ pts, y: g, h: 0.006 + up * 0.0031, size });
    });
    // Only the larger ones, with room around each, so the town reads as a few calm blocks and not as a texture
    houses.sort((a, b) => b.size * (1 + b.h * 14) - a.size * (1 + a.h * 14));
    const kept = [], mid = (h) => [h.pts.reduce((s, p) => s + p[0], 0) / h.pts.length, h.pts.reduce((s, p) => s + p[1], 0) / h.pts.length];
    for (const h of houses) {
      const [cx, cz] = mid(h), r = Math.sqrt(h.size);
      if (kept.every((k) => Math.hypot(k.cx - cx, k.cz - cz) > (k.r + r) * 0.5 + ROOM)) kept.push({ ...h, cx, cz, r });
    }
    kept.length = Math.round(kept.length * 0.82);                            // and without the very smallest
    houses.length = 0; houses.push(...kept);
  }

  const TEX = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), wide.matches ? 2048 : 1280);
  const texture = (source, unit, { format = gl.RGBA, inner = gl.RGBA8, wrap = gl.CLAMP_TO_EDGE } = {}) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, format, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, wrap);
    if (anis) gl.texParameterf(gl.TEXTURE_2D, anis.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  };
  const sheet = (w, h) => { const cv = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }), c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.lineJoin = c.lineCap = 'round'; return c; };

  // The street plan, painted from above. Red: lines; green: water; blue: the surface of a road
  {
    const w = LAND_X + X, k = TEX / w, c = sheet(TEX, 2 * Z * k), at = ([x, z]) => [(x + X) * k, (z + Z) * k], u = k / 1000;   // u: one map unit
    const trace = (subs) => { c.beginPath(); for (const s of subs) { s.forEach((p, i) => (i ? c.lineTo(...at(flat(p))) : c.moveTo(...at(flat(p))))); if (s.closed) c.closePath(); } };
    const fill = (cls, col) => { trace(drawn(cls)); c.fillStyle = col; c.fill(); };
    const line = (cls, width, a) => { trace(drawn(cls)); c.lineWidth = width * u; c.strokeStyle = `rgba(255,0,0,${a})`; c.stroke(); };
    fill('park', '#280000');
    trace(drawn('road')); c.fillStyle = '#00f'; c.fill(); c.lineWidth = 3 * u; c.strokeStyle = 'rgb(130,0,255)'; c.stroke();
    fill('river', '#0f0'); fill('pond', '#0f0');
    { // the river runs on into the sea
      const r = drawn('river')[0].map((p) => flat(p)), xe = Math.max(...r.map((p) => p[0])), end = r.filter((p) => p[0] > xe - 0.06).map((p) => p[1]), a = Math.min(...end), b = Math.max(...end);
      const [x0, y0] = at([xe - 0.05, a - 0.012]), [x1, y1] = at([LAND_X, b]); c.fillStyle = '#0f0'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    c.globalCompositeOperation = 'lighter';
    line('bank', 3, 0.55);
    texture(c.canvas, 0);
    // Where buildings stand, much smaller, so it reads as the soft shade between them
    const n = 176, s = sheet(n, (2 * Z * n) / w), q = n / w; s.fillStyle = '#f00';
    for (const { pts, h } of houses) { s.globalAlpha = clamp(0.35 + h * 9); s.beginPath(); pts.forEach(([x, z], i) => (i ? s.lineTo((x + X) * q, (z + Z) * q) : s.moveTo((x + X) * q, (z + Z) * q))); s.closePath(); s.fill(); }
    texture(s.canvas, 1);
  }
  // AIROV's contours, laid on the sea. Red: the fine ones; green: every fifth
  const SEA_W = X - LAND_X + 0.55, SEA_D = Z + CUT;
  {
    const c = sheet(TEX, (TEX * SEA_D) / SEA_W), k = TEX / 880; c.globalCompositeOperation = 'lighter';
    c.setTransform(k, 0, 0, k, -8 * k, -130 * k);
    for (const [part, col, w] of [['minor', '#f00', 1.8], ['major', '#0f0', 2.3]]) for (const d of plan.sonar[part]) { c.strokeStyle = col; c.lineWidth = w; c.stroke(new Path2D(d)); }
    texture(c.canvas, 2);
  }
  // SeabedAI's light from the surface: a web of bright cell edges that repeats (see scene-seabedai.js)
  {
    const N = 256, r = rng(311), cells = [], web = new Uint8Array(N * N);
    for (let i = 0; i < 18; i++) { const x = r() * N, y = r() * N; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) cells.push(x + ox, y + oy); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let f1 = 1e9, f2 = 1e9;
      for (let i = 0; i < cells.length; i += 2) { const dx = x - cells[i], dy = y - cells[i + 1], dd = dx * dx + dy * dy; if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd; }
      web[y * N + x] = Math.round(255 * (0.1 + 0.9 * Math.exp(-(Math.sqrt(f2) - Math.sqrt(f1)) / 6)));
    }
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, web); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /* ── 3 Meshes ─────────────────────────────────────────────────────────── */
  const NX = 320, NZ = 200;
  const ground = new Float32Array((NX + 1) * (NZ + 1) * 6), gi = new Uint32Array(NX * NZ * 6);
  {
    let o = 0;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = -X + (2 * X * i) / NX, z = -Z + (2 * Z * j) / NZ, e = 0.006;
      const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      ground.set([x, height(x, z), z, nx / l, (2 * e) / l, nz / l], o); o += 6;
    }
    o = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; gi.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
  }
  // The two cut sides you see, front and right, and the two of the water. x, z, height of the ground there, 1 = top, side (0 front, 1 right)
  const wall = (from, to, side, n) => {
    const v = [];
    for (let i = 0; i < n; i++) {
      const p = [i / n, (i + 1) / n].map((t) => { const x = lerp(from[0], to[0], t), z = lerp(from[1], to[1], t); return [x, z, height(x, z)]; });
      for (const [k, top] of [[0, 1], [0, 0], [1, 1], [1, 1], [0, 0], [1, 0]]) v.push(...p[k], top, side);
    }
    return v;
  };
  const sides = [...wall([-X, Z], [X, Z], 0, NX), ...wall([X, Z], [X, -Z], 1, NZ)];
  const glass = [...wall([-0.3, CUT], [X, CUT], 0, 240), ...wall([X, CUT], [X, -Z], 1, 120)];

  /* Solid things. A vertex: position, normal, colour, kind (0 plain, 1 a building, 2 a tree), edges, and the height it grows from.
     Edges: 0 on an edge that gets a line, 1 across from it.
     A plain thing with a kind between 0 and 0.5 is drawn at night in ARAH's line colour, like on its login page: twice the kind is the strength of the line. */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const C = { white: rgb('#FFFFFF'), hull: rgb('#E4ECF4'), sea: rgb('#026BE3'), sign: rgb('#00338F'), cyan: rgb('#00CCFF'), steel: rgb('#B9C8D8'), dark: rgb('#1B3146'), amber: rgb('#FFB81C'), way: [1, 1, 0.5] };   // way: a raised road, white by day; its blue only tells the shader what it is
  const solid = () => {
    const v = [];
    const tri = (a, b, c, col, kind = 0, base = 0, e = [1, 1, 1]) => {       // e: which sides (bc, ca, ab) get a line
      const u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
      [a, b, c].forEach((p, i) => v.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col, kind, ...[0, 1, 2].map((k) => (e[k] ? +(k === i) : 1)), base));
    };
    const quad = (a, b, c, d, col, kind, base) => { tri(a, b, c, col, kind, base, [1, 0, 1]); tri(a, c, d, col, kind, base, [1, 1, 0]); };
    const top = (pts, y, col, kind, base) => {                               // a flat roof of any outline, cut into triangles ear by ear
      const id = pts.map((_, i) => i), n = pts.length, cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const side = (i, j) => (j - i + n) % n === 1 || (i - j + n) % n === 1;
      let guard = 400;
      while (id.length > 2 && guard--) {
        let cut = false;
        for (let k = 0; k < id.length; k++) {
          const ia = id[(k + id.length - 1) % id.length], ib = id[k], ic = id[(k + 1) % id.length], a = pts[ia], b = pts[ib], c = pts[ic];
          if (id.length > 3 && (cross(a, b, c) > 0 || id.some((q) => q !== ia && q !== ib && q !== ic && cross(a, b, pts[q]) <= 0 && cross(b, c, pts[q]) <= 0 && cross(c, a, pts[q]) <= 0))) continue;
          tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], col, kind, base, [side(ib, ic), side(ic, ia), side(ia, ib)]);
          id.splice(k, 1); cut = true; break;
        }
        if (!cut) break;
      }
    };
    const area = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const prism = (pts, y0, y1, col, kind = 0, lid = col, foot = pts) => {
      if (area(pts) > 0) { pts = [...pts].reverse(); foot = [...foot].reverse(); }            // anticlockwise seen from above
      for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length, p = pts[i], q = pts[j], bp = foot[i], bq = foot[j]; quad([bp[0], y0, bp[1]], [bq[0], y0, bq[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], col, kind, y0); }
      top(pts, y1, lid, kind, y0);
    };
    const box = (x, y, z, w, h, d, col, kind, lid) => prism([[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]], y, y + h, col, kind, lid);
    const tube = (pts, r, col, n = 6, kind = 0, base = 0) => {
      let prev = null;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.map((q, k) => q - a[k]), l = Math.hypot(...d) || 1, t = d.map((q) => q / l);
        const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const sl = Math.hypot(...s); s = s.map((q) => q / sl);
        const c = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
        const ring = Array.from({ length: n }, (_, k) => { const g = (k / n) * Math.PI * 2; return p.map((q, m) => q + r * (Math.cos(g) * s[m] + Math.sin(g) * c[m])); });
        if (prev) for (let k = 0; k < n; k++) { const m = (k + 1) % n; tri(prev[k], prev[m], ring[m], col, kind, base, [0, 0, 0]); tri(prev[k], ring[m], ring[k], col, kind, base, [0, 0, 0]); }
        prev = ring;
      });
    };
    return { v, tri, quad, prism, box, tube };
  };
  const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  /* The town */
  const town = solid();
  for (const { pts, y, h } of houses) town.prism(pts, y - 0.004, y + h, C.white, 1);
  for (const [i, [p]] of [...drawn('tree'), ...drawn('tree-far')].entries()) {
    if (i % 9) continue;                             // one tree in nine
    const [x, z] = flat(p); if (!onLand([x, z], 0.02)) continue;
    const g = height(x, z), r = 0.0072, h = 0.017 + rnd() * 0.007; if (g > 0.4) continue;
    for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, b = ((k + 1) / 9) * 6.283; town.tri([x + r * Math.cos(b), g, z + r * Math.sin(b)], [x + r * Math.cos(a), g, z + r * Math.sin(a)], [x, g + h, z], C.white, 2, g, [0, 0, 0]); }
  }
  for (const [cls, y, t] of [['deck', 0.043, 0.008], ['express', 0.052, 0.008]]) for (const s of drawn(cls)) {
    const pts = s.map((p) => flat(p)).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.002; });
    const inside = pts.filter((p) => p[0] < coast(p[1]) + 0.02 && p[0] > -X && p[1] < Z - 0.001 && p[1] > -Z);
    if (inside.length > 3) town.prism(inside, y - t, y, C.way, 1);
  }
  { // the cable-stayed bridge: two pairs of pylons and their cables, from the drawing
    const lift = 1.9;
    const mast = drawn('pylon').map(([a, b]) => { const base = a[1] > b[1] ? a : b, tip = a[1] > b[1] ? b : a, s = (base[1] - YH) / (YN - YH), [x, z] = flat(base); return { x, z, sx: tip[0], h: 0.05 + ((base[1] - tip[1]) / s) * 0.001 * lift }; });
    mast.forEach((m) => town.tube([[m.x, 0.02, m.z], [m.x, m.h, m.z]], 0.0052, C.sea, 6, 0.375));
    for (const [a, b] of drawn('cable')) { const m = mast.reduce((p, q) => (Math.abs(q.sx - a[0]) < Math.abs(p.sx - a[0]) ? q : p)), [x, z] = flat(b); if (onLand([x, z])) town.tube([[m.x, m.h - 0.006, m.z], [x, 0.053, z]], 0.0009, C.steel, 3, 0.16); }
  }
  { // the stadium
    const [x, z] = toWorld([500, 1146]), g = height(x, z), ring = (r, y) => line(40, (t) => [x + r * Math.cos(t * 6.2832), g + y, z + r * 0.84 * Math.sin(t * 6.2832)]);
    const R = [[0.07, 0], [0.074, 0.03], [0.068, 0.034], [0.056, 0.03], [0.038, 0.006], [0, 0.005]].map(([r, y]) => ring(r, y));
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < 40; i++) { const [a, b] = [R[k], R[k + 1]]; town.tri(a[i + 1], a[i], b[i], k === 4 ? C.cyan : C.white, 1, g, [0, 0, k < 4]); town.tri(a[i + 1], b[i], b[i + 1], k === 4 ? C.cyan : C.white, 1, g, [0, 0, 0]); }
  }
  // The quay north of the river mouth, with its gantry cranes
  const QUAY = -0.66;
  {
    const x = coast(QUAY) - 0.012;
    town.box(x + 0.03, -0.05, QUAY, 0.1, 0.084, 0.34, C.hull, 0.03, C.white);
    for (let i = 0; i < 18; i++) town.box(x - 0.005 + (i % 2) * 0.016, 0.034, QUAY - 0.14 + Math.floor(i / 2) * 0.034, 0.012, 0.009 + 0.009 * Math.floor(rnd() * 2.6), 0.028, i % 5 === 1 ? C.sea : i % 5 === 3 ? C.sign : C.steel, 0.08);
    for (const dz of [-0.1, 0.01, 0.12]) {
      const z = QUAY + dz, a = x + 0.045, b = x + 0.074, t = 0.0022;
      for (const s of [-0.014, 0.014]) for (const q of [a, b]) town.tube([[q, 0.03, z + s], [q, 0.105, z + s]], t, C.sea, 4, 0.21);
      town.tube([[a - 0.03, 0.1, z], [b + 0.085, 0.1, z]], t * 1.5, C.sea, 4, 0.21); town.tube([[b, 0.13, z], [b + 0.075, 0.102, z]], t * 0.7, C.sea, 3, 0.21); town.tube([[b, 0.13, z], [a - 0.02, 0.102, z]], t * 0.7, C.sea, 3, 0.21); town.tube([[b, 0.1, z], [b, 0.13, z]], t, C.sea, 4, 0.21);
    }
  }

  /* Offshore: the platform on its legs */
  const sea = solid(), PLAT = [1.32, -0.62];
  {
    const [px, pz] = PLAT, legs = [[-1, 1], [1, 1], [1, -1], [-1, -1]], deck = 0.09;
    const leg = ([i, j], y) => { const k = lerp(0.05, 0.088, clamp((deck - y) / 0.75)); return [px + i * k, y, pz + j * k]; };
    legs.forEach((l) => { const [x, , z] = leg(l, -0.5); sea.tube([leg(l, height(x, z) - 0.02), leg(l, deck)], 0.0062, C.hull); });
    const levels = [-0.5, -0.34, -0.19, -0.05, 0.055];
    levels.forEach((y, n) => legs.forEach((l, i) => {
      const m = legs[(i + 1) % 4]; sea.tube([leg(l, y), leg(m, y)], 0.0032, C.hull, 4);
      if (n) sea.tube([leg((n + i) % 2 ? l : m, levels[n - 1]), leg((n + i) % 2 ? m : l, y)], 0.0032, C.hull, 4);
    }));
    sea.box(px, deck, pz, 0.16, 0.014, 0.16, C.steel, 0, C.white); sea.box(px, deck + 0.03, pz, 0.15, 0.01, 0.15, C.steel, 0, C.white);
    sea.box(px - 0.02, deck + 0.014, pz, 0.09, 0.018, 0.12, C.sea, 0, C.white); sea.box(px - 0.035, deck + 0.04, pz + 0.02, 0.06, 0.036, 0.09, C.white, 0, C.white); sea.box(px - 0.035, deck + 0.076, pz + 0.03, 0.05, 0.02, 0.05, C.sea, 0, C.white);
    const dx = px + 0.035, dz = pz - 0.02, d0 = deck + 0.04;                 // the derrick
    for (const [i, j] of legs) sea.tube([[dx + i * 0.022, d0, dz + j * 0.022], [dx + i * 0.005, d0 + 0.15, dz + j * 0.005]], 0.0026, C.sea, 4);
    for (const t of [0.25, 0.5, 0.75]) legs.forEach(([i, j], k) => { const [m, n] = legs[(k + 1) % 4], r = lerp(0.022, 0.005, t), r0 = lerp(0.022, 0.005, t - 0.25); sea.tube([[dx + i * r, d0 + 0.15 * t, dz + j * r], [dx + m * r, d0 + 0.15 * t, dz + n * r]], 0.0014, C.sea, 3); sea.tube([[dx + i * r0, d0 + 0.15 * (t - 0.25), dz + j * r0], [dx + m * r, d0 + 0.15 * t, dz + n * r]], 0.0014, C.sea, 3); });
    sea.prism(line(11, (t) => [px + 0.11 + 0.036 * Math.cos(t * 5.76), pz + 0.06 + 0.036 * Math.sin(t * 5.76)]), deck + 0.05, deck + 0.055, C.steel, 0, C.sea);   // the helideck
    sea.tube([[px + 0.07, deck + 0.02, pz + 0.05], [px + 0.1, deck + 0.05, pz + 0.06]], 0.0028, C.steel, 4);
    sea.tube([[px - 0.07, deck + 0.03, pz - 0.05], [px - 0.07, deck + 0.075, pz - 0.05], [px - 0.17, deck + 0.13, pz - 0.03]], 0.003, C.amber, 4);
  }

  /* Ships, each around its own origin so it can move; the survey ship carries the ROV */
  const hullOf = (k, n = 1) => [[-0.15, 0.034], [0.08, 0.036], [0.13, 0.023], [0.172, 0], [0.13, -0.023], [0.08, -0.036], [-0.15, -0.034]].map(([x, z]) => [x * k, z * k * n]);
  const ship = solid(), SHIP = { x: 0.58, z: -0.26, turn: 0.3 };
  {
    const hull = hullOf(1.12);
    ship.prism(hull, -0.024, 0.03, C.sea, 0, C.steel, hull.map(([x, z]) => [x * 0.93, z * 0.7]));
    ship.prism(hull.map(([x, z]) => [x, z]), 0.03, 0.036, C.white, 0, C.hull);
    ship.box(0.06, 0.036, 0, 0.1, 0.034, 0.062, C.white); ship.box(0.066, 0.07, 0, 0.064, 0.022, 0.066, C.white, 0, C.hull); ship.box(0.099, 0.076, 0, 0.003, 0.01, 0.06, C.dark);
    ship.tube([[0.055, 0.09, 0], [0.055, 0.15, 0]], 0.0024, C.steel, 5); ship.box(0.055, 0.13, 0, 0.004, 0.004, 0.034, C.white);
    ship.box(0, 0.036, 0, 0.022, 0.05, 0.02, C.sea, 0, C.dark); ship.box(-0.075, 0.036, 0.008, 0.045, 0.018, 0.03, C.amber);
    for (const z of [-0.028, 0.028]) ship.tube([[-0.145, 0.034, z], [-0.182, 0.09, z]], 0.003, C.amber, 5);
    ship.tube([[-0.182, 0.09, -0.028], [-0.182, 0.09, 0.028]], 0.003, C.amber, 5);
  }
  const cargo = solid();                                                     // a container ship
  {
    const hull = hullOf(1.3, 0.95); cargo.prism(hull, -0.02, 0.03, C.sign, 0, C.steel, hull.map(([x, z]) => [x * 0.95, z * 0.75]));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) cargo.box(-0.1 + i * 0.038, 0.03, -0.026 + j * 0.026, 0.034, 0.012 + 0.011 * Math.floor(rnd() * 2.2), 0.023, [C.white, C.hull, C.steel, C.white, C.sea][Math.floor(rnd() * 5)]);
    cargo.box(-0.165, 0.03, 0, 0.026, 0.066, 0.07, C.white); cargo.box(-0.158, 0.096, 0, 0.018, 0.008, 0.088, C.white);
  }
  const rov = solid(), ROV = [0.42, -0.2, 0.0];
  {
    rov.box(0, 0.012, 0, 0.1, 0.03, 0.062, C.amber, 0, rgb('#FFD267'));
    for (const z of [-0.026, 0.026]) { for (const x of [-0.042, 0.042]) rov.tube([[x, 0.014, z], [x, -0.036, z]], 0.0034, C.white, 5); rov.tube([[-0.052, -0.036, z], [0.052, -0.036, z]], 0.004, C.white, 5); }
    rov.box(-0.005, -0.03, 0, 0.062, 0.04, 0.038, C.steel); rov.box(0.038, -0.018, 0, 0.02, 0.02, 0.026, C.dark);
    for (const z of [-0.018, 0.018]) rov.box(0.052, 0.004, z, 0.008, 0.01, 0.01, C.white);
    rov.tube([[0.045, -0.03, 0.02], [0.072, -0.04, 0.026], [0.086, -0.026, 0.024]], 0.003, C.steel, 5);
  }
  const tether = solid();
  {
    const c = Math.cos(SHIP.turn), s = Math.sin(SHIP.turn), from = [SHIP.x - 0.2 * c, 0.084, SHIP.z + 0.2 * s];
    tether.tube(line(30, (t) => [lerp(from[0], ROV[0], t) - 0.05 * Math.sin(t * Math.PI), lerp(from[1], ROV[1] + 0.04, t), lerp(from[2], ROV[2], t)]), 0.0022, C.amber, 5);
  }

  /* ARAH's route, across the river and into town (ROUTE in build/block-data.py). Its end is where ARAH's symbol stands. */
  const chaikin = (p) => [p[0], ...p.slice(0, -1).flatMap((a, i) => { const b = p[i + 1]; return [[lerp(a[0], b[0], 0.2), lerp(a[1], b[1], 0.2)], [lerp(a[0], b[0], 0.8), lerp(a[1], b[1], 0.8)]]; }), p[p.length - 1]];
  const measure = (pts) => { const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, len, total: len[len.length - 1] }; };
  const along = ({ pts, len, total }, d) => { d = clamp(d, 0, total); let i = 1; while (i < len.length - 1 && len[i] < d) i++; const f = (d - len[i - 1]) / (len[i] - len[i - 1] || 1), a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: lerp(a[0], b[0], f), z: lerp(a[1], b[1], f), ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }; };
  const ROUTE = measure(chaikin(chaikin(plan.route.map(toWorld)))), UP = 0.012;
  const route = [];                                  // position, and how far along (0..1)
  {
    const { pts, len, total } = ROUTE, w = 0.0085;
    const edge = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [1, -1].map((s) => [p[0] - (s * w * dz) / l, height(...p) + UP, p[1] + (s * w * dx) / l]); });
    for (let i = 0; i < pts.length - 1; i++) for (const [k, e] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) route.push(...edge[i + k][e], len[i + k] / total);
  }
  const arrow = solid();                             // the navigation arrow of the login page, lying on the road
  { const k = 0.05, p = (f, r, y) => [f * k, y, r * k]; for (const [g, y, c] of [[1.32, 0.004, C.white], [1, 0.006, C.sea]]) { arrow.tri(p(1.25 * g, 0, y), p(-0.9 * g, -0.92 * g, y), p(-0.38 * g, 0, y), c, 3, 0, [0, 0, 0]); arrow.tri(p(1.25 * g, 0, y), p(-0.38 * g, 0, y), p(-0.9 * g, 0.92 * g, y), c, 3, 0, [0, 0, 0]); } }

  const cone = [];                                   // the ROV's lamp
  { const n = 24, L = 0.42; for (let i = 0; i < n; i++) { const p = [i, i + 1].map((k) => { const g = (k / n) * 6.2832; return [L, -0.13 + Math.sin(g) * 0.085, 0.02 + Math.cos(g) * 0.085]; }); cone.push(0.05, 0.004, 0, 1, ...p[0], 0, ...p[1], 0); } }

  /* ── 4 Shaders ────────────────────────────────────────────────────────── */
  const HEAD = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2DShadow;
  uniform mat4 uM, uS; uniform float uNight, uTime, uIn; uniform vec3 uPage, uEye; uniform vec4 uDim;
  uniform vec4 uForm[2]; uniform vec4 uKind;                                                  // SeabedAI's shapes: x, z, radius, height; their kinds
  const vec3 L = vec3(-.60,.72,.35);
  // The night: the colours of the four login pages in dark mode, exactly. Change one there, change it here
  const vec3 SEA = vec3(.008,.420,.890), CYAN = vec3(0.,.8,1.), SIGN = vec3(0.,.2,.561);                                       // #026BE3, #00CCFF, #00338F, shared by the four
  const vec3 ARAH = vec3(.016,.047,.090), ICE = vec3(.929,.953,.973);                                                          // #040C17 the ground, #EDF3F8 every line on it
  const vec3 AIROV = vec3(.008,.039,.110);                                                                                     // #020A1C the sea
  const vec3 SAND1 = vec3(.043,.310,.475), SAND2 = vec3(.027,.231,.376), SAND3 = vec3(.012,.145,.247), CREST = vec3(.910,.949,.965);   // #0B4F79, #073B60, #03253F from shallow to deep, #E8F2F6 the ripples
  const vec3 ROCK = vec3(.063,.039,.027), RELIEF = vec3(.933,.949,.965);                                                       // #100A07 the ground, #EEF2F6 the relief lines
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float bell(float v, float w){ v /= w; return exp(-v*v); }
  float shape(vec2 q, float k){                                                               // a knoll, a buried pipeline, two mounds, a hull, a pockmark
    float r = length(q); if (r >= 1.) return 0.; float h;
    if (k < .5) h = .9*bell(length(q+vec2(.08,0.)),.5) + .22*bell(length(q-vec2(.45,-.15)),.3);
    else if (k < 1.5) { vec2 a = vec2(q.x*.85+q.y*.52, q.y*.85-q.x*.52); h = .62*bell(a.y,.17)*(1.-smoothstep(.5,.95,abs(a.x))); }
    else if (k < 2.5) h = .95*bell(length(q+vec2(.36,-.12)),.36) + .66*bell(length(q-vec2(.36,-.14)),.32);
    else if (k < 3.5) { vec2 a = vec2(q.x*.94-q.y*.34, q.y*.94+q.x*.34); float e = a.x/.66; h = .8*exp(-e*e*e*e)*bell(a.y,.25) + .34*bell(a.x-.22,.18)*bell(a.y,.18); }
    else h = .8*bell(r-.54,.2) - .55*bell(r,.34);
    return h*smoothstep(1.,.72,r); }
  float lift(vec2 p){ return uForm[0].w*shape((p-uForm[0].xy)/uForm[0].z, uKind.x) + uForm[1].w*shape((p-uForm[1].xy)/uForm[1].z, uKind.y); }
  `;
  const SHADE = Math.min(wide.matches ? 4096 : 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)), SOFT = SHADE > 2048 ? '.00042' : '.00062';   // the size of the picture the shade is read from, and how soft its edge is
  const BLUR = '1.7';                                // how soft SeabedAI's light is: 0 draws short sharp glints, 1.7 long soft ones
  const FRAG = `uniform sampler2DShadow uShadow;
  float lit(vec3 p){                                                                          // 0 in the shade, 1 in the light
    vec3 s = (uS*vec4(p,1.)).xyz*.5+.5; if (s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.; float a = 0.;
    for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++) a += texture(uShadow, vec3(s.xy+vec2(i,j)*${SOFT}, s.z-.0011)); return mix(1., a/9., smoothstep(1.1,2.2,uIn)); }
  float lin(float v, float w){ float f = max(fwidth(v),1e-5); return (1.-smoothstep(w*.5,w*.5+1.,abs(fract(v-.5)-.5)/f))*smoothstep(1.1,.35,f); }   // a hairline at every whole number of v
  float grain(){ return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; }        // a touch of noise, less than one step of colour: without it the soft gradients show rings
  float fade(float d){ return min(d/.7,1.)*mix(.20,.40,uNight); }                              // how much further what is not picked goes into the page: 20% by day, 40% at night
  vec3 step_(vec3 c, float d){ return mix(mix(c, mix(dot(c,vec3(.3,.59,.11))*vec3(.80,.98,1.16), uPage, .72), d*.82), uPage, fade(d)); }                                             // step back
  vec3 stepSea(vec3 c, float d){ return mix(mix(c, mix(vec3(.66,.82,.91), vec3(.016,.066,.150), uNight), d*.78), uPage, fade(d)); }                                          // the seabed steps back into pale water, not into grey
  `;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, HEAD + vs], [gl.FRAGMENT_SHADER, HEAD + FRAG + fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i), k = u.name.replace('[0]', ''); at[k] = gl.getUniformLocation(p, k); }
    gl.useProgram(p);
    for (const [k, v] of [['uMap', 0], ['uCrowd', 1], ['uSonar', 2], ['uWeb', 3], ['uShadow', 4], ['uShade', 5]]) if (at[k]) gl.uniform1i(at[k], v);
    return { p, at };
  };

  const pGround = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 vP, vN; out float vB, vH;
  void main(){
    vec3 q = p; vN = n; vB = 0.; vH = p.y;
    if (p.y < -.1) { float e = .008, h = lift(p.xz); q.y += h; vB = h; vN = normalize(n + vec3(lift(p.xz-vec2(e,0.))-lift(p.xz+vec2(e,0.)), 0., lift(p.xz-vec2(0.,e))-lift(p.xz+vec2(0.,e)))/(2.*e)); }
    vP = q; gl_Position = uM*vec4(q,1.); }`, `
  in vec3 vP, vN; in float vB, vH; out vec4 o; uniform sampler2D uMap, uCrowd, uWeb, uShade;
  void main(){
    vec3 n = normalize(vN); float dif = max(dot(n,normalize(L)),0.), h = vH; vec3 col, onLand; float dim;
    float px = max(fwidth(h),1e-5), shore = clamp((h+.004)/px+.5,0.,1.);                         // 1 on the land, 0 on the seabed: they meet over one pixel, so both are worked out there and the edge is smooth
    if (h > -.004-2.*px) {                                                                            // ARAH: the land
      vec2 uv = vec2((vP.x+${X})/${(LAND_X + X).toFixed(3)}, (vP.z+${Z})/${(2 * Z).toFixed(2)}); vec3 t = texture(uMap, uv).rgb; float crowd = texture(uCrowd, uv).r;
      vec3 land = mix(vec3(.886,.921,.958), vec3(.030,.092,.212), uNight), road = mix(vec3(.985,.992,1.), vec3(.070,.172,.360), uNight), water = mix(vec3(.725,.868,.955), vec3(.008,.190,.470), uNight), ink = mix(vec3(0.,.2,.56), vec3(.80,.90,1.), uNight);
      float hill = smoothstep(.05,.16,h); land = mix(land, mix(vec3(.965,.98,.995), vec3(.048,.136,.300), uNight), hill);
      col = mix(land, road, t.b); col = mix(col, water, t.g*step(h,.06));
      col = mix(col, ink, t.r*mix(.16,.23,uNight)*(1.-hill*.55));
      col = mix(col, ink, max(lin(h*20.4,1.)*.085, lin(h*6.8,1.)*.17)*smoothstep(.055,.10,h));      // contours on the hills
      float shade = mix(1., texture(uShade, uv).r, smoothstep(1.1,2.2,uIn)), light = mix(.50, 1., smoothstep(.15,.86,dif))*mix(.60,1.,shade);
      col *= mix(mix(vec3(.625,.715,.862), vec3(.42,.49,.64), uNight), vec3(1.03), light);
      col *= 1. - crowd*mix(.17,.34,uNight)*(1.-t.g)*smoothstep(.4,1.6,uIn);
      col = mix(col, mix(vec3(1.), vec3(.170,.370,.660), uNight), 1.-smoothstep(-.002,.007,h));     // the beach
      if (uNight > .5) {                                                                         // at night: the login page's black ground, its lines in ice white and its water in Sea Blue
        float bank = smoothstep(.18,.50,t.r)*(1.-smoothstep(.2,.7,t.b)), kerb = smoothstep(.02,.24,t.r)*smoothstep(.05,.45,t.b), park = step(.02,t.r)*(1.-bank)*(1.-t.b);
        col = mix(ARAH, ICE, mix(.010+.018*park, .015+.075*smoothstep(.2,.9,dif), hill));
        col = mix(col, ARAH, t.b); col = mix(col, SEA, .19*t.g*step(h,.06));
        col = mix(col, ICE, .34*kerb*(1.-hill*.6)); col = mix(col, SEA, .5*bank*step(h,.06));
        col = mix(col, ICE, max(lin(h*20.4,1.)*.08, lin(h*6.8,1.)*.17)*smoothstep(.055,.10,h));
        col = mix(col, SEA, .10*smoothstep(-.35,-1.05,vP.z)); col = mix(col, SIGN, .12*smoothstep(1.5,.0,length(vP.xz-vec2(-1.7,1.1))));   // .roads-glow: a haze far off, blue rising from the street
        col *= mix(.80,1.,light)*(1.-crowd*.16*(1.-t.g)*smoothstep(.4,1.6,uIn));
        col = mix(col, mix(ARAH,SEA,.5), 1.-smoothstep(-.002,.006,h));
      }
      onLand = step_(col,uDim.x);
    }
    if (h < -.004+2.*px) {                                                                                 // SeabedAI: the seabed, always at night
      float d = -h, open = smoothstep(${(CUT - 0.02).toFixed(2)},${(CUT + 0.02).toFixed(2)},vP.z);
      vec3 shal = vec3(.32,.70,.88), mid = vec3(.035,.33,.51), deep = vec3(.012,.155,.265);
      col = d < .16 ? mix(shal, mid, smoothstep(.0,.16,d)) : mix(mid, deep, smoothstep(.16,.56,d));
      float up = clamp(vB*11.,0.,1.); dif = smoothstep(.35,1.05,dif);
      col *= mix(.62,1.28,dif); col += vec3(0.,.17,.24)*up*mix(.5,1.25,dif);
      vec2 p = vP.xz; float r = (p.y + .042*sin(p.x*3.1+p.y*2.3) + .026*sin(p.x*7.3-p.y*4.1+1.3) + .010*sin(p.x*17.+p.y*9.))/.038;
      float a = texture(uWeb, p/.62+vec2(.017,.011)*uTime, ${BLUR}).r, b = texture(uWeb, p/.55+vec2(.37,.21)+vec2(-.013,.015)*uTime, ${BLUR}).r, sun = a*b*4.6;
      float sun0 = sun, seen = smoothstep(.035,.12,d)*smoothstep(0.,.25,uIn*1.3-(p.x+.2)), fine = lin(r,.75), extra = lin(r*2.,.6)*up;
      col += vec3(.0,.16,.22)*sun*.22*seen;
      col = mix(col, vec3(.72,.90,.98), (fine*(.18+.18*up)+extra*.14)*seen);
      sun = smoothstep(.12,1.5,sun); col += vec3(.10,.54,.68)*(fine*(sun*.8+up*.36)+extra*(sun*.35+up*.12))*seen;
      col = mix(col, mix(vec3(.16,.48,.66), vec3(.02,.16,.27), smoothstep(0.,.5,d)), (1.-open)*.45);
      if (uNight > .5) {                                                                         // its login page: three blues, crests in ice white, glints in Electric Cyan
        float s0 = sun0, glint = smoothstep(.26,1.5,s0);
        col = d < .16 ? mix(mix(SAND1,CYAN,.06), SAND1, smoothstep(0.,.16,d)) : d < .34 ? mix(SAND1, SAND2, smoothstep(.16,.34,d)) : mix(SAND2, SAND3, smoothstep(.34,.60,d));
        col *= mix(.86,1.10,dif);
        col = mix(col, CYAN, (.08*min(s0,1.)+.13*up*mix(.4,1.,dif))*seen);
        col = mix(col, CREST, (fine*.18+extra*.09)*seen);
        col = mix(col, CYAN, clamp(fine*(glint*.9+up*.38)+extra*(glint*.3+up*.12),0.,1.)*seen);
        col = mix(col, mix(SAND1, SAND3, smoothstep(0.,.5,d)), (1.-open)*.45);
      }
      col *= 1.-.3*open*bell(vP.z-${CUT.toFixed(2)},.035);                                       // the foot of the water
      col = stepSea(col, uDim.z*open); dim = (1.-open)*uDim.y; col = step_(col,dim);
    }
    o = vec4(shore <= 0. ? col : shore >= 1. ? onLand : mix(col,onLand,shore), 1.); o.rgb += grain();
  }`);

  // Smart GeoRisk's relief lines on the cut face. level: how deep a line lies before the ground was folded and broken.
  // The same sum is in rock() below, for the lights and the links.
  const pSides = program(`
  layout(location=0) in vec4 q; layout(location=1) in float s; out vec3 vP; out float vH, vR;
  void main(){ vP = vec3(q.x, q.w > .5 ? q.z : ${FLOOR.toFixed(2)}, q.y); vH = q.z; vR = s; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in float vH, vR; out vec4 o; uniform vec4 uRun[3], uStop[3];
  float fold(float u){ return .15*bell(u+.92,.40) + .11*bell(u-1.02,.36) + .042*sin(u*2.3+.7) + .016*sin(u*5.9+1.9) + .008*sin(u*12.7); }
  float throwOf(float u, float y){ return (u > -.30+(y+.6)*.42 ? .062 : 0.) + (u > .56-(y+.6)*.34 ? -.05 : 0.) + (u > 2.35+(y+.6)*.3 ? .06 : 0.); }
  void main(){
    float right = vR, u = vR > .5 ? ${X}+(${Z}-vP.z) : vP.x, y = vP.y, below = vH-y;
    float f = fold(u), t = throwOf(u,y), l = y; for (int i=0;i<4;i++) l = y - f*(.45+.75*smoothstep(0.,-.75,l)) - t;
    float d = max(-l,0.), n = 27.*log(1.+2.1*d+.06), g = fract(n), k = floor(n);
    float slope = (fold(u+.03)-fold(u-.03))/.06;
    vec3 col = mix(vec3(.205,.128,.088), vec3(.075,.046,.032), smoothstep(.0,.85,d));             // chocolate, darker with depth
    col *= .95 + .10*hash(vec2(k,3.)); col *= mix(1.07,.92,g);                                     // each bed a little different, and lit from above
    col += vec3(.004,.075,.17)*(bell(u+.92,.62)*bell(y+.5,.42)*1.15 + bell(u-1.05,.5)*bell(y+.8,.3)*.7);   // the blue light behind the relief
    float in_ = smoothstep(0.,.5,uIn*1.7-(u+1.7)*.8), a = mix(.15,.40,smoothstep(.05,.95,d))*(.55+1.05*clamp(-slope*1.6+.35,0.,1.));
    float ln = lin(n,.8); col = mix(col, vec3(.95,.90,.85), ln*a*.58*in_*step(.03,below));
    float ff = 1e3; { float a1 = u+.30-(y+.6)*.42, a2 = u-.56+(y+.6)*.34, a3 = u-2.35-(y+.6)*.3; ff = min(min(abs(a1)/fwidth(a1),abs(a2)/fwidth(a2)),abs(a3)/fwidth(a3)); }
    for (int i=0;i<3;i++) {                                                                        // a light on its line: x = level, y = head, z = length, w = strength
      vec4 r = uRun[i]; if (r.w <= 0.) continue; float e = abs(n-r.x)/max(fwidth(n),1e-5), b = r.y-u;
      float tail = b < 0. ? 0. : pow(clamp(1.-b/max(r.z,.001),0.,1.),1.6), wake = b < 0. ? 0. : exp(-b*1.5)*.32;
      float w = (1.-right)*r.w*step(.03,below), halo = exp(-e*e*.012)*(b < 0. ? exp(-pow(b/max(fwidth(u),1e-5),2.)*.012) : tail);
      col += vec3(.10,.56,.70)*w*((1.-smoothstep(.4,1.9,e))*(tail+wake) + halo*.32);
      vec4 v = uStop[i]; if (v.w <= 0.) continue;                                                  // and the dot where it stops: x, y, size, strength
      float q = length(vP-vec3(v.x,v.y,vP.z))/max(length(fwidth(vP)),1e-5)*1.25;
      col += (1.-right)*v.w*(vec3(.34,.82,.94)*(1.-smoothstep(v.z*3.4,v.z*3.4+1.4,q)) + vec3(.10,.56,.70)*exp(-q*q*.0045/(v.z*v.z))*.7);
    }
    col = mix(col, vec3(.026,.015,.011), (1.-smoothstep(.5,2.1,ff))*.72);                          // the faults
    if (uNight > .5) {                                                                             // its login page: dark chocolate, hairlines in ice white, the lights in Electric Cyan with a Sea Blue glow
      col = mix(ROCK, SEA, .20*bell(u+.92,.62)*bell(y+.5,.42)+.10*bell(u-1.05,.5)*bell(y+.8,.3));
      col = mix(col, RELIEF, ln*mix(.09,.22,smoothstep(.05,.95,d))*(.55+.75*clamp(-slope*1.6+.35,0.,1.))*in_*step(.03,below));
      for (int i=0;i<3;i++) {
        vec4 r = uRun[i]; if (r.w <= 0.) continue; float e = abs(n-r.x)/max(fwidth(n),1e-5), b = r.y-u;
        float tail = b < 0. ? 0. : pow(clamp(1.-b/max(r.z,.001),0.,1.),1.6), wake = b < 0. ? 0. : exp(-b*1.5)*.32;
        float w = (1.-right)*r.w*step(.03,below), halo = exp(-e*e*.012)*(b < 0. ? exp(-pow(b/max(fwidth(u),1e-5),2.)*.012) : tail);
        col = mix(col, SEA, halo*.34*w); col = mix(col, CYAN, clamp((1.-smoothstep(.4,1.9,e))*(tail+wake),0.,1.)*w);
        vec4 v = uStop[i]; if (v.w <= 0.) continue;
        float q = length(vP-vec3(v.x,v.y,vP.z))/max(length(fwidth(vP)),1e-5)*1.25;
        col = mix(col, SEA, (1.-right)*v.w*exp(-q*q*.0045/(v.z*v.z))*.55); col = mix(col, CYAN, (1.-right)*v.w*(1.-smoothstep(v.z*3.4,v.z*3.4+1.4,q)));
      }
      col = mix(col, ROCK*.55, (1.-smoothstep(.5,2.1,ff))*.80);
    }
    float hot = clamp(min(min(uDim.x,uDim.y),uDim.z)*2.,0.,1.);                                    // 1 when it is pointed at: its lines and beds lighter, both sides alike
    col = col*(1.+mix(.30,.14,uNight)*hot) + vec3(.80,.90,1.)*ln*a*mix(.20,.05,uNight)*hot*in_*step(.03,below); col *= right > .5 ? mix(mix(.74,.84,uNight),1.,hot) : 1.;
    float corner = 1.-smoothstep(.3,1.7,(right > .5 ? u-${X} : ${X}-u)/max(fwidth(u),1e-5));                       // light caught on the corner, and less of it near the floor
    col *= mix(.80,1.,smoothstep(0.,.30,y+${(-FLOOR).toFixed(2)})); col = mix(col, vec3(.86,.90,.95), corner*mix(.17,.13,uNight));
    float dim = uDim.w, fy = fwidth(y), fb = max(fwidth(below),1e-5);                              // before the branch: inside it they are undefined where the land meets the seabed, and draw a dashed line there
    if (vH > -.004) {                                                                              // the edge of the land
      float cap = 1.-smoothstep(.030,.030+fy,below); vec3 c = mix(vec3(.80,.86,.92), mix(mix(ARAH,ICE,.055), mix(ARAH,ICE,.45), 1.-smoothstep(.5,1.7,below/fb)), uNight)*mix(1.,.9,smoothstep(0.,.03,below));
      col = mix(col, c, cap); dim = mix(dim, uDim.x, cap);
    } else {                                                                                       // the edge of the seabed
      float cap = 1.-smoothstep(.022,.022+fy,below), rim = (1.-smoothstep(.6,1.8,below/fb))*step(below,.03); vec3 c = mix(mix(vec3(.05,.42,.62),SAND1,uNight), mix(vec3(.02,.22,.36),SAND2,uNight), smoothstep(.05,.5,-vH));
      c *= right > .5 ? .8 : 1.; col = mix(col, c, cap); col = mix(col, mix(vec3(.35,.86,1.),CYAN,uNight), rim*mix(.45,.55,uNight)); bool wet = right > .5 && vP.z < ${CUT}; if (!wet) col = mix(col, stepSea(col,uDim.z), cap); dim = mix(dim, wet ? uDim.y : 0., cap);
    }
    o = vec4(step_(col,dim)+grain(),1.);
  }`);

  const pSea = program(`
  layout(location=0) in vec3 p; out vec3 vP; out float vD;
  void main(){ vD = -p.y; vP = vec3(p.x, 0., min(p.z,${CUT})); gl_Position = uM*vec4(vP,1.); }`, `                 // the mesh itself ends at CUT, so its front edge is smooth
  in vec3 vP; in float vD; out vec4 o; uniform sampler2D uSonar; uniform vec4 uPing, uHulls[3];
  void main(){
    float shore = clamp((vD-.004)/max(fwidth(vD),1e-5)+.5,0.,1.); if (shore <= 0.) discard;
    vec2 uv = vec2((vP.x-(${(X - SEA_W).toFixed(3)}))/${SEA_W.toFixed(3)}, (vP.z+${Z})/${SEA_D.toFixed(3)}); vec2 c = texture(uSonar, uv).rg;
    float t = uTime, off = smoothstep(.0,.5,vD);
    vec3 col = mix(mix(vec3(.80,.925,.972), vec3(.615,.832,.955), off), mix(vec3(.018,.165,.370), vec3(.010,.080,.205), off), uNight);
    float w = sin(vP.x*46.+t*.9+sin(vP.z*21.+t*.6)*2.2)*sin(vP.z*63.-t*.8+sin(vP.x*17.)*1.8);
    col += .010*(1.-uNight)*w;
    vec3 v = normalize(uEye-vP); col = mix(col, mix(vec3(.93,.98,1.), vec3(.045,.220,.480), uNight), .34*smoothstep(-.1,-1.05,vP.z));   // the far water takes the light of the sky
    float from = length(vP.xz-vec2(${SHIP.x.toFixed(3)},${SHIP.z.toFixed(3)})), in_ = smoothstep(0.,.18,uIn*1.05-from-.1), edge = smoothstep(.004,.07,vD);   // one sweep reveals the contours
    col = mix(col, mix(vec3(.16,.48,.78), vec3(.34,.60,.84), uNight), c.r*mix(.20,.32,uNight)*in_*edge);
    col = mix(col, mix(vec3(.14,.38,.66), vec3(.24,.66,.82), uNight), c.g*mix(.31,.48,uNight)*in_*edge);
    float px = max(fwidth(vP.x),1e-5)*1.3;
    float sweep = (1.-smoothstep(.8,2.2,abs(from-uIn*1.05+.1)/px))*smoothstep(1.7,.4,uIn);
    float q = length(vP.xz-uPing.xy), ring = 1.-smoothstep(.7,2.,abs(q-uPing.z*.46)/px), pulse = 1.-smoothstep(uPing.z*.11,uPing.z*.11+px*2.,q);
    vec3 sig = mix(vec3(.0,.42,.80), vec3(0.,.80,1.), uNight), aqua = mix(vec3(.0,.63,.56), vec3(.27,.84,.77), uNight);
    col = mix(col, sig, max(sweep*.8, ring*uPing.w*(1.-uPing.z)*.95)); col = mix(col, aqua, pulse*uPing.w*(1.-uPing.z)*.5);
    if (uNight > .5) {                                                                             // its login page: #020A1C with a Sea Blue light in the middle, contours in Sea Blue and every fifth in Electric Cyan
      vec2 m = vec2((vP.x-(${LAND_X.toFixed(3)}))/${(X - LAND_X).toFixed(3)}, uv.y);
      col = mix(AIROV, SIGN, .30*clamp(1.-length((m-vec2(.1,1.1))/vec2(.9,.7))/.7,0.,1.)); col = mix(col, SEA, .18*clamp(1.-length((m-vec2(.60,.42))/vec2(.62,.62))/.8,0.,1.));
      col = mix(col, SEA, min(c.r*.37,.32)*in_*edge); col = mix(col, CYAN, min(c.g*.47,.42)*in_*edge);
      col = mix(col, CYAN, max(max(sweep*.7, ring*uPing.w*(1.-uPing.z)*.9), .34*(1.-smoothstep(.5,1.9,(vP.z+${Z})/max(fwidth(vP.z),1e-5)))));   // the last: its far edge, or it would melt into the page
      col = mix(col, CYAN, pulse*uPing.w*(1.-uPing.z)*.5);
    }
    for (int i=0;i<3;i++) { vec2 d = vP.xz-uHulls[i].xy; float s = sin(uHulls[i].z), k = cos(uHulls[i].z); d = vec2(k*d.x-s*d.y, s*d.x+k*d.y)/uHulls[i].w; col *= 1.-.34*exp(-(d.x*d.x*34.+d.y*d.y*420.)); }
    float a = .988, foam = (1.-smoothstep(.006,.02,vD)); a = mix(a, .985, uNight); col = mix(col, mix(vec3(1.),SEA,uNight), foam*mix(.9,.62,uNight)); a = mix(a,1.,foam)*shore;
    col = step_(col,uDim.y)+grain(); o = vec4(col*a,a);
  }`);
  const pGlass = program(`
  layout(location=0) in vec4 q; layout(location=1) in float s; out vec3 vP; out float vH, vR;
  void main(){ vP = vec3(q.x, q.w > .5 ? .0012 : q.z, q.y); vH = q.z; vR = s; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in float vH, vR; out vec4 o;
  void main(){
    float shore = clamp((-.004-vH)/max(fwidth(vH),1e-5)+.5,0.,1.); if (shore <= 0.) discard;
    float d = -vP.y, u = vR > .5 ? vP.z : vP.x;
    vec3 top = mix(vec3(.60,.86,.96), vec3(.030,.265,.530), uNight), mid = mix(vec3(.13,.55,.78), vec3(.014,.155,.370), uNight), deep = vec3(.015,.19,.32);
    vec3 col = d < .2 ? mix(top, mid, smoothstep(0.,.2,d)) : mix(mid, deep, smoothstep(.2,.52,d));
    float ray = .5+.5*sin((u+d*.35)*17.+sin(u*6.+uTime*.22)*2.4+uTime*.12), ray2 = .5+.5*sin((u+d*.35)*41.-uTime*.17+sin(u*9.)*2.);
    col += vec3(.10,.20,.22)*pow(ray,2.)*mix(.35,1.,ray2)*(1.-smoothstep(0.,.42,d))*.55;                 // light from the surface
    col *= vR > .5 ? .80 : 1.;
    if (uNight > .5) {                                                                             // .brand-depth on its login page: Signature Blue rising from the floor, darker towards the surface
      col = mix(AIROV, SIGN, mix(.10,.46,smoothstep(0.,.55,d))); col = mix(col, SEA, .22*pow(ray,3.)*pow(ray2,1.5)*(1.-smoothstep(0.,.42,d))); col *= vR > .5 ? .86 : 1.;
    }
    float a = mix(.60,.86,smoothstep(.02,.45,d)), rim = 1.-smoothstep(.5,1.9,d/max(fwidth(d),1e-5)); if (vR > .5) a = mix(a,1.,.55);
    vec2 g = floor(vec2(u,d+uTime*.006)*vec2(26.)); float fl = hash(g); vec2 s = fract(vec2(u,d+uTime*.006)*26.)-.5-(vec2(hash(g+3.),hash(g+7.))-.5)*.7;
    col += mix(vec3(.7,.9,1.)*.34, CREST*.26, uNight)*step(.86,fl)*(1.-smoothstep(.01,.075,length(s)));                       // marine snow
    col = mix(col, mix(vec3(1.),CYAN,uNight), rim*mix(.65,.42,uNight)); a = mix(a,1.,rim*.9);
    float side = vR > .5 ? 0. : 1.-smoothstep(.4,1.6,(${X.toFixed(3)}-vP.x)/max(fwidth(vP.x),1e-5)); col = mix(col, mix(vec3(.8,.95,1.),CYAN,uNight), side*.28);
    a *= shore; col = step_(col,uDim.y)+grain(); o = vec4(col*a,a);
  }`);

  const pSolid = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec4 e; out vec3 vN, vP, vE, vL; out vec4 vC; uniform vec4 uAt; uniform float uGrow;
  void main(){
    float s = sin(uAt.w), k = cos(uAt.w); mat3 r = mat3(k,0.,-s, 0.,1.,0., s,0.,k); vec3 q = p; vL = vec3(p.x, p.y-e.w, p.z);
    if (uGrow > .5) { float t = clamp(uIn*1.25-length(p.xz-vec2(-.6,.1))*.7,0.,1.); t = 1.-pow(1.-t,3.); q.y = e.w + (p.y-e.w)*t; }     // the town grows out from the river
    vP = r*q + uAt.xyz; vN = r*n; vC = c; vE = e.xyz; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vN, vP, vE, vL; in vec4 vC; out vec4 o; uniform float uPart;
  void main(){
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float dif = max(dot(n,normalize(L)),0.), k = vC.a; vec3 c = vC.rgb;
    float sh = mix(.5,1.,lit(vP+n*.003)), l = clamp(dif*.95+.08,0.,1.)*sh;
    vec3 w = vE/max(fwidth(vE),vec3(1e-5)); float edge = 1.-smoothstep(.35,1.35,min(w.x,min(w.y,w.z)));
    if (k > 2.5) { if (uNight > .5 && c.b > .8 && c.r < .1) c = CYAN; }
    else if (k > 1.5) c = mix(mix(vec3(.66,.76,.88), vec3(.84,.905,.965), l), mix(mix(ARAH,ICE,.09), mix(ARAH,ICE,.20), l), uNight);
    else if (k > .5) {                                                                              // ARAH's buildings: paper white by day, dark with drawn edges at night
      bool pitch = c.r < .1, way = c.b < .7; float up = smoothstep(.5,.9,n.y), foot = smoothstep(0.,.016,vL.y);
      vec3 day = mix(vec3(.745,.815,.910), vec3(1.), smoothstep(.02,.72,l)), night = mix(ARAH, ICE, (way ? .012 : mix(.020,.075,up))+.030*smoothstep(.02,.85,l));
      day *= mix(.90,1.,foot); c = pitch ? mix(vec3(.55,.80,.96), mix(ARAH,ICE,.10), uNight) : mix(day, night, uNight);
      c = mix(c, mix(vec3(0.,.2,.56), ICE, uNight), edge*mix(.035, way ? .42 : .19, uNight));
      if (up < .5 && !pitch) { vec2 g = vec2((vL.x+vL.z)*210., vL.y*150.); vec2 f = fract(g); float win = step(.3,f.x)*step(.42,f.y)*step(.022,vL.y), on = hash(floor(g)+floor(vP.xz*30.));
        c = mix(c, mix(vec3(.45,.60,.80), ICE, uNight), win*mix(0., way ? 0. : step(.70,on)*.12, uNight)*smoothstep(1.2,.5,max(fwidth(g.x),fwidth(g.y)))); }
    } else if (uNight > .5) {                                                                       // what stands on the quay and sails, as in ARAH's harbour: dark, drawn in ice white, a Sea Blue hull; AIROV's vehicle in Electric Cyan
      bool blue = c.b-c.r > .5, amber = c.r-c.b > .5, sky = blue && c.g > .7; float up = smoothstep(.5,.9,n.y);
      if (k > .01) c = mix(ARAH, ICE, 2.*k*mix(.72,1.,l));
      else if (sky || amber) c = CYAN*mix(.62,1.,l);
      else if (blue) c = (c.g > .3 ? SEA : SIGN)*mix(.62,1.,l);
      else c = mix(ARAH, ICE, mix(mix(.10,.16,l), .24, up)*(c.r < .3 ? .4 : 1.));
      c = mix(c, ICE, edge*.40);
    } else { c *= mix(vec3(.62,.70,.82), vec3(1.04), l); c = mix(c, c*.7, edge*.10); }
    float under = smoothstep(0.,-.35,vP.y); c = mix(c, c*vec3(.45,.78,.95)+vec3(0.,.05,.09), under*.7);
    float dim = uPart < .5 ? uDim.x : uDim.y; o = vec4(step_(c,dim),1.);
  }`);
  const pLight = program(`
  layout(location=0) in vec4 p; out float vA; uniform vec4 uAt;
  void main(){ vA = p.w; gl_Position = uM*vec4(p.xyz+uAt.xyz,1.); }`, `
  in float vA; out vec4 o; uniform float uA; void main(){ float a = vA*vA*uA*(1.-uDim.y)*(1.-fade(uDim.y)); o = vec4(mix(vec3(.85,1.,.98),CYAN,uNight)*a,a*.6); }`);
  const pRoute = program(`
  layout(location=0) in vec4 p; out float vS; void main(){ vS = p.w; gl_Position = uM*vec4(p.xyz,1.); }`, `
  in float vS; out vec4 o; uniform vec4 uRoute; uniform float uA;                                      // drawn to, arrow at, strength of the line, of the trail
  void main(){
    if (vS > uRoute.x) discard; float b = uRoute.y-vS, tail = b < 0. ? 0. : pow(clamp(1.-b/.22,0.,1.),1.5);
    vec3 c = mix(vec3(.01,.42,.89), CYAN, uNight); c = mix(c, vec3(1.), tail*mix(.25,0.,uNight)*uRoute.w);
    float a = max(uRoute.z*.75, tail*uRoute.w)*uA*(1.-uDim.x*.8)*(1.-fade(uDim.x)); o = vec4(c*a,a); }`);
  const pDots = program(`
  layout(location=0) in vec4 p; uniform float uSize; out float vA; void main(){ gl_Position = uM*vec4(p.xyz,1.); gl_PointSize = uSize; vA = p.w; }`, `
  in float vA; out vec4 o; void main(){ float r = length(gl_PointCoord-.5); float a = (1.-smoothstep(.32,.5,r))*vA*(1.-uDim.x*.85)*(1.-fade(uDim.x))*smoothstep(1.4,2.4,uIn); o = vec4(mix(SIGN, ICE, uNight)*a,a); }`);   // .traffic on ARAH's login page: --roads-line
  const pFloor = program(`
  layout(location=0) in vec2 p; out vec2 vP; void main(){ vP = p; gl_Position = uM*vec4(p.x,${(FLOOR - 0.03).toFixed(2)},p.y,1.); }`, `
  in vec2 vP; out vec4 o; float away(vec2 p){ return length(max(abs(p)-vec2(${X},${Z})+.10,0.)); }
  void main(){                                                                                     // the shadow of the whole block: dark where it stands, and a wide soft one that falls to the front and right
    float near = away(vP), wide = away(vP-vec2(.10,.07)), a = exp(-near*11.)*mix(.19,.42,uNight) + exp(-wide*wide*9.)*mix(.11,.34,uNight);
    a *= 1.-smoothstep(.35,.80,wide); o = vec4(mix(vec3(.035,.115,.255), vec3(0.,.012,.035), uNight)*a,a+grain()*smoothstep(0.,.01,a)); }`);
  const pShadow = program(`layout(location=0) in vec3 p; uniform vec4 uAt; void main(){ float s = sin(uAt.w), k = cos(uAt.w); gl_Position = uS*vec4(mat3(k,0.,-s, 0.,1.,0., s,0.,k)*p+uAt.xyz,1.); }`, `out vec4 o; void main(){ o = vec4(1.); }`);

  const pShade = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 vP, vN;
  void main(){ vP = p; vN = n; gl_Position = vec4((p.x+${X})/${(LAND_X + X).toFixed(3)}*2.-1., (p.z+${Z})/${(2 * Z).toFixed(2)}*2.-1., 0., 1.); }`, `
  in vec3 vP, vN; out vec4 o;
  void main(){
    vec3 s = (uS*vec4(vP+normalize(vN)*.002,1.)).xyz*.5+.5; float a = 0., b = 0.;
    for (int i=0;i<64;i++) { float k = sqrt((float(i)+.5)/64.), g = float(i)*2.39996; vec2 d = k*vec2(cos(g),sin(g)); a += texture(uShadow, vec3(s.xy+d*.0009, s.z-.0014)); b += texture(uShadow, vec3(s.xy+d*.0036, s.z-.0034)); }
    o = vec4(mix(a,b,.55)/64.); }`);

  const mesh = (data, layout, index, usage = gl.STATIC_DRAW) => {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), usage);
    const stride = layout.reduce((a, b) => a + b, 0); let o = 0;
    layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); o += n; });
    if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null);
    return { vao, buffer, n: index ? index.length : data.length / stride, index: !!index };
  };
  const draw = (m, mode = gl.TRIANGLES) => { gl.bindVertexArray(m.vao); if (m.index) gl.drawElements(mode, m.n, gl.UNSIGNED_INT, 0); else gl.drawArrays(mode, 0, m.n); };
  const SOLID = [3, 3, 4, 4];
  const mGround = mesh(ground, [3, 3], gi), mSides = mesh(sides, [4, 1]), mGlass = mesh(glass, [4, 1]);
  const [mTown, mSea, mShip, mCargo, mRov, mTether, mArrow] = [town, sea, ship, cargo, rov, tether, arrow].map((s) => mesh(s.v, SOLID));
  const mRoute = mesh(route, [4]), mCone = mesh(cone, [4]), e = 1.7, mFloor = mesh([-X - e, Z + e, X + e, Z + e, X + e, -Z - e, -X - e, Z + e, X + e, -Z - e, -X - e, -Z - e], [2]);

  /* The shade, once: the block seen from the sun */
  const SUN = new Float32Array(16);
  {
    const l = Math.hypot(-0.6, 0.72, 0.35), f = [-0.6 / l, 0.72 / l, 0.35 / l], sl = Math.hypot(f[2], f[0]), s = [f[2] / sl, 0, -f[0] / sl], u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    const w = 1.95, h = 1.65, d = 2.6; SUN.set([s[0] / w, u[0] / h, -f[0] / d, 0, s[1] / w, u[1] / h, -f[1] / d, 0, s[2] / w, u[2] / h, -f[2] / d, 0, 0, 0, 0, 1]);
  }
  const FLEET = [{ m: mShip, ...SHIP, k: 1 }, { m: mCargo, x: 0.9, z: -0.9, turn: -0.1, k: 1.15 }, { m: mCargo, x: coast(QUAY) + 0.152, z: QUAY + 0.03, turn: Math.PI / 2 - 0.02, k: 1.15 }];
  {
    const N = SHADE, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindTexture(gl.TEXTURE_2D, null);                                     // not read while it is being drawn
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, N, N); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(pShadow.p); gl.uniformMatrix4fv(pShadow.at.uS, false, SUN); gl.uniform4f(pShadow.at.uAt, 0, 0, 0, 0);
    [mGround, mTown, mSea].forEach((m) => draw(m)); FLEET.forEach((s) => { gl.uniform4f(pShadow.at.uAt, s.x, 0, s.z, s.turn); draw(s.m); });
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t);
    // The shade that falls on the land, seen from above and also drawn once: firm where a building stands, soft further
    // away. Every frame then only looks it up, which is quicker than working it out for each pixel
    const w = TEX, h = Math.round((TEX * 2 * Z) / (LAND_X + X)), m = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, m);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.R8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    if (anis) gl.texParameterf(gl.TEXTURE_2D, anis.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m, 0);
    gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, w, h); gl.useProgram(pShade.p); gl.uniformMatrix4fv(pShade.at.uS, false, SUN); draw(mGround);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(gl.TEXTURE_2D);
  }

  /* ── 5 The view ───────────────────────────────────────────────────────────
     VIEW   where the camera stands, in degrees (yaw, pitch), and how far off (dist). The page loads with it, and the
            block turns back to it when you let go
     SHAPE  the outline of the block in that view, in units: its width and height, and where the middle of the world
            falls in it, from its left and its top. With it frame() can place the block exactly */
  const VIEW = { yaw: 30, pitch: 31, dist: 11.24 }, SHAPE = { w: 3.962, h: 3.062, x: 1.993, y: 1.034 };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  /* box: where the middle of the world falls in a w × h canvas, and how many pixels one unit takes there: {cx, cy, unit} */
  function camera(v, w, h, box) {
    const { dist } = v, tan = h / (2 * dist * box.unit);
    const y = (v.yaw * Math.PI) / 180, p = (v.pitch * Math.PI) / 180, f = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
    const eye = f.map((q) => q * dist), s = [Math.cos(y), 0, -Math.sin(y)], u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    const dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const view = [s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, dot(s), dot(u), dot(f), 1];
    const near = dist - 3.4, far = dist + 6, ox = (box.cx / w) * 2 - 1, oy = 1 - (box.cy / h) * 2;
    return { eye, M: mul([h / w / tan, 0, 0, 0, 0, 1 / tan, 0, 0, -ox, -oy, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], view) };
  }

  /* ── 6 What moves ─────────────────────────────────────────────────────────
     Each keeps the rhythm of its login page, except the seabed, which is faster (PACE). S is the state of one moment. */
  const S = { dim: [0, 0, 0, 0], want: [0, 0, 0, 0] };

  // ARAH: a few cars both ways on the main roads, each keeping left; and the route, plotted, driven, then again
  const traffic = [], TRAFFIC = plan.traffic.map(({ p, n, w }) => ({ l: measure(p.map(toWorld)), n, w: w / 1000 }));
  for (const { l, n, w } of TRAFFIC) for (let i = 0; i < Math.ceil(n / 3); i++) traffic.push({ l, d: rnd() * l.total, dir: i % 2 ? -1 : 1, v: 0.022 + rnd() * 0.02, side: w });
  const dots = new Float32Array(traffic.length * 4), mDots = mesh(dots, [4], null, gl.DYNAMIC_DRAW);
  function moveTraffic(dt) {
    traffic.forEach((c, i) => {
      c.d = (c.d + c.dir * c.v * dt + c.l.total) % c.l.total;
      const p = along(c.l, c.d), x = p.x + p.uz * c.dir * c.side, z = p.z - p.ux * c.dir * c.side, ok = onLand([x, z], 0.01);
      dots.set([x, ok ? height(x, z) + (c.side > 0.008 ? 0.024 : 0.014) : -9, z, ok ? 0.6 : 0], i * 4);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, mDots.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots);
  }
  function routeAt(t) {                              // seconds: 1.6 to plot, 6.4 to drive, a pause at the end
    const u = t % 11, driven = inOut((u - 2) / 6.4), out = 1 - smooth(9.6, 10.8, u);
    return { to: inOut(u / 1.6), at: driven, line: (1 - 0.35 * smooth(2, 5, u)) * out, trail: smooth(2, 2.3, u) * (1 - smooth(8.4, 9.2, u)), arrow: smooth(1.7, 2, u) * (1 - smooth(8.3, 8.7, u)) };
  }

  // How fast everything under the surface moves: the sand that lifts, the light on the ripples and in the water, and the
  // snow. SeabedAI's login page is at 1.3 (SPEED in its login.js)
  const PACE = 2.25;
  // SeabedAI: the knoll its symbol stands on breathes; every few seconds something else lifts the sand nearby
  const KNOLL = [1.06, 0.52, 0.32, 0.09], PLACES = [[0.5, 0.72, 0.24, 3], [1.44, 0.76, 0.2, 2], [0.56, 0.44, 0.2, 4], [1.45, 0.42, 0.2, 1], [0.6, 0.62, 0.24, 1], [1.4, 0.72, 0.22, 3]];
  const ease = (v) => { const t = clamp(v); return t * t * t * (t * (6 * t - 15) + 10); };
  function formsAt(t) {
    const LIFE = 7.4, i = Math.floor(t / LIFE), u = t - i * LIFE, [x, z, r, kind] = PLACES[i % PLACES.length], up = ease(u / 2.6) * (1 - ease((u - 4.4) / 2.8));
    return { forms: [KNOLL[0], KNOLL[1], KNOLL[2], KNOLL[3] * (0.86 + 0.14 * Math.sin(t * 0.7)), x, z, r, 0.075 * up], kinds: [0, kind, 0, 0] };
  }

  // AIROV: one sonar contact at a time, every 1.5 s. z: how far the ring has gone
  const CONTACTS = [FLEET[0], FLEET[1], FLEET[0], FLEET[2], { x: PLAT[0], z: PLAT[1] }];
  const pingAt = (t) => { const i = Math.floor(t / 1.9), u = (t - i * 1.9) / 1.5, c = CONTACTS[i % CONTACTS.length]; return [c.x, c.z, 1 - (1 - clamp(u)) ** 2.2, u < 1 ? 1 : 0]; };

  // Smart GeoRisk: a light runs in along a line of the relief, slows to a stop, and the dot where it stopped blinks
  // before it fades. rock(): where line n lies at x
  const fold = (u) => 0.15 * bell(u + 0.92, 0.4) + 0.11 * bell(u - 1.02, 0.36) + 0.042 * Math.sin(u * 2.3 + 0.7) + 0.016 * Math.sin(u * 5.9 + 1.9) + 0.008 * Math.sin(u * 12.7);
  const thrown = (u, y) => (u > -0.3 + (y + 0.6) * 0.42 ? 0.062 : 0) + (u > 0.56 - (y + 0.6) * 0.34 ? -0.05 : 0);
  function rock(n, u) { const l = -(Math.exp(n / 27) - 1.06) / 2.1, f = l + fold(u) * (0.45 + 0.75 * smooth(0, -0.75, l)); let y = f; for (let i = 0; i < 3; i++) y = f + thrown(u, y); return y; }
  const SITES = [0.52, 1.38, -0.12, 1.02, 0.3, 1.5, 0.74], RUN = 3.4, BLINK = 2.8, EVERY = 5.2, SPAN = RUN + BLINK;
  function runsAt(t) {
    const run = [], stop = [];
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(t / EVERY) - k, u = t - i * EVERY;
      if (i < 0 || u > SPAN) { run.push(0, 0, 0, 0); stop.push(0, 0, 1, 0); continue; }
      const site = SITES[i % SITES.length], n = [24, 27, 22, 25, 28, 23, 26][i % 7], ends = RUN * 0.86, beat = Math.max(0, u - ends) / 0.7;   // beat: one blink
      const head = lerp(-X - 0.1, site, 1 - (1 - clamp(u / RUN)) ** 2.2), len = 0.8 * (1 - inOut((u - RUN * 0.8) / (RUN * 0.4)));
      run.push(n, head, Math.max(len, 0.001), smooth(0, 0.4, u) * (1 - smooth(RUN * 0.9, RUN + 0.7, u)));
      stop.push(site, rock(n, site), 1 + 0.25 * Math.cos(beat * 6.2832), smooth(ends - 0.2, ends, u) * (1 - smooth(SPAN - 0.5, SPAN, u)) * (still ? 1 : 0.56 + 0.44 * Math.cos(beat * 6.2832)));
    }
    return { run, stop };
  }

  /* The links: where each symbol stands, and how high above it. The hanging lengths are in pixels at a picture 860px wide. */
  const end = along(ROUTE, ROUTE.total);
  const MARKS = {
    arah: { at: () => [end.x, height(end.x, end.z) + 0.01, end.z], stem: 66 },
    airov: { at: () => [SHIP.x + 0.06, 0.09, SHIP.z - 0.02], stem: 74 },
    seabedai: { at: (forms) => [KNOLL[0], height(KNOLL[0], KNOLL[1]) + forms[3] * 0.98, KNOLL[1]], stem: 60 },
    sgr: { at: () => [-0.92, rock(28, -0.92), Z], stem: 46 },
  };
  const marks = [...marksBox.querySelectorAll('[data-mark]')].map((el, i) => ({ el, i, ...MARKS[el.dataset.mark] }));
  let hot = -1;                                      // the depth that is pointed at, or whose symbol has the keyboard
  function point(i) {
    if (hot === i) return;
    hot = i; dirty = true;
    S.want = S.want.map((_, k) => (i >= 0 && k !== i ? (i === 3 && k === 2 ? 1 : 0.7) : 0));
    marks.forEach((m) => m.el.classList.toggle('is-hot', m.i === i)); marksBox.classList.toggle('is-picking', i >= 0);   // styles.css lifts the one and lowers the rest
  }
  marks.forEach(({ el, i }) => {
    el.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') point(i); });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) point(i); }); el.addEventListener('blur', () => point(-1));
  });

  /* ── 7 The loop ───────────────────────────────────────────────────────── */
  const turn = { yaw: 0, pitch: 0 }, wantTurn = { yaw: 0, pitch: 0 }, speed = { yaw: 0, pitch: 0 };   // how far it has been dragged, in degrees, and how fast it turns
  let grip = null, lastView = null, mouse = null;    // mouse: where it rests, so the depth under it is found again as the block turns
  const heading = compass?.querySelector('.compass-heading');
  let dirty = true, place = null, seen = { stage: false, shot: false }, last = 0, clock = 0, held = 0, parity = 0;

  /* How many pixels it is drawn with, for each pixel of the page. A sharp screen gets every pixel it has; an ordinary one
     gets twice as many, which the browser brings together again, so edges and hairlines are smooth there too.
     On a slow machine: fewer pixels, in two steps, and back up when it has time again. If fewer pixels don't make it
     faster, something else holds it up (a browser that saves power, say), and it stays sharp. */
  const LEVELS = [1, 0.75, 0.5], MOST = 12e6;
  let level = 0, slow = 16, since = 0, first = 0, climbs = 0, settled = false;
  function density(w, h) {
    const own = devicePixelRatio || 1, most = Math.sqrt(MOST / (w * h)), full = own < 1.5 ? (own * 2 <= most ? own * 2 : own) : Math.min(own, 3);
    return Math.min(full * LEVELS[level], most);
  }
  function pace(gap) {
    if (gap < 200) slow = slow * 0.95 + gap * 0.05;
    since += gap; if (settled || clock < 3 || since < 3000) return;
    const to = (k) => { level = k; since = 0; slow = 16; };
    if (slow > 26) {
      if (!level) first = slow;
      if (level < LEVELS.length - 1) to(level + 1);
      else if (slow > first * 0.85) { settled = true; to(0); }
    } else if (level && slow < 18.5 && since > 9000 && climbs < 2) { climbs++; to(level - 1); }
  }
  function render(v, w, h, box, t) {
    const dpr = density(w, h), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    // On whole pixels of the screen, or the browser would blur it a little
    const own = devicePixelRatio || 1, at0 = place.getBoundingClientRect(), whole = (v) => (Math.round(v * own) / own - v).toFixed(3), fit = `left:${whole(at0.left)}px;top:${whole(at0.top + scrollY)}px;width:${(W / dpr).toFixed(3)}px;height:${(H / dpr).toFixed(3)}px`;
    if (canvas.fit !== fit) canvas.style.cssText = canvas.fit = fit;
    const { M, eye } = camera(v, w, h, box), night = root.dataset.colorMode === 'dark' ? 1 : 0, deep = still ? t : t * PACE, page = night ? [0.008, 0.039, 0.110] : [0.957, 0.973, 0.98];
    const { forms, kinds } = formsAt(deep), runs = runsAt(t), r = routeAt(t);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const use = (g) => {
      gl.useProgram(g.p); const { at } = g, f = (k, x) => { if (at[k]) gl.uniform1f(at[k], x); };
      gl.uniformMatrix4fv(at.uM, false, M); if (at.uS) gl.uniformMatrix4fv(at.uS, false, SUN);
      f('uNight', night); f('uTime', g === pGround || g === pGlass ? deep : t); f('uIn', still ? 99 : clock); f('uGrow', 0); f('uPart', 0); f('uA', 1); f('uSize', 3.1 * dpr * clamp(box.unit / 192, 0.75, 1.4));
      if (at.uPage) gl.uniform3fv(at.uPage, page); if (at.uEye) gl.uniform3fv(at.uEye, eye); if (at.uDim) gl.uniform4fv(at.uDim, S.dim);
      if (at.uForm) gl.uniform4fv(at.uForm, forms); if (at.uKind) gl.uniform4fv(at.uKind, kinds);
      return at;
    };
    let at = use(pFloor); gl.depthMask(false); draw(mFloor); gl.depthMask(true);
    use(pGround); draw(mGround);
    at = use(pSides); gl.uniform4fv(at.uRun, runs.run); gl.uniform4fv(at.uStop, runs.stop); draw(mSides);
    at = use(pSolid); const put = (m, x = 0, y = 0, z = 0, turn = 0) => { gl.uniform4f(at.uAt, x, y, z, turn); draw(m); };
    gl.uniform1f(at.uGrow, 1); put(mTown); gl.uniform1f(at.uGrow, 0);
    if (r.arrow > 0.02) { const a = along(ROUTE, r.at * ROUTE.total - 0.018), b = along(ROUTE, r.at * ROUTE.total + 0.018), c = along(ROUTE, r.at * ROUTE.total), k = Math.atan2(-(b.z - a.z || c.uz), b.x - a.x || c.ux); gl.disable(gl.DEPTH_TEST); put(mArrow, c.x, height(c.x, c.z) + 0.018, c.z, k); gl.enable(gl.DEPTH_TEST); }
    gl.uniform1f(at.uPart, 1); put(mSea);
    const bob = (i) => Math.sin(t * 1.1 + i * 2) * 0.003;
    FLEET.forEach((s, i) => put(s.m, s.x, bob(i), s.z, s.turn));
    const rx = ROV[0], ry = ROV[1] + Math.sin(t * 0.5) * 0.01; put(mTether); put(mRov, rx, ry, ROV[2], Math.sin(t * 0.4) * 0.08);
    gl.depthMask(false);
    at = use(pRoute); gl.uniform4f(at.uRoute, r.to, r.at, r.line, r.trail); draw(mRoute); gl.disable(gl.DEPTH_TEST); gl.uniform1f(at.uA, 0.42); draw(mRoute); gl.enable(gl.DEPTH_TEST);   // and faintly through the buildings in front of it
    use(pDots); draw(mDots, gl.POINTS);
    at = use(pSea); gl.uniform4fv(at.uPing, pingAt(t)); gl.uniform4fv(at.uHulls, FLEET.flatMap((s) => [s.x, s.z, -s.turn, s.k])); draw(mGround);
    use(pGlass); draw(mGlass);
    at = use(pLight); gl.uniform4f(at.uAt, rx, ry, ROV[2], 0); gl.uniform1f(at.uA, night ? 0.34 : 0.46); draw(mCone);
    gl.depthMask(true); gl.bindVertexArray(null);

    // The links, on top, and the compass
    const to = (p) => { const q = [0, 1, 3].map((k) => M[k] * p[0] + M[4 + k] * p[1] + M[8 + k] * p[2] + M[12 + k]); return [((q[0] / q[2] + 1) / 2) * w, ((1 - q[1] / q[2]) / 2) * h]; };
    const k = clamp(box.unit / 176, 0.5, 1.6);
    for (const m of marks) { const [x, y] = to(m.at(forms)); m.el.style.setProperty('--at-x', `${x.toFixed(1)}px`); m.el.style.setProperty('--at-y', `${y.toFixed(1)}px`); m.el.style.setProperty('--stem', `${(m.stem * k).toFixed(1)}px`); }
    if (compass) {                                   // north is away from you at yaw 0, so on the dial it stands yaw degrees round
      compass.style.setProperty('--north', `${v.yaw.toFixed(2)}deg`);
      const way = (360 - Math.round(v.yaw)) % 360, text = `${String(way).padStart(3, '0')}° ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(way / 45) % 8]}`;
      if (heading && heading.textContent !== text) heading.textContent = text;
    }
    lastView = { eye, v, box };
  }

  /* Which depth is under a point of the page: a ray from the eye through it, followed until it is in the water or the
     ground. 0 the land, 1 the water, 2 the seabed, 3 the ground on a cut side, -1 none */
  function depthAt(px, py) {
    if (!lastView || !place) return -1;
    const { eye, v, box } = lastView, r = place.getBoundingClientRect(), a = (px - r.left - box.cx) / box.unit / v.dist, b = (box.cy - (py - r.top)) / box.unit / v.dist;
    const y = (v.yaw * Math.PI) / 180, p = (v.pitch * Math.PI) / 180, f = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)], s = [Math.cos(y), 0, -Math.sin(y)];
    const u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]], d = [0, 1, 2].map((i) => a * s[i] + b * u[i] - f[i]);
    let out = true;
    for (let t = v.dist - 2.6; t < v.dist + 2.6; t += 0.012) {
      const x = eye[0] + d[0] * t, h = eye[1] + d[1] * t, z = eye[2] + d[2] * t;
      if (Math.abs(x) > X || Math.abs(z) > Z || h < FLOOR) { out = true; continue; }
      const g = height(x, z), sea = x > coast(z);
      if (h < g + (sea ? 0 : 0.02)) return out && h < g - 0.03 ? 3 : sea ? 2 : 0;
      if (sea && z < CUT && h < 0.03) return 1;
      out = false;
    }
    return -1;
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    const now = wide.matches ? stage : shot;
    if (document.hidden || !seen[now === stage ? 'stage' : 'shot'] || (still && !dirty)) { last = 0; return; }
    const gap = last ? ms - last : 16; last = ms;
    if (place !== now) { place = now; now.append(canvas, marksBox); if (tools) now.append(tools); }
    const w = now.clientWidth, h = now.clientHeight; if (!w || !h) return;
    pace(gap);
    if (level === LEVELS.length - 1 && slow > 45 && !dirty && parity++ % 2) { held = gap; return; }   // a very slow machine: half the frames
    const dt = Math.min(0.1, (gap + held) / 1000); held = 0; if (!still) clock += dt;
    for (const a of ['yaw', 'pitch']) {              // like something with weight on a spring that never overshoots: close behind the hand, and easing away and in when it turns back
      if (still) { turn[a] = wantTurn[a]; continue; }
      const w = grip ? 24 : 5.2, off = turn[a] - wantTurn[a], c = (speed[a] + w * off) * dt, e = Math.exp(-w * dt);
      turn[a] = wantTurn[a] + (off + c) * e; speed[a] = (speed[a] - w * c) * e;
    }
    const view = { ...VIEW, yaw: VIEW.yaw + turn.yaw, pitch: VIEW.pitch + turn.pitch };
    S.dim = S.dim.map((d, i) => (still ? S.want[i] : lerp(d, S.want[i], 1 - Math.exp(-dt * 7))));
    moveTraffic(still ? 0 : dt);
    const t = still ? 5.6 : Math.max(0, clock - 1.6);                          // the first route starts when the town stands
    if (now === stage) {
      // Right of the words, as big as fits: its top just under the header, and its foot over the bottom edge of the hero
      const page = root.clientWidth, off = stage.offsetLeft, from = words() + 20, tall = Math.max(innerHeight - hero.offsetTop, 480), room = page - from - 14;
      const unit = Math.min((Math.min(page - Math.max(page * 0.36, from - 20) + 26, tall * 1.206)) / 4.48, room / SHAPE.w), W = SHAPE.w * unit, H = SHAPE.h * unit;
      const left = from + (room - W) / 2 - off, top = Math.max(6, hero.clientHeight - 0.88 * H) - stage.offsetTop;
      render(view, w, h, { cx: left + SHAPE.x * unit, cy: top + SHAPE.y * unit, unit }, t);
    } else {
      const unit = Math.min((w * 0.985) / SHAPE.w, (h * 0.8) / SHAPE.h);
      render(view, w, h, { cx: (w - SHAPE.w * unit) / 2 + SHAPE.x * unit, cy: h * 0.015 + SHAPE.y * unit, unit }, t);
    }
    // Over the block the mouse is a move icon (.is-over in styles.css), also while it turns back. On a symbol it is the hand of a link
    const at = mouse && !grip && mouse.on < 0 ? depthAt(mouse.x, mouse.y) : -1;
    if (mouse && !grip) root.classList.toggle('is-over', at >= 0);
    // While the block moves, under the hand or turning back, nothing is picked, so nothing fades
    if (grip?.moved || Math.hypot(wantTurn.yaw - turn.yaw, wantTurn.pitch - turn.pitch) > 1) point(-1);
    else if (mouse && !grip && !document.activeElement?.matches('.block-mark:focus-visible')) point(mouse.on >= 0 ? mouse.on : at);
    root.classList.add('has-block'); dirty = false;
  }
  // Where the words end, on the right: the longest line of the headline or of the text under it
  let ends = 0;
  function words() {
    if (!ends) { const r = document.createRange(); ends = Math.max(...['h1', '.hero-lead', '.hero-actions'].map((q) => { r.selectNodeContents(hero.querySelector(q)); return Math.max(...[...r.getClientRects()].map((b) => b.right)); })); }
    return ends;
  }
  const watch = new IntersectionObserver((es) => es.forEach((en) => { seen[en.target === stage ? 'stage' : 'shot'] = en.isIntersecting; dirty = true; }), { rootMargin: '40px' });
  root.classList.add('has-block'); watch.observe(stage); watch.observe(shot);
  addEventListener('resize', () => { ends = 0; dirty = true; });
  // The block reaches over the section below the hero, so these listen on the whole page and look for the block under the
  // pointer. Words, links and the header above it always come first
  const free = (el) => el instanceof Element && root.classList.contains('has-block') && !el.closest('a, button, .site-header, .hero-words, h2, p, li, dialog');
  // Drag to turn it: sideways goes round, up and down tilts. A finger only goes round, so the page still scrolls
  const YAW = [-6 - VIEW.yaw, 88 - VIEW.yaw], PITCH = [14 - VIEW.pitch, 50 - VIEW.pitch];       // how far it can go
  function drop() { if (grip?.moved) mouse = null; grip = null; root.classList.remove('is-turning'); wantTurn.yaw = wantTurn.pitch = 0; dirty = true; }
  document.addEventListener('pointerdown', (ev) => {
    if (grip || ev.button !== 0 || !free(ev.target)) return;
    const on = depthAt(ev.clientX, ev.clientY); if (on < 0) return;
    grip = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, yaw: turn.yaw, pitch: turn.pitch, on, moved: false };
    root.classList.add('is-turning'); if (ev.pointerType === 'mouse') ev.preventDefault();      // no text is selected on the way
  });
  const away = () => { mouse = { x: -9999, y: -9999, on: -1 }; root.classList.remove('is-over'); dirty = true; };       // the mouse is not on the block
  addEventListener('pointermove', (ev) => {
    if (grip) {
      if (ev.pointerId !== grip.id) return;
      if (Math.hypot(ev.clientX - grip.x, ev.clientY - grip.y) > 5) grip.moved = true;
      if (!grip.moved) return;
      wantTurn.yaw = clamp(grip.yaw - (ev.clientX - grip.x) * 0.22, ...YAW);
      if (ev.pointerType !== 'touch') wantTurn.pitch = clamp(grip.pitch + (ev.clientY - grip.y) * 0.16, ...PITCH);
      dirty = true; return;
    }
    if (ev.pointerType !== 'mouse') return;
    const mark = ev.target instanceof Element && ev.target.closest('.block-mark');
    if (!mark && !free(ev.target)) { away(); return; }
    mouse = { x: ev.clientX, y: ev.clientY, on: mark ? marks.findIndex((m) => m.el === mark) : -1 };
    dirty = true;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', away);
  addEventListener('scroll', () => { if (mouse && mouse.on < 0) away(); else root.classList.remove('is-over'); }, { passive: true });
  // Let go: it turns back to the view it loads with. A click that didn't turn it opens the page of the depth it was on
  const letGo = (ev) => {
    if (!grip || (ev.pointerId && ev.pointerId !== grip.id)) return;
    const { on, moved } = grip, click = ev.type === 'pointerup' && !moved, byMouse = ev.pointerType === 'mouse';
    drop();
    if (click && byMouse && on >= 0) marks[on].el.click();
  };
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, letGo);
  window.ASH?.colorMode?.subscribe(() => { dirty = true; });
  document.fonts?.ready.then(() => { ends = 0; dirty = true; });
  canvas.addEventListener('webglcontextlost', () => { root.classList.remove('has-block', 'is-over'); shot.append(marksBox); if (tools) shot.append(tools); });
  requestAnimationFrame(frame);
})();
