/* ──────────────────────────────────────────────────────────────────────────
   ASH — the home page picture: one block of ground, from the road to below the seabed

   A block model, the way geologists draw one: land with a town and its roads, the
   sea with a survey ship and an ROV, the seabed coloured by depth, and the layers
   under it on the cut sides. It is modelled and drawn here with WebGL 2; there is
   no image, no 3D file and no library.

   Two ways to show it, chosen by the width of the window:
     1024px and up   one canvas stays in view (.block-stage) while the page scrolls
                     behind it, and the scroll moves the camera: the whole block, the
                     road (ARAH), the ROV (AIROV), the seabed with the sea drained
                     (SeabedAI), the layers (Smart GeoRisk)
     below 1024px    each section has its own still view of the block (.block-shot)

   Order of the file: 1 the ground, 2 meshes, 3 shaders, 4 views, 5 labels, 6 the loop.
   Without WebGL 2 the pictures in assets/img/block-*.webp are shown instead.
   With reduced motion nothing moves by itself; the views change without a glide.

   Angular mapping
     <app-block-stage [view]>, with VIEWS as a constant and the scroll position from
     a scroll signal; <app-block-shot view="…"> for small screens.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const stage = document.querySelector('.block-stage');
  if (!stage) return;
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 64rem)');

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!gl) return;                                   // the pictures in the page stay
  const anis = gl.getExtension('EXT_texture_filter_anisotropic');

  /* ── 1 The ground ─────────────────────────────────────────────────────────
     World units: x from the land (left) out to sea, z towards the viewer, y up; the sea is at y = 0. */
  const X = 1.6, Z = 1, FLOOR = -1.2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const bell = (v, w) => Math.exp(-((v / w) ** 2));
  function rng(seed) {
    return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rnd = rng(2041);                             // the same block on every visit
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
  const fbm = (x, y) => 0.55 * noise(x, y) + 0.28 * noise(x * 2.1 + 5.3, y * 2.1 - 1.7) + 0.17 * noise(x * 4.4 - 2.9, y * 4.4 + 8.1);
  const PITS = [[0.62, -0.12, 0.075, 0.075], [0.83, 0.06, 0.055, 0.06], [0.55, 0.16, 0.04, 0.045], [0.95, -0.22, 0.045, 0.05]];   // pockmarks: x, z, radius, depth

  function height(x, z) {
    const bend = 0.34 * (noise(z * 1.5 + 4.2, 2.2) - 0.5) + 0.1 * z;
    const out = smooth(-0.95, 0.3, x + bend);                                  // the land runs out under the sea
    let y = lerp(0.13, -0.33, out);
    y = lerp(y, -0.68, smooth(0.25, 1.15, x - 0.18 * z + 0.3 * (noise(z * 1.2 + 9, 3.1) - 0.5)));   // the shelf falls to deep water
    const hills = smooth(-0.62, -1.25, x + bend * 0.6) * smooth(0.45, -0.75, z);
    y += hills * (0.16 + 0.42 * fbm(x * 2.7 + 11, z * 2.7 + 3));
    const wet = smooth(0.02, -0.18, y);
    y += wet * 0.13 * (fbm(x * 2.5 + 2, z * 2.5) - 0.5);
    const gully = -0.42 + 0.16 * Math.sin(x * 2.6 + 0.4);                      // a canyon down the slope
    y -= wet * 0.2 * bell(z - gully, 0.1 + 0.05 * x) * smooth(0.05, 0.75, x);
    for (const [px, pz, r, d] of PITS) { const q = Math.hypot(x - px, z - pz) / r; if (q < 3) y += d * (0.28 * bell(q - 1.35, 0.45) - bell(q, 0.8)); }
    return y;
  }
  const coast = (z) => { let a = -1.5, b = 0.6; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (height(m, z) > 0) a = m; else b = m; } return a; };
  const COAST = Array.from({ length: 101 }, (_, i) => coast(-1 + i / 50));
  const shore = (z) => { const f = clamp((z + 1) * 50, 0, 99.999), i = Math.floor(f); return lerp(COAST[i], COAST[i + 1], f - i); };

  /* ── 2 Meshes ─────────────────────────────────────────────────────────── */
  const NX = 260, NZ = 164;
  const ground = new Float32Array((NX + 1) * (NZ + 1) * 6), gi = new Uint16Array(NX * NZ * 6);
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
  // The four cut sides: x, z, height of the ground there, 1 at the top and 0 at the bottom, normal x and z
  const side = [];
  {
    const wall = (from, to, nx, nz, n) => {
      for (let i = 0; i < n; i++) {
        const p = [i / n, (i + 1) / n].map((t) => { const x = lerp(from[0], to[0], t), z = lerp(from[1], to[1], t); return [x, z, height(x, z)]; });
        for (const [k, top] of [[0, 1], [0, 0], [1, 1], [1, 1], [0, 0], [1, 0]]) side.push(...p[k], top, nx, nz);
      }
    };
    wall([-X, Z], [X, Z], 0, 1, NX); wall([X, Z], [X, -Z], 1, 0, NZ); wall([X, -Z], [-X, -Z], 0, -1, NX); wall([-X, -Z], [-X, Z], -1, 0, NZ);
  }

  /* Small solid things: position, normal, colour, kind (1 = a building, its windows light up at night; 0.4 = it glows at night) */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const C = { white: rgb('#FFFFFF'), sea: rgb('#026BE3'), sign: rgb('#00338F'), cyan: rgb('#00CCFF'), steel: rgb('#C9D6E2'), dark: rgb('#16283A'), rov: rgb('#FFB81C'), alert: rgb('#F0525A'), ok: rgb('#45D6C5'), rust: rgb('#8A5A3C'), wall: rgb('#F4F8FC') };
  const solid = () => {
    const v = [];
    const tri = (a, b, c, col, kind = 0) => {
      const u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
      for (const p of [a, b, c]) v.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col, kind);
    };
    const quad = (a, b, c, d, col, kind) => { tri(a, b, c, col, kind); tri(a, c, d, col, kind); };
    const prism = (pts, y0, y1, col, kind, top = col, base = pts) => {         // pts anticlockwise seen from above
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], bp = base[i], bq = base[(i + 1) % pts.length]; quad([bp[0], y0, bp[1]], [bq[0], y0, bq[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], col, kind); }
      for (let i = 1; i < pts.length - 1; i++) tri([pts[0][0], y1, pts[0][1]], [pts[i][0], y1, pts[i][1]], [pts[i + 1][0], y1, pts[i + 1][1]], top, 0);
    };
    const box = (x, y, z, w, h, d, col, kind, top) => prism([[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]], y, y + h, col, kind, top);
    const tube = (pts, r, col, n = 6) => {
      let prev = null;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.map((q, k) => q - a[k]), l = Math.hypot(...d) || 1, t = d.map((q) => q / l);
        const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const sl = Math.hypot(...s); s = s.map((q) => q / sl);
        const c = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
        const ring = Array.from({ length: n }, (_, k) => { const g = (k / n) * Math.PI * 2; return p.map((q, m) => q + r * (Math.cos(g) * s[m] + Math.sin(g) * c[m])); });
        if (prev) for (let k = 0; k < n; k++) { const m = (k + 1) % n; quad(prev[k], prev[m], ring[m], ring[k], col); }
        prev = ring;
      });
    };
    return { v, tri, quad, prism, box, tube };
  };

  /* The town: streets follow the coast. at(a, z) is a point a units inland from the shore. */
  const at = (a, z) => [shore(z) - a, z];
  const RINGS = [0.1, 0.19, 0.27, 0.35, 0.43, 0.52], CROSS = Array.from({ length: 15 }, (_, i) => -0.52 + i * 0.1);
  const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const MAJOR = [
    line(80, (t) => at(0.1, -1 + 2 * t)), line(80, (t) => at(0.43, -1 + 2 * t)),
    line(30, (t) => at(0.1 + t * 0.9, 0.18 + 0.1 * Math.sin(t * 3))), line(30, (t) => at(0.1 + t * 0.9, 0.68 - 0.08 * t)), line(30, (t) => at(0.1 + t * 0.9, -0.42 + 0.14 * Math.sin(t * 4))),
  ];
  // ARAH's route: in on the road from the hills, along the ring road, across town and down the coast road
  const ROUTE = [...line(20, (t) => { const a = lerp(0.86, 0.43, t); return at(a, 0.68 - (0.08 * (a - 0.1)) / 0.9); }), ...line(20, (t) => at(0.43, lerp(0.64, 0.28, t))), ...line(14, (t) => at(lerp(0.42, 0.1, t), 0.28)), ...line(16, (t) => at(0.1, lerp(0.27, -0.06, t)))];

  const town = solid();
  for (let c = 0; c < CROSS.length - 1; c++) for (let r = 0; r < RINGS.length - 1; r++) {
    const z0 = CROSS[c], a0 = RINGS[r], a1 = RINGS[r + 1], core = bell(z0 - 0.24, 0.3) * bell(a0 - 0.2, 0.2);
    if (rnd() > 0.55 + core) continue;
    for (const [u, w] of [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]]) {
      if (rnd() < 0.18) continue;
      const z = z0 + 0.1 * w, [x] = at(lerp(a0, a1, u), z), g = height(x, z);
      if (g < 0.012 || g > 0.3) continue;
      const h = 0.018 + rnd() * 0.026 + core * core * rnd() * 0.24;
      town.box(x, g - 0.02, z, (a1 - a0) * 0.32, h + 0.02, 0.03, C.wall, 1, C.white);
    }
  }
  { // the port: a pier with sheds and two cranes
    const z = 0.52, [x] = at(0, z);
    town.box(x + 0.06, -0.03, z, 0.34, 0.045, 0.05, C.steel, 0, C.wall);
    town.box(x + 0.03, 0.015, z, 0.07, 0.03, 0.03, C.wall, 0, C.white);
    for (const k of [0.1, 0.17]) { town.tube([[x + k, 0.01, z], [x + k, 0.1, z]], 0.004, C.sea); town.tube([[x + k - 0.03, 0.098, z], [x + k + 0.07, 0.112, z]], 0.003, C.sea); }
  }

  /* Offshore: a platform on its legs, a pipeline to the shore, a wreck */
  const sea = solid(), PLAT = [1.12, -0.02];
  {
    const [px, pz] = PLAT, legs = [[-1, 1], [1, 1], [1, -1], [-1, -1]], deck = 0.1;
    const leg = ([i, j], y) => { const k = lerp(0.052, 0.1, clamp((deck - y) / 0.85)); return [px + i * k, y, pz + j * k]; };
    const feet = legs.map((l) => { const [x, , z] = leg(l, -0.62); return height(x, z) - 0.02; });
    legs.forEach((l, i) => sea.tube([leg(l, feet[i]), leg(l, deck)], 0.0075, C.rov));
    const levels = [-0.6, -0.42, -0.25, -0.1, 0.03];
    levels.forEach((y, n) => legs.forEach((l, i) => {
      const m = legs[(i + 1) % 4]; sea.tube([leg(l, y), leg(m, y)], 0.004, C.rov, 4);
      if (n) sea.tube([leg((n + i) % 2 ? l : m, levels[n - 1]), leg((n + i) % 2 ? m : l, y)], 0.004, C.rov, 4);
    }));
    sea.box(px, deck, pz, 0.17, 0.022, 0.17, C.steel, 0, C.white); sea.box(px - 0.02, deck + 0.022, pz + 0.01, 0.1, 0.045, 0.1, C.wall, 1, C.white);
    sea.box(px - 0.03, deck + 0.067, pz - 0.02, 0.06, 0.03, 0.06, C.sea, 0, C.white);
    sea.tube([[px + 0.055, deck + 0.02, pz + 0.05], [px + 0.055, deck + 0.17, pz + 0.05]], 0.005, C.steel); sea.tube([[px + 0.06, deck + 0.05, pz - 0.06], [px + 0.17, deck + 0.12, pz - 0.1]], 0.004, C.rov);
  }
  const PIPE = line(70, (t) => { const x = lerp(PLAT[0], shore(0.4) + 0.02, t), z = lerp(PLAT[1] + 0.1, 0.4, smooth(0, 1, t)) + 0.05 * Math.sin(t * 6); return [x, height(x, z) + 0.008, z]; });
  sea.tube(PIPE, 0.0085, C.rov);
  const WRECK = [0.28, -0.62];
  {
    const [x, z] = WRECK, g = height(x, z), q = 0.5, turn = (u, w) => [x + u * Math.cos(q) - w * Math.sin(q), z + u * Math.sin(q) + w * Math.cos(q)];
    sea.prism([[-0.1, 0.022], [0.06, 0.026], [0.12, 0], [0.06, -0.026], [-0.1, -0.022]].map((p) => turn(...p)), g - 0.02, g + 0.034, C.rust, 0);
    const [mx, mz] = turn(-0.05, 0); sea.box(mx, g + 0.03, mz, 0.035, 0.03, 0.03, C.rust); const [tx, tz] = turn(0.03, 0); sea.tube([[tx, g + 0.03, tz], [tx + 0.03, g + 0.1, tz + 0.01]], 0.003, C.rust, 4);
  }

  /* The survey ship and the ROV, each around its own origin so it can move */
  const ship = solid(), SHIP = [0.5, 0, 0.5];
  {
    const k = 1.15, hull = [[-0.15, 0.036], [0.08, 0.038], [0.13, 0.024], [0.172, 0], [0.13, -0.024], [0.08, -0.038], [-0.15, -0.036]].map((p) => p.map((q) => q * k));
    ship.prism(hull, -0.03, 0.036, C.sea, 0, C.steel, hull.map(([x, z]) => [x * 0.93, z * 0.72]));
    ship.prism(hull.slice(1, 6).map(([x, z]) => [x * 0.99, z * 0.98]), 0.036, 0.052, C.sea, 0, C.steel);
    ship.box(0.055, 0.036, 0, 0.1, 0.04, 0.066, C.white, 1); ship.box(0.06, 0.076, 0, 0.066, 0.026, 0.06, C.white, 1); ship.box(0.066, 0.102, 0, 0.034, 0.012, 0.04, C.white);
    ship.tube([[0.055, 0.11, 0], [0.055, 0.165, 0]], 0.0028, C.dark, 5); ship.box(0.055, 0.145, 0, 0.03, 0.004, 0.006, C.white);
    ship.box(0.004, 0.036, 0, 0.02, 0.062, 0.022, C.sea, 0, C.dark);
    ship.box(-0.075, 0.036, 0.012, 0.05, 0.022, 0.03, C.rov); ship.box(-0.13, 0.036, 0, 0.018, 0.012, 0.06, C.dark);
    for (const z of [-0.03, 0.03]) ship.tube([[-0.15, 0.036, z], [-0.175, 0.105, z]], 0.0032, C.rov, 5);
    ship.tube([[-0.175, 0.105, -0.03], [-0.175, 0.105, 0.03]], 0.0032, C.rov, 5);
  }
  const rov = solid(), ROV = [0.72, -0.27, 0.8];
  {
    rov.box(0, 0.016, 0, 0.105, 0.032, 0.066, C.rov, 0, rgb('#FFD267'));
    for (const z of [-0.028, 0.028]) { for (const x of [-0.045, 0.045]) rov.tube([[x, 0.018, z], [x, -0.036, z]], 0.0036, C.dark, 5); rov.tube([[-0.055, -0.036, z], [0.055, -0.036, z]], 0.0042, C.dark, 5); }
    rov.box(-0.005, -0.03, 0, 0.066, 0.044, 0.04, C.steel); rov.box(0.04, -0.018, 0, 0.02, 0.02, 0.026, C.dark);
    for (const z of [-0.018, 0.018]) rov.box(0.054, 0.004, z, 0.01, 0.01, 0.01, C.white);
    rov.tube([[0.045, -0.03, 0.02], [0.075, -0.04, 0.026], [0.09, -0.026, 0.024]], 0.0032, C.steel, 5);
  }
  const TETHER = line(30, (t) => [lerp(SHIP[0] - 0.19, ROV[0], t), lerp(0.1, ROV[1] + 0.045, t) - 0.17 * Math.sin(t * Math.PI) * (1 - t * 0.35), lerp(SHIP[2], ROV[2], t)]);
  const tether = solid(); tether.tube(TETHER, 0.0032, C.rov, 5);

  /* Smart GeoRisk: the anchor pattern of a rig, laid on the seabed. One line runs over the gas, so it is red. */
  const anchors = solid(), RIG = [0.66, 0.36];
  for (let i = 0; i < 8; i++) {
    const g = (i / 8) * Math.PI * 2 + 0.36, r = i === 1 ? 0.6 : 0.46, bad = i === 1;
    const p = line(24, (t) => { const x = RIG[0] + Math.cos(g) * r * 1.15 * (0.12 + 0.88 * t), z = RIG[1] + Math.sin(g) * r * (0.12 + 0.88 * t); return [x, height(x, z) + 0.012, z]; }).filter(([x, , z]) => Math.abs(z) < 0.985 && x < X - 0.02);
    anchors.tube(p, 0.0055, bad ? C.alert : C.ok); const e = p[p.length - 1]; anchors.box(e[0], e[1] - 0.012, e[2], 0.034, 0.026, 0.024, bad ? C.alert : C.ok);
  }

  /* Light: position, colour, strength, how far along (0..1) */
  const fan = [], cone = [], route = [];
  {
    const [sx, , sz] = SHIP, pt = (t) => { const z = lerp(sz - 0.46, sz + 0.46, t); return [sx, height(sx, z) + 0.006, z]; };
    for (let i = 0; i < 40; i++) { const a = pt(i / 40), b = pt((i + 1) / 40); fan.push(sx, -0.03, sz, ...C.cyan, 0.5, 0, ...a, ...C.cyan, 0.2, 0, ...b, ...C.cyan, 0.2, 0); }
    for (let i = 0; i < 40; i++) { const a = pt(i / 40), b = pt((i + 1) / 40), w = 0.007; for (const [p, s] of [[a, -w], [a, w], [b, -w], [b, -w], [a, w], [b, w]]) fan.push(p[0] + s, p[1] + 0.004, p[2], ...C.cyan, 0.95, 0); }
    const n = 22, L = 0.34;
    for (let i = 0; i < n; i++) { const p = [i, i + 1].map((k) => { const g = (k / n) * Math.PI * 2; return [L, -0.1 + Math.sin(g) * 0.1, Math.cos(g) * 0.1]; }); cone.push(0.05, 0.004, 0, 1, 1, 0.86, 0.5, 0, ...p[0], 1, 1, 0.86, 0, 0, ...p[1], 1, 1, 0.86, 0, 0); }
  }
  const ribbon = (path, w, col, a) => {
    const len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = len[len.length - 1], edge = path.map((p, i) => { const q = path[Math.max(0, i - 1)], r = path[Math.min(path.length - 1, i + 1)], dx = r[0] - q[0], dz = r[1] - q[1], l = Math.hypot(dx, dz) || 1; return [[-dz / l, dx / l], [dz / l, -dx / l]].map(([ox, oz]) => { const x = p[0] + ox * w, z = p[1] + oz * w; return [x, height(p[0], p[1]) + 0.007, z]; }); });
    for (let i = 0; i < path.length - 1; i++) { const s = [len[i] / total, len[i + 1] / total]; for (const [k, e] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) route.push(...edge[i + k][e], ...col, a, s[k]); }
    return { len, total };
  };
  const ROUTE_LEN = ribbon(ROUTE, 0.0095, C.sea, 1);
  const along = (path, { len, total }, t) => { const d = clamp(t) * total; let i = 1; while (i < len.length - 1 && len[i] < d) i++; const f = (d - len[i - 1]) / (len[i] - len[i - 1] || 1), a = path[i - 1], b = path[i]; return { p: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], turn: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  const arrow = solid();                                   // ARAH's navigation arrow, lying on the road
  { const h = 0.012; arrow.tri([0.052, h, 0], [-0.034, h, -0.034], [-0.014, h, 0], C.white); arrow.tri([0.052, h, 0], [-0.014, h, 0], [-0.034, h, 0.034], C.steel); const k = 1.45; arrow.tri([0.052 * k, h - 0.003, 0], [-0.034 * k, h - 0.003, -0.034 * k], [-0.02, h - 0.003, 0], C.sea, 0.4); arrow.tri([0.052 * k, h - 0.003, 0], [-0.02, h - 0.003, 0], [-0.034 * k, h - 0.003, 0.034 * k], C.sea, 0.4); }

  /* The streets, painted from above into a texture: red = streets, green = main roads */
  const map = document.createElement('canvas'); map.width = 2048; map.height = 1280;
  {
    const c = map.getContext('2d'), px = ([x, z]) => [((x + X) / (2 * X)) * map.width, ((z + Z) / (2 * Z)) * map.height];
    c.fillStyle = '#000'; c.fillRect(0, 0, map.width, map.height); c.globalCompositeOperation = 'lighter'; c.lineJoin = c.lineCap = 'round';
    const draw = (pts, w, col) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...px(p)) : c.moveTo(...px(p)))); c.stroke(); };
    RINGS.forEach((a) => draw(line(60, (t) => at(a, -0.52 + 1.4 * t)), 3, '#f00'));
    CROSS.forEach((z) => draw(line(12, (t) => at(lerp(0.1, 0.52, t), z)), 3, '#f00'));
    for (let i = 0; i < 9; i++) { const z = -0.9 + i * 0.22; draw(line(20, (t) => at(0.5 + t * 0.6, z + 0.05 * Math.sin(t * 6 + i))), 2.4, '#800'); }
    MAJOR.forEach((p) => draw(p, 8, '#0f0'));
  }

  /* ── 3 Shaders ────────────────────────────────────────────────────────── */
  const HEAD = `#version 300 es
  precision highp float;
  uniform mat4 uM; uniform float uNight, uLevel, uTime, uScan, uRaw, uHaz, uDim;
  const vec3 L = vec3(-.46,.76,.46);
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  `;
  const LINES = `float lin(float v){ float f = fwidth(v); return 1. - smoothstep(0., 1.4, abs(fract(v-.5)-.5)/max(f,1e-5)); }
  `;                                                 // a hairline at every whole number of v, the same width on screen at any distance
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, HEAD + (t === gl.FRAGMENT_SHADER ? LINES : '') + s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); at[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, at };
  };

  const pGround = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 vP, vN; out vec2 vU;
  void main(){ vP = p; vN = n; vU = vec2((p.x+1.6)/3.2, (p.z+1.)/2.); gl_Position = uM*vec4(p,1.); }`, `
  in vec3 vP, vN; in vec2 vU; out vec4 o; uniform sampler2D uMap;
  vec3 ramp(float d){                                            // shallow to deep: Aqua Teal, Electric Cyan, Sea Blue, Signature Blue
    vec3 a=vec3(.60,.93,.88), b=vec3(.10,.78,.93), c=vec3(.01,.46,.92), e=vec3(.0,.22,.62), f=vec3(.02,.09,.30);
    return d<.18 ? mix(a,b,d/.18) : d<.42 ? mix(b,c,(d-.18)/.24) : d<.72 ? mix(c,e,(d-.42)/.3) : mix(e,f,(d-.72)/.28); }
  void main(){
    vec3 n = normalize(vN); float dif = max(dot(n,normalize(L)),0.), h = vP.y; vec3 col;
    if (h > 0.) {
      vec4 t = texture(uMap, vU);
      vec3 lo = mix(vec3(.925,.945,.96), vec3(.105,.215,.325), uNight), hi = mix(vec3(1.), vec3(.20,.335,.46), uNight), road = mix(vec3(.0,.24,.62), vec3(.0,.80,1.), uNight);
      col = mix(lo, hi, smoothstep(.1,.42,h));
      col = mix(mix(vec3(.93,.87,.76), vec3(.25,.31,.36), uNight), col, smoothstep(.0,.03,h));
      col *= mix(.66, 1.04, smoothstep(.35,.98,dif));
      col = mix(col, road, lin(h*26.)*.16*smoothstep(.14,.2,h));
      col = mix(col, road, t.r*mix(.24,.34,uNight)); col = mix(col, road, t.g*mix(.62,.8,uNight));
    } else {
      float d = clamp(-h/.86,0.,1.);
      vec3 b = ramp(d)*mix(1.,.82,uNight);
      b *= mix(.56, 1.1, smoothstep(.45,1.,dif));
      b = mix(b, vec3(1.), max(lin(h*30.)*.17, lin(h*6.)*.4));
      float grain = hash(floor(vP.xz*vec2(210.,340.))), sh = smoothstep(.55,1.,dif);
      vec3 raw = mix(vec3(.17,.085,.03), vec3(.98,.70,.33), clamp(sh*.72 + (grain-.5)*.34 - lin(vP.z*7.)*.3, 0., 1.));   // side-scan sonar, before anyone has read it
      float ahead = smoothstep(uScan-.004, uScan+.004, vP.x)*uRaw;
      col = mix(b, raw, ahead);
      float s = (vP.x-uScan); col = mix(col, vec3(.55,.95,1.), uRaw*(exp(-abs(s)*110.) + (s<0. ? .4*exp(s*9.) : 0.)));
    }
    col = mix(col, vec3(dot(col,vec3(.3,.5,.2)))*.32+vec3(.05,.055,.07), uDim);
    o = vec4(col,1.);
  }`);

  const SIDE = `layout(location=0) in vec4 q; layout(location=1) in vec2 n; out vec3 vP; out vec2 vN; out float vH;`;
  const pLayers = program(`${SIDE}
  void main(){ vP = vec3(q.x, q.w > .5 ? q.z : ${FLOOR.toFixed(2)}, q.y); vN = n; vH = q.z; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in vec2 vN; in float vH; out vec4 o;
  void main(){
    float x = vP.x, y = vP.y, z = vP.z, u = x + z, below = vH - y;
    float fold = .06*sin(x*2.2+z*.9+.5) + .026*sin(x*5.1-z*2.4) + .02*sin(z*3.3);
    float f1 = x - 1.02 - (y+.6)*.42, f2 = -(x + .42 + (y+.6)*.5), f3 = -z - .1 + (y+.6)*.5;          // three faults: the layers step at each
    float yy = y - fold + (f1>0.&&vN.y>.5 ? .075 : 0.) + (f2>0.&&vN.y>.5 ? .06 : 0.) + (vN.x>.5 ? .075 + (f3>0. ? .06 : 0.) : 0.);
    float l = -yy, e = max(fwidth(l), 1e-5);
    float b[6]; b[0]=.02; b[1]=.24; b[2]=.44; b[3]=.60; b[4]=.78; b[5]=.95;
    vec3 c[7]; c[0]=vec3(.87,.74,.56); c[1]=vec3(.80,.62,.42); c[2]=vec3(.66,.46,.29); c[3]=vec3(.74,.56,.37); c[4]=vec3(.50,.325,.20); c[5]=vec3(.37,.23,.145); c[6]=vec3(.255,.15,.095);
    vec3 col = c[0]; float edge = 0.; int k = 0;
    for (int i=0;i<6;i++){ if (l > b[i]) { col = c[i+1]; k = i+1; } edge = max(edge, 1.-smoothstep(0.,1.6,abs(l-b[i])/e)); }
    vec2 g = vec2(u, yy)*vec2(46.,58.); if (k==2||k==4) { g *= vec2(.55,1.); g.x += floor(g.y)*.5; }   // dots for sand, dashes for clay
    vec2 id = floor(g), f = fract(g)-.5; float r = hash(id+float(k)*7.), near = 1.-smoothstep(.25,.7,max(fwidth(g.x),fwidth(g.y)));
    float mark = (k==2||k==4||k==6) ? step(.35,r)*(1.-smoothstep(.05,.11,abs(f.y)))*step(abs(f.x),.3) : step(.3,r)*(1.-smoothstep(.12,.2,length(f-(vec2(r,fract(r*7.))-.5)*.4)));
    col *= 1. - .2*mark*near;
    col = mix(col, vec3(.93,.84,.68), 1.-smoothstep(.028,.032,below));                                 // the soft layer that covers it all
    edge = max(edge, 1.-smoothstep(0.,1.6,abs(below-.03)/max(fwidth(below),1e-5)));
    col = mix(col, vec3(.16,.085,.05), edge*.75);
    float fl = 1e3; if (vN.y>.5) fl = min(abs(f1)/fwidth(f1), abs(f2)/fwidth(f2)); if (vN.x>.5) fl = abs(f3)/fwidth(f3);
    float fault = (1.-smoothstep(.4,2.2,fl))*step(.04,below);
    col = mix(col, vec3(.12,.06,.035), fault*.8);
    col *= vN.x>.5 ? .76 : vN.y>.5 ? 1. : .6;  col *= mix(1.,.72,uNight);
    if (uHaz > 0.) {                                                                                   // Smart GeoRisk: the hazards stand out
      vec3 h = col*.62 + vec3(.0,.012,.03);
      h = mix(h, vec3(.0,.62,.85), edge*.5);
      if (vN.y>.5) {
        vec2 q = vec2((x-.62)/.24, (l-.705)/.052); float gas = 1.-smoothstep(.72,1.,length(q)+.16*sin(x*31.)*.5);
        h = mix(h, mix(vec3(1.,.62,.13), vec3(1.,.83,.42), .5+.5*sin(x*90.+yy*160.)), gas*.95);
        float up = smoothstep(.05,.0,abs(x-.62-.012*sin(y*50.)))*step(l,.68)*step(.0,below); h = mix(h, vec3(1.,.70,.22), up*.34);
      }
      h = mix(h, vec3(.97,.36,.38), (1.-smoothstep(1.,3.4,fl))*step(.03,below));
      col = mix(col, h, uHaz);
    }
    o = vec4(col,1.);
  }`);

  const pSea = program(`
  layout(location=0) in vec3 p; out vec3 vP; out float vD;
  void main(){ vD = uLevel - p.y; vP = vec3(p.x, uLevel, p.z); gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in float vD; out vec4 o; uniform float uSea;
  void main(){
    if (vD < 0.) discard;
    float t = uTime, w = sin(vP.x*58.+t*1.1+sin(vP.z*23.+t*.7)*2.2)*sin(vP.z*74.-t*.9+sin(vP.x*19.)*1.8);
    vec3 c = mix(vec3(.36,.76,.95), vec3(.03,.40,.84), smoothstep(0.,.6,vD)); c = mix(c, c*.45+vec3(.0,.03,.07), uNight);
    float a = mix(.16,.52,smoothstep(0.,.55,vD));
    float gl = smoothstep(.6,1.,w)*.2; c = mix(c, vec3(1.), gl); a += gl*.35;
    float foam = 1.-smoothstep(.0,.012,vD); c = mix(c, vec3(1.), foam); a = mix(a,.85,foam);
    a *= uSea; o = vec4(c*a,a);
  }`);
  const pSeaSide = program(`${SIDE}
  void main(){ vP = vec3(q.x, q.w > .5 ? max(uLevel,q.z) : q.z, q.y); vN = n; vH = q.z; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vP; in vec2 vN; in float vH; out vec4 o; uniform float uSea, uGlass;
  void main(){
    if (uLevel < vH) discard;
    float d = uLevel - vP.y; vec3 c = mix(vec3(.38,.78,.96), vec3(.0,.29,.72), smoothstep(0.,.75,d)); c = mix(c, c*.5+vec3(.0,.02,.06), uNight); c *= vN.x>.5 ? .82 : 1.;
    float a = mix(.62,.80,smoothstep(0.,.7,d))*uGlass; float rim = 1.-smoothstep(0.,1.8,d/max(fwidth(d),1e-5)); c = mix(c, vec3(1.), rim*.8); a = mix(a,.95,rim*.8);
    a *= uSea; o = vec4(c*a,a);
  }`);

  const pSolid = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; out vec3 vN, vP, vL; out vec4 vC; uniform vec4 uAt; uniform float uSink;
  void main(){ float s=sin(uAt.w), k=cos(uAt.w); mat3 r=mat3(k,0.,s, 0.,1.,0., -s,0.,k); vL = p; vP = r*p + uAt.xyz; vN = r*n; vC = c; gl_Position = uM*vec4(vP,1.); }`, `
  in vec3 vN, vP, vL; in vec4 vC; out vec4 o; uniform float uA;
  void main(){
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float dif = max(dot(n,normalize(L)),0.);
    vec3 c = vC.rgb*mix(.62,1.06,dif);
    if (vC.a > .5) { float w = step(.35,fract(vL.y*85.))*step(.3,fract((vL.x+vL.z)*120.)), on = step(.42,hash(floor(vec2((vL.x+vL.z)*120.,vL.y*85.)))); c = mix(c, c*.22+vec3(.02,.05,.09), uNight); c = mix(c, vec3(1.,.86,.55), uNight*w*on*step(abs(n.y),.5)*.9); c = mix(c, c*.86, (1.-uNight)*w*step(abs(n.y),.5)*.7); }
    else c = mix(c, vC.a > .3 ? vec3(0.,.8,1.) : c*.66, uNight*(vC.a > .3 ? 1. : .8));
    c = mix(c, c*vec3(.55,.78,.95), smoothstep(uLevel,uLevel-.35,vP.y)*.2*step(-.8,uLevel));
    c = mix(c, vec3(dot(c,vec3(.33)))*.4+vec3(.04,.045,.06), uDim*step(0.,1.-uHaz)*(uA<1.5?1.:0.));
    float a = min(uA,1.); o = vec4(c*a,a);
  }`);
  const pLight = program(`
  layout(location=0) in vec3 p; layout(location=1) in vec4 c; layout(location=2) in float s; out vec4 vC; out float vS; uniform vec4 uAt;
  void main(){ vC = c; vS = s; gl_Position = uM*vec4(p+uAt.xyz,1.); }`, `
  in vec4 vC; in float vS; out vec4 o; uniform float uA, uTo;
  void main(){ if (vS > uTo) discard; vec3 c = mix(vC.rgb, vC.rgb*.4+vec3(.0,.62,.72), uNight*step(.98,vC.a)); float a = vC.a*uA; o = vec4(c*a,a); }`);

  const mesh = (data, layout, index) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW);
    const stride = layout.reduce((a, b) => a + b, 0); let o = 0;
    layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); o += n; });
    if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null);
    return { vao, n: index ? index.length : data.length / stride, index: !!index };
  };
  const mGround = mesh(ground, [3, 3], gi), mSide = mesh(side, [4, 2]);
  const S = (s) => mesh(s.v, [3, 3, 4]), mTown = S(town), mSea = S(sea), mShip = S(ship), mRov = S(rov), mTether = S(tether), mAnchors = S(anchors), mArrow = S(arrow);
  const mFan = mesh(fan, [3, 4, 1]), mCone = mesh(cone, [3, 4, 1]), mRoute = mesh(route, [3, 4, 1]);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (anis) gl.texParameterf(gl.TEXTURE_2D, anis.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const draw = (m) => { gl.bindVertexArray(m.vao); if (m.index) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); else gl.drawArrays(gl.TRIANGLES, 0, m.n); };

  /* ── 4 Views ──────────────────────────────────────────────────────────────
     yaw, pitch   where the camera stands, in degrees
     at           the point it looks at;  fit: how much of the world, in units, fills the picture
     level        the sea (0 = full, -0.95 = drained);  sea, glass: how solid the water and its cut sides look
     raw, scan    how much of the seabed is still raw sonar, and how far the reading has come (x)
     haz, dim     Smart GeoRisk: the hazards stand out, the ground above steps back
     ship, rov, road, anchors   how visible each is */
  const VIEWS = {
    home:     { yaw: 28, pitch: 24, at: [0, -0.38, 0], fit: 2.1, level: 0, sea: 1, glass: 1, raw: 0, scan: 1.7, haz: 0, dim: 0, ship: 1, rov: 1, road: 1, anchors: 0 },
    arah:     { yaw: 24, pitch: 43, at: [-0.8, 0.04, 0.24], fit: 0.72, level: 0, sea: 1, glass: 1, raw: 0, scan: 1.7, haz: 0, dim: 0, ship: 1, rov: 1, road: 1, anchors: 0 },
    airov:    { yaw: 13, pitch: 9, at: [0.68, -0.17, 0.8], fit: 0.46, level: 0, sea: 1, glass: 0.24, raw: 0, scan: 1.7, haz: 0, dim: 0, ship: 1, rov: 1, road: 0, anchors: 0 },
    seabedai: { yaw: 19, pitch: 45, at: [0.56, -0.42, -0.02], fit: 1.12, level: -0.98, sea: 0, glass: 1, raw: 1, scan: 0.86, haz: 0, dim: 0, ship: 0, rov: 0, road: 0, anchors: 0 },
    sgr:      { yaw: 15, pitch: 17, at: [0.6, -0.66, 0.9], fit: 0.98, level: -0.98, sea: 0, glass: 1, raw: 0, scan: 1.7, haz: 1, dim: 0.72, ship: 0, rov: 0, road: 0, anchors: 1 },
  };
  const ORDER = ['home', 'arah', 'airov', 'seabedai', 'sgr'];
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return o; };

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  /* box: where the picture goes in a w × h canvas, as {cx, cy, w, h} in pixels */
  function camera(v, w, h, box) {
    const tan = Math.tan((9.5 * Math.PI) / 180), dist = (v.fit * h) / (Math.min(box.w, box.h * 1.32) * tan);
    const y = (v.yaw * Math.PI) / 180, p = (v.pitch * Math.PI) / 180, f = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
    const eye = v.at.map((q, i) => q + f[i] * dist), s = [Math.cos(y), 0, -Math.sin(y)], u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    const dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const view = [s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, dot(s), dot(u), dot(f), 1];
    const near = Math.max(0.1, dist - 3.2), far = dist + 5, ox = (box.cx / w) * 2 - 1, oy = 1 - (box.cy / h) * 2;
    return mul([h / w / tan, 0, 0, 0, 0, 1 / tan, 0, 0, -ox, -oy, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], view);
  }

  function render(v, w, h, box, time, target) {
    const dpr = Math.min(devicePixelRatio || 1, w > 1700 ? 1.5 : 2), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const M = camera(v, w, h, box), night = root.dataset.colorMode === 'dark' ? 1 : 0;
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
    const use = (g, extra = {}) => {
      gl.useProgram(g.p); gl.uniformMatrix4fv(g.at.uM, false, M);
      const all = { uNight: night, uLevel: v.level, uTime: time, uScan: v.scan, uRaw: v.raw, uHaz: v.haz, uDim: v.dim, uSea: v.sea, uGlass: v.glass, ...extra };
      for (const k in all) if (g.at[k]) gl.uniform1f(g.at[k], all[k]);
      return g;
    };
    const put = (g, m, a, at4 = [0, 0, 0, 0], to = 2) => { if (a <= 0.003) return; gl.uniform1f(g.at.uA, a); gl.uniform4fv(g.at.uAt, at4); if (g.at.uTo) gl.uniform1f(g.at.uTo, to); draw(m); };
    const bob = Math.sin(time * 1.1) * 0.004, sway = Math.sin(time * 0.6) * 0.05, drift = Math.sin(time * 0.5) * 0.012;
    const rovAt = [ROV[0], ROV[1] + drift, ROV[2], sway];
    // a drive takes 9 seconds, then a pause of 3
    const t = still ? 0.62 : clamp(((time + 5) % 12) / 9), spot = along(ROUTE, ROUTE_LEN, t);

    use(pGround); draw(mGround);
    use(pLayers); draw(mSide);
    const g = use(pSolid); put(g, mTown, 1); put(g, mSea, 1);
    put(g, mArrow, v.road, [spot.p[0], height(...spot.p), spot.p[1], spot.turn]);
    put(g, mAnchors, v.anchors * 2); put(g, mRov, v.rov, rovAt); put(g, mTether, v.rov); put(g, mShip, v.ship, [SHIP[0], bob, SHIP[2], 0]);
    gl.depthMask(false);
    const l = use(pLight); put(l, mRoute, v.road);
    gl.disable(gl.DEPTH_TEST); put(l, mRoute, v.road * 0.3); gl.enable(gl.DEPTH_TEST);        // and faintly through the buildings in front of it
    put(l, mFan, v.ship * 0.8); put(l, mCone, v.rov, rovAt);
    if (v.sea > 0.003 || v.level > -0.9) { use(pSea); draw(mGround); use(pSeaSide); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); draw(mSide); gl.disable(gl.CULL_FACE); }
    gl.depthMask(true); gl.bindVertexArray(null);
    const c = target.getContext('2d'); if (target.width !== W || target.height !== H) { target.width = W; target.height = H; }
    c.clearRect(0, 0, W, H); c.drawImage(canvas, 0, 0);
    return M;
  }

  /* ── 5 Labels ─────────────────────────────────────────────────────────────
     What is what, written beside it. at: the point in the block; dx, dy: where the text goes from there, in pixels.
     On the home view the labels are links to the product's section. */
  const on = (x, z, up = 0.01) => [x, height(x, z) + up, z];
  const LABELS = {
    home: [
      { text: 'ARAH', at: on(...at(0.26, 0.3), 0.2), dx: -10, dy: -62, href: '#arah' },
      { text: 'AIROV', at: [ROV[0] + 0.02, ROV[1] + 0.05, ROV[2]], dx: 24, dy: -128, href: '#airov' },
      { text: 'SeabedAI', at: on(0.98, 0.42), dx: 96, dy: -150, href: '#seabedai' },
      { text: 'Smart GeoRisk', at: [0.16, -0.72, 1], dx: -70, dy: 96, href: '#sgr' },
    ],
    arah: [{ text: 'Your route', at: on(...at(0.43, 0.6), 0.02), dx: 20, dy: 120 }, { text: 'Port', at: [shore(0.52) + 0.12, 0.1, 0.52], dx: 34, dy: -56 }],
    airov: [{ text: 'ROV', at: [ROV[0] + 0.04, ROV[1] + 0.03, ROV[2]], dx: 56, dy: -46 }, { text: 'Survey vessel', at: [SHIP[0] + 0.06, 0.13, SHIP[2]], dx: 44, dy: -40 }, { text: 'Live video up the tether', at: TETHER[13], dx: -110, dy: 84 }],
    seabedai: [{ text: 'Wreck', at: on(...WRECK, 0.07), dx: -20, dy: -58 }, { text: 'Pockmarks', at: on(0.62, -0.12), dx: -34, dy: 118 }, { text: 'Pipeline', at: PIPE[42], dx: -56, dy: 74 }, { text: 'Not read yet', at: on(1.42, 0.3), dx: 16, dy: 96 }],
    sgr: [{ text: 'Shallow gas', at: [0.52, -0.73, 1], dx: -56, dy: 104 }, { text: 'Fault', at: [0.894, -0.9, 1], dx: 74, dy: 40 }, { text: 'This anchor line crosses the gas', at: on(0.86, 0.74, 0.02), dx: 60, dy: -150 }],
  };
  function labelLayer(key, parent, dark) {
    const box = document.createElement('div'); box.className = 'block-labels'; if (dark) box.dataset.colorMode = 'dark';
    const items = LABELS[key].map((d) => {
      const el = document.createElement(d.href ? 'a' : 'span'); el.className = 'block-label'; if (d.href) el.href = d.href; else el.setAttribute('aria-hidden', 'true');
      const pin = document.createElement('i'), text = document.createElement('b'); text.textContent = d.text; el.append(pin, text); box.append(el);
      return { d, el, pin, text };
    });
    parent.append(box);
    return { box, items };
  }
  function place(layer, M, w, h, scale, foot = 6) {      // foot: the room kept free at the bottom
    for (const { d, el, pin, text } of layer.items) {
      const p = d.at, q = [0, 1, 3].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
      const x = ((q[0] / q[2] + 1) / 2) * w, y = ((1 - q[1] / q[2]) / 2) * h, dx = d.dx * scale, dy = d.dy * scale;
      const tw = text.offsetWidth, th = text.offsetHeight;                          // kept inside the picture, and the line goes to wherever it ends up
      const left = clamp(x + dx - tw / 2, 8, w - tw - 8) - x, top = clamp(y + dy - (dy > 0 ? 0 : th), 6, h - th - foot) - y;
      const ex = clamp(dx, left + 10, left + tw - 10), ey = dy > 0 ? top + 1 : top + th - 1;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      pin.style.width = `${Math.hypot(ex, ey).toFixed(1)}px`; pin.style.rotate = `${Math.atan2(ey, ex)}rad`;
      text.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    }
  }

  /* ── 6 The loop ───────────────────────────────────────────────────────── */
  const screen = document.createElement('canvas'); stage.append(screen);
  const sections = ORDER.map((k) => document.querySelector(`[data-view="${k}"]`));
  const lead = sections[0].querySelector('.depth-lead');
  const DEEP = { seabedai: true, sgr: true };
  const stageLabels = ORDER.map((k) => labelLayer(k, stage, DEEP[k]));
  const shots = ORDER.map((key) => {
    const el = document.querySelector(`.block-shot[data-shot="${key}"]`), cv = document.createElement('canvas');
    el.append(cv); return { key, el, cv, labels: labelLayer(key, el, DEEP[key]), seen: false };
  });
  root.classList.add('has-block');

  let now = 0, tick = 0, shown = null, stageSeen = true, pointer = 0, lean = 0, dirty = true;
  /* Which view the scroll is at: 0 = home … 4 = Smart GeoRisk, resting on each while its words are in the middle */
  function progress() {
    const mid = innerHeight / 2, c = sections.map((s) => { const r = s.getBoundingClientRect(); return (r.top + r.bottom) / 2; });
    if (c[0] >= mid) return 0;
    for (let i = 0; i < c.length - 1; i++) if (c[i + 1] >= mid) return i + smooth(0.22, 0.78, (mid - c[i]) / (c[i + 1] - c[i]));
    return c.length - 1;
  }
  function frame(ms) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const time = still ? 0 : ms / 1000;
    if (wide.matches) {
      if (!stageSeen) return;
      const goal = progress();
      now = shown === null || still ? goal : Math.abs(goal - now) < 0.0005 ? goal : lerp(now, goal, 0.14);
      lean = still ? 0 : lerp(lean, pointer, 0.05);
      if (still && now === shown && !dirty) return;
      if (now === shown && !dirty && Math.abs(lean - pointer) < 0.002 && tick++ % 2) return;   // at rest, half the frames are enough
      shown = now; dirty = false;
      const w = stage.clientWidth, h = stage.clientHeight, i = Math.min(3, Math.floor(now)), v = mix(VIEWS[ORDER[i]], VIEWS[ORDER[i + 1]], now - i);
      if (now > 2.02 && now < 4) { const k = now < 3 ? smooth(0.55, 1, now - 2) : 1; v.scan = lerp(-0.4, VIEWS.seabedai.scan, k); v.raw = now < 3 ? smooth(0.2, 0.5, now - 2) : 1 - smooth(0.05, 0.4, now - 3); if (now > 3) v.scan = lerp(VIEWS.seabedai.scan, 1.7, smooth(0, 0.4, now - 3)); }
      v.yaw += lean * 7 * (1 - Math.min(1, now) * 0.6);
      stage.style.setProperty('--veil', Math.min(1, now * 1.6).toFixed(3));
      const text = Math.max(w * 0.36, lead.getBoundingClientRect().right);          // the words have the left part
      const M = render(v, w, h, { cx: text + (w - text) / 2, cy: h * 0.53, w: w - text + 20, h: h * 0.94 }, time, screen);
      stageLabels.forEach((l, k) => { const a = clamp(1 - Math.abs(now - k) * 5); l.box.style.opacity = a; l.box.style.visibility = a > 0.02 ? 'visible' : 'hidden'; if (a > 0.02) place(l, M, w, h, clamp(w / 1440, 0.72, 1.25)); });
    } else {
      for (const s of shots) {
        if (!s.seen || (still && !dirty)) continue;
        const w = s.el.clientWidth, h = s.el.clientHeight; if (!w) continue;
        place(s.labels, render(VIEWS[s.key], w, h, { cx: w / 2, cy: h * 0.52, w: w * 0.98, h: h * 0.94 }, time, s.cv), w, h, clamp(w / 760, 0.6, 1), s.key === 'home' ? 6 : 48);
      }
      dirty = false; shown = null;
    }
  }
  new IntersectionObserver(([e]) => { stageSeen = e.isIntersecting; dirty = true; }).observe(stage);
  const watch = new IntersectionObserver((es) => es.forEach((e) => { shots.find((s) => s.el === e.target).seen = e.isIntersecting; dirty = true; }), { rootMargin: '80px' });
  shots.forEach((s) => watch.observe(s.el));
  addEventListener('resize', () => { dirty = true; }); addEventListener('scroll', () => { dirty = true; }, { passive: true });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer = e.clientX / innerWidth - 0.5; }, { passive: true });
  window.ASH?.colorMode?.subscribe(() => { dirty = true; });
  document.fonts?.ready.then(() => { dirty = true; });
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('has-block'));
  requestAnimationFrame(frame);
})();
