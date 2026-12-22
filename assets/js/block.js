/* ──────────────────────────────────────────────────────────────────────────
   ASH — the picture in the hero: one block of ground, in the look of the four login pages

   A block cut out of the coast. Each depth is drawn the way its product's login page draws it:
     the land      ARAH       its login city, turned back from the flat drawing into a 3D model: the river, the bridges,
                              the stadium and every building. The traffic, the train and a route run through it.
     the water     AIROV      its bathymetry contours on the sea, one sonar contact at a time, and an ROV on its line
     the seabed    SeabedAI   its sand ripples in deep blue, glinting in the light, lifting over what lies below
     the ground    SGR        its relief lines on the cut face; a light runs along one, climbs to the seabed and builds
   The water is cut back at the front, so the seabed lies open.

   It is modelled and drawn here with WebGL 2: no image, no 3D file, no library. The city and the contours are the
   drawings of the login pages, in block-data.js (made by build/block-data.py; load it before this file).

   The four links (.block-mark in index.html) are the products' symbols, each to its product's page. Each stands on its
   own depth; pointing at one brings that depth forward and lets the others step back.

   Where it is drawn, by the width of the window:
     1024px and up   .block-stage fills the hero, with the words on its left
     below 1024px    .block-shot, under the words
   Without WebGL 2 the still picture (assets/img/block-home.webp, block-home-dark.webp) shows instead. With reduced motion nothing moves.

   Order of the file: 1 the ground, 2 the login drawings, 3 meshes, 4 shaders, 5 the view, 6 what moves, 7 the loop.

   Angular mapping
     <app-ground-block> in <app-hero>, with the four links as its content.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const stage = document.querySelector('.block-stage'), shot = document.querySelector('.block-shot'), marksBox = document.querySelector('.block-marks');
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
    let y = 0.036 * smooth(0, -0.09, d) + hills * (0.62 + 0.5 * fbm(x * 4.2 + 11.4, z * 4.2 + 3.2) + 0.34 * Math.abs(noise(x * 5 + 3, z * 5 + 9) - 0.5));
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
  const houses = [];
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
      houses.push({ pts, y: g, h: 0.006 + up * 0.0031 });
    });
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
    const line = (cls, width, a, dash = []) => { trace(drawn(cls)); c.setLineDash(dash.map((v) => v * u)); c.lineWidth = width * u; c.strokeStyle = `rgba(255,0,0,${a})`; c.stroke(); c.setLineDash([]); };
    const dots = sheet(17 * u, 17 * u); dots.fillStyle = '#f00'; dots.beginPath(); dots.arc(8.5 * u, 8.5 * u, 2.5 * u, 0, 7); dots.fill();
    c.globalCompositeOperation = 'lighter';
    fill('park', c.createPattern(dots.canvas, 'repeat'));
    line('minor', 2.6, 0.3); line('contour', 2.4, 0.3);
    c.globalCompositeOperation = 'source-over';
    trace(drawn('road')); c.fillStyle = '#00f'; c.fill(); c.lineWidth = 3 * u; c.strokeStyle = 'rgb(130,0,255)'; c.stroke();
    fill('river', '#0f0'); fill('pond', '#0f0');
    { // the river runs on into the sea
      const r = drawn('river')[0].map((p) => flat(p)), xe = Math.max(...r.map((p) => p[0])), end = r.filter((p) => p[0] > xe - 0.06).map((p) => p[1]), a = Math.min(...end), b = Math.max(...end);
      const [x0, y0] = at([xe - 0.05, a - 0.012]), [x1, y1] = at([LAND_X, b]); c.fillStyle = '#0f0'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    c.globalCompositeOperation = 'lighter';
    line('ripple', 2, 0.22); line('bank', 3, 0.7); line('lane', 1.8, 0.34, [12, 13]); line('zebra', 9, 0.3, [3, 3]);
    line('rail-ties', 9, 0.3, [2.4, 7]); line('rail', 2.4, 0.5); line('truss', 2, 0.4);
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
     Edges: 0 on an edge that gets a line, 1 across from it. */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const C = { white: rgb('#FFFFFF'), hull: rgb('#E4ECF4'), sea: rgb('#026BE3'), sign: rgb('#00338F'), cyan: rgb('#00CCFF'), steel: rgb('#B9C8D8'), dark: rgb('#1B3146'), amber: rgb('#FFB81C') };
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
  for (const [p] of [...drawn('tree'), ...drawn('tree-far')]) {
    const [x, z] = flat(p); if (!onLand([x, z], 0.02)) continue;
    const g = height(x, z), r = 0.0065, h = 0.02 + rnd() * 0.012; if (g > 0.4) continue;
    for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283, b = ((k + 1) / 5) * 6.283; town.tri([x + r * Math.cos(b), g, z + r * Math.sin(b)], [x + r * Math.cos(a), g, z + r * Math.sin(a)], [x, g + h, z], C.white, 2, g, [0, 0, 0]); }
  }
  for (const [cls, y, t] of [['deck', 0.043, 0.008], ['express', 0.052, 0.008]]) for (const s of drawn(cls)) {
    const pts = s.map((p) => flat(p)).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.002; });
    const inside = pts.filter((p) => p[0] < coast(p[1]) + 0.02 && p[0] > -X && p[1] < Z - 0.001 && p[1] > -Z);
    if (inside.length > 3) town.prism(inside, y - t, y, C.white, 1);
  }
  { // the cable-stayed bridge: two pairs of pylons and their cables, from the drawing
    const lift = 1.9;
    const mast = drawn('pylon').map(([a, b]) => { const base = a[1] > b[1] ? a : b, tip = a[1] > b[1] ? b : a, s = (base[1] - YH) / (YN - YH), [x, z] = flat(base); return { x, z, sx: tip[0], h: 0.05 + ((base[1] - tip[1]) / s) * 0.001 * lift }; });
    mast.forEach((m) => town.tube([[m.x, 0.02, m.z], [m.x, m.h, m.z]], 0.0052, C.sea, 6));
    for (const [a, b] of drawn('cable')) { const m = mast.reduce((p, q) => (Math.abs(q.sx - a[0]) < Math.abs(p.sx - a[0]) ? q : p)), [x, z] = flat(b); if (onLand([x, z])) town.tube([[m.x, m.h - 0.006, m.z], [x, 0.053, z]], 0.0009, C.steel, 3); }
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
    town.box(x + 0.03, -0.05, QUAY, 0.1, 0.084, 0.34, C.hull, 0, C.white);
    for (let i = 0; i < 18; i++) town.box(x - 0.005 + (i % 2) * 0.016, 0.034, QUAY - 0.14 + Math.floor(i / 2) * 0.034, 0.012, 0.009 + 0.009 * Math.floor(rnd() * 2.6), 0.028, i % 5 === 1 ? C.sea : i % 5 === 3 ? C.sign : C.steel);
    for (const dz of [-0.1, 0.01, 0.12]) {
      const z = QUAY + dz, a = x + 0.045, b = x + 0.074, t = 0.0022;
      for (const s of [-0.014, 0.014]) for (const q of [a, b]) town.tube([[q, 0.03, z + s], [q, 0.105, z + s]], t, C.sea, 4);
      town.tube([[a - 0.03, 0.1, z], [b + 0.085, 0.1, z]], t * 1.5, C.sea, 4); town.tube([[b, 0.13, z], [b + 0.075, 0.102, z]], t * 0.7, C.sea, 3); town.tube([[b, 0.13, z], [a - 0.02, 0.102, z]], t * 0.7, C.sea, 3); town.tube([[b, 0.1, z], [b, 0.13, z]], t, C.sea, 4);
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
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) cargo.box(-0.1 + i * 0.038, 0.03, -0.026 + j * 0.026, 0.034, 0.012 + 0.011 * Math.floor(rnd() * 2.7), 0.023, [C.white, C.sea, C.steel, C.white, C.cyan][Math.floor(rnd() * 5)]);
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
  const car = solid(); car.box(0, 0.002, 0, 0.026, 0.008, 0.007, C.sea, 3, C.white);

  const cone = [];                                   // the ROV's lamp
  { const n = 24, L = 0.42; for (let i = 0; i < n; i++) { const p = [i, i + 1].map((k) => { const g = (k / n) * 6.2832; return [L, -0.13 + Math.sin(g) * 0.085, 0.02 + Math.cos(g) * 0.085]; }); cone.push(0.05, 0.004, 0, 1, ...p[0], 0, ...p[1], 0); } }

  /* ── 4 Shaders ────────────────────────────────────────────────────────── */
  const HEAD = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2DShadow;
  uniform mat4 uM, uS; uniform float uNight, uTime, uIn; uniform vec3 uPage, uEye; uniform vec4 uDim;
  uniform vec4 uForm[2]; uniform vec4 uKind;                                                  // SeabedAI's shapes: x, z, radius, height; their kinds
  const vec3 L = vec3(-.60,.72,.35);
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
  const FRAG = `uniform sampler2DShadow uShadow;
  float lit(vec3 p){                                                                          // 0 in the shade, 1 in the light
    vec3 s = (uS*vec4(p,1.)).xyz*.5+.5; if (s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.; float a = 0.;
    for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++) a += texture(uShadow, vec3(s.xy+vec2(i,j)*.00062, s.z-.0011)); return mix(1., a/9., smoothstep(1.1,2.2,uIn)); }
  float lin(float v, float w){ float f = max(fwidth(v),1e-5); return (1.-smoothstep(w*.5,w*.5+1.,abs(fract(v-.5)-.5)/f))*smoothstep(1.1,.35,f); }   // a hairline at every whole number of v
  vec3 step_(vec3 c, float d){ return mix(c, mix(vec3(dot(c,vec3(.3,.59,.11))), uPage, .72), d*.82); }                                             // step back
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
    for (const [k, v] of [['uMap', 0], ['uCrowd', 1], ['uSonar', 2], ['uWeb', 3], ['uShadow', 4]]) if (at[k]) gl.uniform1i(at[k], v);
    return { p, at };
  };

  const pGround = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 vP, vN; out float vB, vH;
  void main(){
    vec3 q = p; vN = n; vB = 0.; vH = p.y;
    if (p.y < -.1) { float e = .008, h = lift(p.xz); q.y += h; vB = h; vN = normalize(n + vec3(lift(p.xz-vec2(e,0.))-lift(p.xz+vec2(e,0.)), 0., lift(p.xz-vec2(0.,e))-lift(p.xz+vec2(0.,e)))/(2.*e)); }
    vP = q; gl_Position = uM*vec4(q,1.); }`, `
  in vec3 vP, vN; in float vB, vH; out vec4 o; uniform sampler2D uMap, uCrowd, uWeb;
  void main(){
    vec3 n = normalize(vN); float dif = max(dot(n,normalize(L)),0.), h = vH; vec3 col; float dim;
    if (h > -.004) {                                                                            // ARAH: the land
      vec2 uv = vec2((vP.x+${X})/${(LAND_X + X).toFixed(3)}, (vP.z+${Z})/${(2 * Z).toFixed(2)}); vec3 t = texture(uMap, uv).rgb; float crowd = texture(uCrowd, uv).r;
      vec3 land = mix(vec3(.862,.904,.948), vec3(.058,.135,.215), uNight), road = mix(vec3(.985,.992,1.), vec3(.115,.225,.335), uNight), water = mix(vec3(.72,.875,.965), vec3(.03,.21,.40), uNight), ink = mix(vec3(0.,.2,.56), vec3(.80,.90,1.), uNight);
      float hill = smoothstep(.05,.16,h); land = mix(land, mix(vec3(.965,.98,.995), vec3(.10,.20,.30), uNight), hill);
      col = mix(land, road, t.b); col = mix(col, water, t.g*step(h,.06));
      col = mix(col, ink, t.r*mix(.42,.34,uNight)*(1.-hill*.55));
      col = mix(col, ink, max(lin(h*34.,1.)*.2, lin(h*6.8,1.)*.36)*smoothstep(.055,.09,h));      // contours on the hills
      float light = mix(.45, 1., smoothstep(.2,.82,dif))*mix(.60,1.,lit(vP+n*.002));
      col *= mix(mix(vec3(.60,.70,.86), vec3(.42,.5,.62), uNight), vec3(1.03), light);
      col *= 1. - crowd*mix(.24,.34,uNight)*(1.-t.g)*smoothstep(.4,1.6,uIn);
      col = mix(col, mix(vec3(1.), vec3(.25,.45,.62), uNight), 1.-smoothstep(-.002,.007,h));     // the beach
      dim = uDim.x;
    } else {                                                                                     // SeabedAI: the seabed, always at night
      float d = -h, open = smoothstep(${(CUT - 0.02).toFixed(2)},${(CUT + 0.02).toFixed(2)},vP.z);
      vec3 shal = vec3(.32,.70,.88), mid = vec3(.035,.33,.51), deep = vec3(.012,.155,.265);
      col = d < .16 ? mix(shal, mid, smoothstep(.0,.16,d)) : mix(mid, deep, smoothstep(.16,.56,d));
      float up = clamp(vB*11.,0.,1.); dif = smoothstep(.35,1.05,dif);
      col *= mix(.62,1.28,dif); col += vec3(0.,.17,.24)*up*mix(.5,1.25,dif);
      vec2 p = vP.xz; float r = (p.y + .042*sin(p.x*3.1+p.y*2.3) + .026*sin(p.x*7.3-p.y*4.1+1.3) + .010*sin(p.x*17.+p.y*9.))/.038;
      float a = texture(uWeb, p/.62+vec2(.017,.011)*uTime).r, b = texture(uWeb, p/.55+vec2(.37,.21)+vec2(-.013,.015)*uTime).r, sun = a*b*3.4;
      float seen = smoothstep(.035,.12,d)*smoothstep(0.,.25,uIn*1.3-(p.x+.2)), fine = lin(r,.75), extra = lin(r*2.,.6)*up;
      col += vec3(.0,.16,.22)*sun*.22*seen;
      col = mix(col, vec3(.72,.90,.98), (fine*(.27+.25*up)+extra*.22)*seen);
      sun = smoothstep(.12,1.5,sun); col += vec3(.0,.80,1.)*(fine*(sun*.95+up*.42)+extra*(sun*.35+up*.12))*seen;
      col = mix(col, mix(vec3(.16,.48,.66), vec3(.02,.16,.27), smoothstep(0.,.5,d)), (1.-open)*.45);
      col *= 1.-.3*open*bell(vP.z-${CUT.toFixed(2)},.035);                                       // the foot of the water
      dim = uDim.z*open + (1.-open)*uDim.y;
    }
    o = vec4(step_(col,dim),1.);
  }`);

  // Smart GeoRisk's relief lines on the cut face. level: how deep a line lies before the ground was folded and broken.
  // The same sum is in rock() below, for the lights and the links.
  const pSides = program(`
  layout(location=0) in vec4 q; layout(location=1) in float s; out vec3 vP; out float vH, vR;
  void main(){ vP = vec3(q.x, q.w > .5 ? q.z : ${FLOOR.toFixed(2)}, q.y); vH = q.z; vR = s; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in float vH, vR; out vec4 o; uniform vec4 uRun[3], uRise[3];
  float fold(float u){ return .15*bell(u+.92,.40) + .11*bell(u-1.02,.36) + .042*sin(u*2.3+.7) + .016*sin(u*5.9+1.9) + .008*sin(u*12.7); }
  float throwOf(float u, float y){ return (u > -.30+(y+.6)*.42 ? .062 : 0.) + (u > .56-(y+.6)*.34 ? -.05 : 0.) + (u > 2.35+(y+.6)*.3 ? .06 : 0.); }
  void main(){
    float right = vR, u = vR > .5 ? ${X}+(${Z}-vP.z) : vP.x, y = vP.y, below = vH-y;
    float f = fold(u), t = throwOf(u,y), l = y; for (int i=0;i<4;i++) l = y - f*(.45+.75*smoothstep(0.,-.75,l)) - t;
    float d = max(-l,0.), n = 27.*log(1.+2.1*d+.06), g = fract(n), k = floor(n);
    float slope = (fold(u+.03)-fold(u-.03))/.06;
    vec3 col = mix(vec3(.205,.128,.088), vec3(.075,.046,.032), smoothstep(.0,.85,d));             // chocolate, darker with depth
    col *= .86 + .3*hash(vec2(k,3.)) ; col *= mix(1.16,.80,g);                                     // each bed a little different, and lit from above
    col += vec3(.004,.075,.17)*(bell(u+.92,.62)*bell(y+.5,.42)*1.15 + bell(u-1.05,.5)*bell(y+.8,.3)*.7);   // the blue light behind the relief
    float in_ = smoothstep(0.,.5,uIn*1.7-(u+1.7)*.8), a = mix(.15,.40,smoothstep(.05,.95,d))*(.55+1.05*clamp(-slope*1.6+.35,0.,1.));
    float ln = lin(n,.8); col = mix(col, vec3(.93,.90,.87), ln*a*in_*step(.03,below));
    float ff = 1e3; { float a1 = u+.30-(y+.6)*.42, a2 = u-.56+(y+.6)*.34, a3 = u-2.35-(y+.6)*.3; ff = min(min(abs(a1)/fwidth(a1),abs(a2)/fwidth(a2)),abs(a3)/fwidth(a3)); }
    for (int i=0;i<3;i++) {                                                                        // a light on its line: x = level, y = head, z = length, w = strength
      vec4 r = uRun[i]; if (r.w <= 0.) continue; float e = abs(n-r.x)/max(fwidth(n),1e-5), b = r.y-u;
      float tail = b < 0. ? 0. : pow(clamp(1.-b/max(r.z,.001),0.,1.),1.6), wake = b < 0. ? 0. : exp(-b*1.5)*.32;
      float w = (1.-right)*r.w*step(.03,below), halo = exp(-e*e*.012)*(b < 0. ? exp(-pow(b/max(fwidth(u),1e-5),2.)*.012) : tail);
      col += vec3(0.,.80,1.)*w*((1.-smoothstep(.4,1.9,e))*(tail+wake) + halo*.32);
      vec4 v = uRise[i]; if (v.w <= 0.) continue;                                                  // and its way up: x, from y, to y, strength
      float ux = abs(u-v.x)/max(fwidth(u),1e-5), on = step(v.y,y)*step(y,v.z), fade = mix(.25,1.,clamp((y-v.y)/max(v.z-v.y,.001),0.,1.));
      col += vec3(0.,.80,1.)*(1.-right)*v.w*on*((1.-smoothstep(.3,1.5,ux))*fade + exp(-ux*ux*.02)*.22*fade);
      vec2 dd = vec2(u-v.x, y-v.y); float q = length(dd)/max(fwidth(u),1e-5); col += vec3(0.,.80,1.)*(1.-right)*v.w*((1.-smoothstep(2.6,4.,q)) + exp(-q*q*.008)*.4);
    }
    col = mix(col, vec3(.026,.015,.011), (1.-smoothstep(.9,2.8,ff))*.94);                          // the faults
    col *= right > .5 ? .74 : 1.;
    float dim = uDim.w;
    if (vH > -.004) {                                                                              // the edge of the land
      float cap = 1.-smoothstep(.030,.030+fwidth(y),below); vec3 c = mix(vec3(.80,.86,.92), vec3(.14,.26,.38), uNight)*mix(1.,.9,smoothstep(0.,.03,below));
      col = mix(col, c, cap); dim = mix(dim, uDim.x, cap);
    } else {                                                                                       // the edge of the seabed
      float cap = 1.-smoothstep(.022,.022+fwidth(y),below), rim = 1.-smoothstep(.6,1.8,below/max(fwidth(below),1e-5)); vec3 c = mix(vec3(.05,.42,.62), vec3(.02,.22,.36), smoothstep(.05,.5,-vH));
      c *= right > .5 ? .8 : 1.; col = mix(col, c, cap); col = mix(col, vec3(.35,.86,1.), rim*.75); dim = mix(dim, right > .5 && vP.z < ${CUT} ? uDim.y : uDim.z, cap);
    }
    o = vec4(step_(col,dim),1.);
  }`);

  const pSea = program(`
  layout(location=0) in vec3 p; out vec3 vP; out float vD;
  void main(){ vD = -p.y; vP = vec3(p.x, 0., p.z); gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in float vD; out vec4 o; uniform sampler2D uSonar; uniform vec4 uPing, uHulls[3];
  void main(){
    if (vD < .004 || vP.z > ${CUT}) discard;
    vec2 uv = vec2((vP.x-(${(X - SEA_W).toFixed(3)}))/${SEA_W.toFixed(3)}, (vP.z+${Z})/${SEA_D.toFixed(3)}); vec2 c = texture(uSonar, uv).rg;
    float t = uTime, off = smoothstep(.0,.5,vD);
    vec3 col = mix(mix(vec3(.80,.925,.972), vec3(.615,.832,.955), off), mix(vec3(.055,.235,.37), vec3(.028,.135,.235), off), uNight);
    float w = sin(vP.x*46.+t*.9+sin(vP.z*21.+t*.6)*2.2)*sin(vP.z*63.-t*.8+sin(vP.x*17.)*1.8);
    col += mix(.035,.022,uNight)*smoothstep(.45,1.,w);
    vec3 v = normalize(uEye-vP); col = mix(col, mix(vec3(.93,.98,1.), vec3(.10,.30,.46), uNight), .34*smoothstep(-.1,-1.05,vP.z));   // the far water takes the light of the sky
    float from = length(vP.xz-vec2(${SHIP.x.toFixed(3)},${SHIP.z.toFixed(3)})), in_ = smoothstep(0.,.18,uIn*1.05-from-.1), edge = smoothstep(.004,.07,vD);   // one sweep reveals the contours
    col = mix(col, mix(vec3(.01,.42,.89), vec3(.31,.64,1.), uNight), c.r*mix(.46,.52,uNight)*in_*edge);
    col = mix(col, mix(vec3(0.,.2,.56), vec3(0.,.80,1.), uNight), c.g*mix(.66,.80,uNight)*in_*edge);
    float px = max(fwidth(vP.x),1e-5)*1.3;
    float sweep = (1.-smoothstep(.8,2.2,abs(from-uIn*1.05+.1)/px))*smoothstep(1.7,.4,uIn);
    float q = length(vP.xz-uPing.xy), ring = 1.-smoothstep(.7,2.,abs(q-uPing.z*.46)/px), pulse = 1.-smoothstep(uPing.z*.11,uPing.z*.11+px*2.,q);
    vec3 sig = mix(vec3(.0,.42,.80), vec3(0.,.80,1.), uNight), aqua = mix(vec3(.0,.63,.56), vec3(.27,.84,.77), uNight);
    col = mix(col, sig, max(sweep*.8, ring*uPing.w*(1.-uPing.z)*.95)); col = mix(col, aqua, pulse*uPing.w*(1.-uPing.z)*.5);
    for (int i=0;i<3;i++) { vec2 d = vP.xz-uHulls[i].xy; float s = sin(uHulls[i].z), k = cos(uHulls[i].z); d = vec2(k*d.x-s*d.y, s*d.x+k*d.y)/uHulls[i].w; col *= 1.-.34*exp(-(d.x*d.x*34.+d.y*d.y*420.)); }
    float a = mix(.92,.97,off), foam = (1.-smoothstep(.006,.02,vD)); col = mix(col, vec3(1.), foam*mix(.9,.45,uNight)); a = mix(a,1.,foam);
    col = step_(col,uDim.y); o = vec4(col*a,a);
  }`);
  const pGlass = program(`
  layout(location=0) in vec4 q; layout(location=1) in float s; out vec3 vP; out float vH, vR;
  void main(){ vP = vec3(q.x, q.w > .5 ? 0. : q.z, q.y); vH = q.z; vR = s; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in float vH, vR; out vec4 o;
  void main(){
    if (vH > -.004) discard;
    float d = -vP.y, u = vR > .5 ? vP.z : vP.x;
    vec3 top = mix(vec3(.60,.86,.96), vec3(.06,.33,.50), uNight), mid = mix(vec3(.13,.55,.78), vec3(.03,.22,.36), uNight), deep = vec3(.015,.19,.32);
    vec3 col = d < .2 ? mix(top, mid, smoothstep(0.,.2,d)) : mix(mid, deep, smoothstep(.2,.52,d));
    float ray = .5+.5*sin((u+d*.35)*17.+sin(u*6.+uTime*.22)*2.4+uTime*.12), ray2 = .5+.5*sin((u+d*.35)*41.-uTime*.17+sin(u*9.)*2.);
    col += vec3(.10,.20,.22)*pow(ray,3.)*pow(ray2,1.5)*(1.-smoothstep(0.,.42,d))*.9;                 // light from the surface
    col *= vR > .5 ? .80 : 1.;
    float a = mix(.60,.86,smoothstep(.02,.45,d)), rim = 1.-smoothstep(.5,1.9,d/max(fwidth(d),1e-5)); if (vR > .5) a = mix(a,1.,.55);
    vec2 g = floor(vec2(u,d+uTime*.006)*vec2(34.)); float fl = hash(g); vec2 s = fract(vec2(u,d+uTime*.006)*34.)-.5-(vec2(hash(g+3.),hash(g+7.))-.5)*.7;
    col += vec3(.7,.9,1.)*.5*step(.82,fl)*(1.-smoothstep(.03,.085,length(s)));                       // marine snow
    col = mix(col, vec3(1.), rim*mix(.95,.55,uNight)); a = mix(a,1.,rim*.9);
    float side = vR > .5 ? 0. : 1.-smoothstep(.4,1.6,(${X.toFixed(3)}-vP.x)/max(fwidth(vP.x),1e-5)); col = mix(col, vec3(.8,.95,1.), side*.45);
    col = step_(col,uDim.y); o = vec4(col*a,a);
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
    if (k > 2.5) { if (uNight > .5 && c.b > .8 && c.r < .1) c = vec3(0.,.78,1.); }
    else if (k > 1.5) c = mix(mix(vec3(.55,.68,.83), vec3(.80,.88,.95), l), mix(vec3(.09,.20,.30), vec3(.17,.34,.47), l), uNight);
    else if (k > .5) {                                                                              // ARAH's buildings: paper white by day, dark with drawn edges at night
      bool pitch = c.r < .1; float up = smoothstep(.5,.9,n.y), foot = smoothstep(0.,.016,vL.y);
      vec3 day = mix(vec3(.70,.785,.895), vec3(1.), smoothstep(.02,.70,l)), night = mix(vec3(.055,.125,.195), vec3(.155,.285,.40), smoothstep(.02,.85,l));
      day *= mix(.86,1.,foot); c = pitch ? mix(vec3(.55,.80,.96), vec3(.02,.40,.62), uNight) : mix(day, night, uNight);
      c = mix(c, mix(vec3(0.,.2,.56), vec3(.78,.90,1.), uNight), edge*mix(.17,.34,uNight));
      if (up < .5 && !pitch) { vec2 g = vec2((vL.x+vL.z)*210., vL.y*150.); vec2 f = fract(g); float win = step(.3,f.x)*step(.42,f.y)*step(.022,vL.y), on = hash(floor(g)+floor(vP.xz*30.));
        c = mix(c, mix(vec3(.45,.60,.80), vec3(.12,.74,.96), uNight), win*mix(.20, step(.62,on)*.85, uNight)*smoothstep(1.2,.5,max(fwidth(g.x),fwidth(g.y)))); }
    } else { c *= mix(vec3(.55,.63,.76), vec3(1.05), l); c = mix(c, c*vec3(.62,.72,.86), uNight*.75); c = mix(c, c*.6, edge*.35); }
    float under = smoothstep(0.,-.35,vP.y); c = mix(c, c*vec3(.45,.78,.95)+vec3(0.,.05,.09), under*.7);
    float dim = uPart < .5 ? uDim.x : uDim.y; o = vec4(step_(c,dim),1.);
  }`);
  const pLight = program(`
  layout(location=0) in vec4 p; out float vA; uniform vec4 uAt;
  void main(){ vA = p.w; gl_Position = uM*vec4(p.xyz+uAt.xyz,1.); }`, `
  in float vA; out vec4 o; uniform float uA; void main(){ float a = vA*vA*uA*(1.-uDim.y); o = vec4(vec3(.85,1.,.98)*a,a*.6); }`);
  const pRoute = program(`
  layout(location=0) in vec4 p; out float vS; void main(){ vS = p.w; gl_Position = uM*vec4(p.xyz,1.); }`, `
  in float vS; out vec4 o; uniform vec4 uRoute; uniform float uA;                                      // drawn to, arrow at, strength of the line, of the trail
  void main(){
    if (vS > uRoute.x) discard; float b = uRoute.y-vS, tail = b < 0. ? 0. : pow(clamp(1.-b/.22,0.,1.),1.5);
    vec3 c = mix(vec3(.01,.42,.89), vec3(0.,.78,1.), uNight); c = mix(c, vec3(1.), tail*.25*uRoute.w);
    float a = max(uRoute.z*.92, tail*uRoute.w)*uA*(1.-uDim.x*.8); o = vec4(c*a,a); }`);
  const pDots = program(`
  layout(location=0) in vec4 p; uniform float uSize; out float vA; void main(){ gl_Position = uM*vec4(p.xyz,1.); gl_PointSize = uSize; vA = p.w; }`, `
  in float vA; out vec4 o; void main(){ float r = length(gl_PointCoord-.5); float a = (1.-smoothstep(.32,.5,r))*vA*(1.-uDim.x*.85)*smoothstep(1.4,2.4,uIn); o = vec4(mix(vec3(0.,.24,.66), vec3(.86,.96,1.), uNight)*a,a); }`);
  const pFloor = program(`
  layout(location=0) in vec2 p; out vec2 vP; void main(){ vP = p; gl_Position = uM*vec4(p.x,${(FLOOR - 0.03).toFixed(2)},p.y,1.); }`, `
  in vec2 vP; out vec4 o; void main(){ vec2 d = max(abs(vP)-vec2(${X},${Z})+.10,0.); float a = exp(-length(d)*6.5)*mix(.34,.5,uNight)*(1.-smoothstep(.45,.7,length(d))); o = vec4(mix(vec3(.05,.16,.30), vec3(0.,.02,.05), uNight)*a,a); }`);
  const pShadow = program(`layout(location=0) in vec3 p; uniform vec4 uAt; void main(){ float s = sin(uAt.w), k = cos(uAt.w); gl_Position = uS*vec4(mat3(k,0.,-s, 0.,1.,0., s,0.,k)*p+uAt.xyz,1.); }`, `out vec4 o; void main(){ o = vec4(1.); }`);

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
  const [mTown, mSea, mShip, mCargo, mRov, mTether, mArrow, mCar] = [town, sea, ship, cargo, rov, tether, arrow, car].map((s) => mesh(s.v, SOLID));
  const mRoute = mesh(route, [4]), mCone = mesh(cone, [4]), e = 0.75, mFloor = mesh([-X - e, Z + e, X + e, Z + e, X + e, -Z - e, -X - e, Z + e, X + e, -Z - e, -X - e, -Z - e], [2]);

  /* The shade, once: the block seen from the sun */
  const SUN = new Float32Array(16);
  {
    const l = Math.hypot(-0.6, 0.72, 0.35), f = [-0.6 / l, 0.72 / l, 0.35 / l], sl = Math.hypot(f[2], f[0]), s = [f[2] / sl, 0, -f[0] / sl], u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    const w = 1.95, h = 1.65, d = 2.6; SUN.set([s[0] / w, u[0] / h, -f[0] / d, 0, s[1] / w, u[1] / h, -f[1] / d, 0, s[2] / w, u[2] / h, -f[2] / d, 0, 0, 0, 0, 1]);
  }
  const FLEET = [{ m: mShip, ...SHIP, k: 1 }, { m: mCargo, x: 0.9, z: -0.9, turn: -0.1, k: 1.15 }, { m: mCargo, x: coast(QUAY) + 0.152, z: QUAY + 0.03, turn: Math.PI / 2 - 0.02, k: 1.15 }];
  {
    const N = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)), t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindTexture(gl.TEXTURE_2D, null);                                     // not read while it is being drawn
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, N, N); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(pShadow.p); gl.uniformMatrix4fv(pShadow.at.uS, false, SUN); gl.uniform4f(pShadow.at.uAt, 0, 0, 0, 0);
    [mGround, mTown, mSea].forEach((m) => draw(m)); FLEET.forEach((s) => { gl.uniform4f(pShadow.at.uAt, s.x, 0, s.z, s.turn); draw(s.m); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t);
  }

  /* ── 5 The view ───────────────────────────────────────────────────────────
     yaw, pitch   where the camera stands, in degrees
     at           the point it looks at;  fit: how much of the world, in units, fills the picture */
  const VIEW = { yaw: 30, pitch: 31, at: [0.03, -0.40, 0], fit: 2.24 };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  /* box: where the picture goes in a w × h canvas, as {cx, cy, w, h} in pixels */
  function camera(v, w, h, box) {
    const tan = Math.tan((9.5 * Math.PI) / 180), dist = (v.fit * h) / (Math.min(box.w, box.h * 1.34) * tan);
    const y = (v.yaw * Math.PI) / 180, p = (v.pitch * Math.PI) / 180, f = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
    const eye = v.at.map((q, i) => q + f[i] * dist), s = [Math.cos(y), 0, -Math.sin(y)], u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    const dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const view = [s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, dot(s), dot(u), dot(f), 1];
    const near = Math.max(0.1, dist - 3.4), far = dist + 5, ox = (box.cx / w) * 2 - 1, oy = 1 - (box.cy / h) * 2;
    return { eye, M: mul([h / w / tan, 0, 0, 0, 0, 1 / tan, 0, 0, -ox, -oy, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], view) };
  }

  /* ── 6 What moves ─────────────────────────────────────────────────────────
     Each keeps the rhythm of its login page. S is the state of one moment. */
  const S = { dim: [0, 0, 0, 0], want: [0, 0, 0, 0] };

  // ARAH: traffic both ways on the main roads, each keeping left; the train; and the route, plotted, driven, then again
  const traffic = [], TRAFFIC = plan.traffic.map(({ p, n, w }) => ({ l: measure(p.map(toWorld)), n, w: w / 1000 }));
  for (const { l, n, w } of TRAFFIC) for (let i = 0; i < n * 2; i++) traffic.push({ l, d: rnd() * l.total, dir: i % 2 ? -1 : 1, v: 0.022 + rnd() * 0.02, side: w });
  const dots = new Float32Array(traffic.length * 4), mDots = mesh(dots, [4], null, gl.DYNAMIC_DRAW);
  function moveTraffic(dt) {
    traffic.forEach((c, i) => {
      c.d = (c.d + c.dir * c.v * dt + c.l.total) % c.l.total;
      const p = along(c.l, c.d), x = p.x + p.uz * c.dir * c.side, z = p.z - p.ux * c.dir * c.side, ok = onLand([x, z], 0.01);
      dots.set([x, ok ? height(x, z) + (c.side > 0.008 ? 0.024 : 0.014) : -9, z, ok ? 0.9 : 0], i * 4);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, mDots.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots);
  }
  const RAIL = measure(plan.rail.map(toWorld));
  function routeAt(t) {                              // seconds: 1.6 to plot, 6.4 to drive, a pause at the end
    const u = t % 11, driven = inOut((u - 2) / 6.4), out = 1 - smooth(9.6, 10.8, u);
    return { to: inOut(u / 1.6), at: driven, line: (1 - 0.35 * smooth(2, 5, u)) * out, trail: smooth(2, 2.3, u) * (1 - smooth(8.4, 9.2, u)), arrow: smooth(1.7, 2, u) * (1 - smooth(8.3, 8.7, u)) };
  }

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

  // Smart GeoRisk: a light runs in along a line of the relief, slows to a stop, climbs to the seabed, and what will
  // stand there draws itself (six of the login page's structures; see BUILDS in scene-sgr.js). rock(): where line n lies at x
  const fold = (u) => 0.15 * bell(u + 0.92, 0.4) + 0.11 * bell(u - 1.02, 0.36) + 0.042 * Math.sin(u * 2.3 + 0.7) + 0.016 * Math.sin(u * 5.9 + 1.9) + 0.008 * Math.sin(u * 12.7);
  const thrown = (u, y) => (u > -0.3 + (y + 0.6) * 0.42 ? 0.062 : 0) + (u > 0.56 - (y + 0.6) * 0.34 ? -0.05 : 0);
  function rock(n, u) { const l = -(Math.exp(n / 27) - 1.06) / 2.1, f = l + fold(u) * (0.45 + 0.75 * smooth(0, -0.75, l)); let y = f; for (let i = 0; i < 3; i++) y = f + thrown(u, y); return y; }
  const BUILDS = [
    'M-9 0L-6-18M9 0L6-18M-8.2-5L6.8-13M8.2-5L-6.8-13M-11-18H11M-9-18V-23H5V-18M7-18L8.5-32L10-18M7.6-24H9.4M-9-23L-16-28',
    'M-3 0H3M0 0V-30M0-30V-42M0-30L10.4-24M0-30L-10.4-24M-1.4-30A1.4 1.4 0 1 0 1.4-30A1.4 1.4 0 1 0-1.4-30',
    'M-12 0V-38M12 0V-38M-16-20H16L13-26H-13ZM-5-26L-2-39L1-26M-4-30.5H0M7-26V-29H15',
    'M-10 0H10M-8 0V-4H8V0M-3-4V-16H3V-4M-3-8H-8M-8-10V-6M3-12H8M8-14V-10M-4-16H4M-2-16V-19H2V-16',
    'M-11 0L0-26L11 0M3 0L0-26M-6.3-11.5H6.3M-3-26H3V-30H-3ZM0-30V7',
    'M-24-1.5H24M-24 1.5H24M-6-1.5V-8H6V-1.5M0-8V-10M-3-13A3 3 0 1 0 3-13A3 3 0 1 0-3-13',
  ];
  const SITES = [0.36, 1.44, 0.62, 1.16, 0.46, 1.5, 0.74], RUN = 2.9, CLIMB = 0.7, STAND = 3.2, EVERY = 3.6, SPAN = RUN + CLIMB + STAND;
  const svg = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
  const buildLayer = svg('svg', { class: 'block-builds', 'aria-hidden': 'true' }), builds = [0, 1, 2].map(() => buildLayer.appendChild(svg('path', { pathLength: 1 })));
  function runsAt(t) {
    const run = [], rise = [], stand = [];
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(t / EVERY) - k, u = t - i * EVERY;
      if (i < 0 || u > SPAN) { run.push(0, 0, 0, 0); rise.push(0, 0, 0, 0); stand.push(null); continue; }
      const site = SITES[i % SITES.length], n = [24, 27, 22, 25, 28, 23, 26][i % 7], top = height(site, Z) - 0.004, y = rock(n, site);
      const head = lerp(-X - 0.1, site, 1 - (1 - clamp(u / RUN)) ** 2.2), gone = 1 - smooth(SPAN - 0.7, SPAN, u), len = 0.8 * (1 - inOut((u - RUN * 0.8) / (RUN * 0.4)));
      run.push(n, head, Math.max(len, 0.001), smooth(0, 0.4, u) * (1 - smooth(RUN + CLIMB, SPAN - 0.6, u)));
      rise.push(site, y, lerp(y, top, inOut((u - RUN * 0.86) / CLIMB)), smooth(RUN * 0.82, RUN * 0.9, u) * gone);
      stand.push({ x: site, y: top, d: BUILDS[i % BUILDS.length], drawn: 1 - (1 - clamp((u - RUN * 0.86 - CLIMB) / 1.1)) ** 3, a: gone });
    }
    return { run, rise, stand };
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
  marks.forEach(({ el, i }) => {
    const only = (on) => { S.want = S.want.map((_, k) => (on && k !== i ? 1 : 0)); dirty = true; };
    el.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') only(true); }); el.addEventListener('pointerleave', () => only(el.matches(':focus-visible')));
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) only(true); }); el.addEventListener('blur', () => only(false));
  });

  /* ── 7 The loop ───────────────────────────────────────────────────────── */
  let quality = 2, dirty = true, pointer = 0, lean = 0, place = null, seen = { stage: false, shot: false }, last = 0, clock = 0, slow = 0, parity = 0;
  function render(v, w, h, box, t) {
    const dpr = Math.min(devicePixelRatio || 1, quality, Math.sqrt(7.5e6 / (w * h))), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const { M, eye } = camera(v, w, h, box), night = root.dataset.colorMode === 'dark' ? 1 : 0, page = night ? [0.063, 0.145, 0.227] : [0.957, 0.973, 0.98];
    const { forms, kinds } = formsAt(t), runs = runsAt(t), r = routeAt(t);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const use = (g) => {
      gl.useProgram(g.p); const { at } = g, f = (k, x) => { if (at[k]) gl.uniform1f(at[k], x); };
      gl.uniformMatrix4fv(at.uM, false, M); if (at.uS) gl.uniformMatrix4fv(at.uS, false, SUN);
      f('uNight', night); f('uTime', t); f('uIn', still ? 99 : clock); f('uGrow', 0); f('uPart', 0); f('uA', 1); f('uSize', 3.1 * dpr * clamp(box.w / 860, 0.75, 1.3));
      if (at.uPage) gl.uniform3fv(at.uPage, page); if (at.uEye) gl.uniform3fv(at.uEye, eye); if (at.uDim) gl.uniform4fv(at.uDim, S.dim);
      if (at.uForm) gl.uniform4fv(at.uForm, forms); if (at.uKind) gl.uniform4fv(at.uKind, kinds);
      return at;
    };
    let at = use(pFloor); gl.depthMask(false); draw(mFloor); gl.depthMask(true);
    use(pGround); draw(mGround);
    at = use(pSides); gl.uniform4fv(at.uRun, runs.run); gl.uniform4fv(at.uRise, runs.rise); draw(mSides);
    at = use(pSolid); const put = (m, x = 0, y = 0, z = 0, turn = 0) => { gl.uniform4f(at.uAt, x, y, z, turn); draw(m); };
    gl.uniform1f(at.uGrow, 1); put(mTown); gl.uniform1f(at.uGrow, 0);
    const len = 0.13, trip = (t * 0.085) % (2 * (RAIL.total + len)), d0 = trip > RAIL.total + len ? 2 * (RAIL.total + len) - trip : trip;
    for (let i = 0; i < 4; i++) { const p = along(RAIL, d0 - i * 0.03), d = d0 - i * 0.03; if (d > 0 && d < RAIL.total && onLand([p.x, p.z], 0.02)) put(mCar, p.x, height(p.x, p.z) + 0.012, p.z, Math.atan2(-p.uz, p.ux)); }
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

    // The links and the structures, on top
    const to = (p) => { const q = [0, 1, 3].map((k) => M[k] * p[0] + M[4 + k] * p[1] + M[8 + k] * p[2] + M[12 + k]); return [((q[0] / q[2] + 1) / 2) * w, ((1 - q[1] / q[2]) / 2) * h]; };
    const k = clamp(box.w / 860, 0.5, 1.35);
    for (const m of marks) { const [x, y] = to(m.at(forms)); m.el.style.setProperty('--at-x', `${x.toFixed(1)}px`); m.el.style.setProperty('--at-y', `${y.toFixed(1)}px`); m.el.style.setProperty('--stem', `${(m.stem * k).toFixed(1)}px`); }
    runs.stand.forEach((b, i) => {
      const el = builds[i]; if (!b || b.drawn <= 0) { el.style.opacity = 0; return; }
      const [x, y] = to([b.x, b.y, Z]); if (el.dataset.d !== b.d) { el.setAttribute('d', b.d); el.dataset.d = b.d; }
      el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1.25 * k).toFixed(3)})`); el.style.strokeDashoffset = (1 - b.drawn).toFixed(3); el.style.opacity = (b.a * (1 - 0.8 * S.dim[3])).toFixed(3);
    });
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    const now = wide.matches ? stage : shot;
    if (document.hidden || !seen[now === stage ? 'stage' : 'shot'] || (still && !dirty)) { last = 0; return; }
    const gap = last ? ms - last : 16; last = ms;
    if (place !== now) { place = now; now.append(canvas, buildLayer, marksBox); }
    const w = now.clientWidth, h = now.clientHeight; if (!w || !h) return;
    // On a slow machine: fewer pixels first, then half the frames
    slow = gap < 200 ? slow * 0.95 + gap * 0.05 : slow; if (slow > 26 && quality > 1 && clock > 3) { quality = Math.max(1, quality - 0.25); slow = 16; }
    if (quality <= 1 && slow > 30 && !dirty && parity++ % 2) return;
    const dt = Math.min(0.05, gap / 1000); if (!still) clock += dt;
    lean = still ? 0 : lerp(lean, pointer, 0.05); S.dim = S.dim.map((d, i) => (still ? S.want[i] : lerp(d, S.want[i], 1 - Math.exp(-dt * 7))));
    moveTraffic(still ? 0 : dt);
    const t = still ? 5.6 : Math.max(0, clock - 1.6);                          // the first route starts when the town stands
    if (now === stage) {
      const text = Math.max(w * 0.36, lead.getBoundingClientRect().right - stage.getBoundingClientRect().left);   // the words have the left part
      render({ ...VIEW, yaw: VIEW.yaw + lean * 9, pitch: VIEW.pitch }, w, h, { cx: text + (w - text) / 2 + 4, cy: h * 0.485, w: w - text + 26, h: h * 0.9 }, t);
    } else render(VIEW, w, h, { cx: w / 2, cy: h * 0.475, w: w * 0.98, h: h * 0.94 }, t);
    root.classList.add('has-block'); dirty = false;
  }
  const watch = new IntersectionObserver((es) => es.forEach((en) => { seen[en.target === stage ? 'stage' : 'shot'] = en.isIntersecting; dirty = true; }), { rootMargin: '40px' });
  root.classList.add('has-block'); watch.observe(stage); watch.observe(shot);
  addEventListener('resize', () => { dirty = true; });
  addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse') pointer = ev.clientX / innerWidth - 0.5; }, { passive: true });
  window.ASH?.colorMode?.subscribe(() => { dirty = true; });
  document.fonts?.ready.then(() => { dirty = true; });
  canvas.addEventListener('webglcontextlost', () => { root.classList.remove('has-block'); shot.append(marksBox); });
  requestAnimationFrame(frame);
})();
