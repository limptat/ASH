/* ──────────────────────────────────────────────────────────────────────────
   ASH — the moving parts of the gateway picture (index.html)

   One slow loop drives everything that CSS can't:
     the road     an arrow drives the route to its pin (ARAH)
     the water    the ship rides the swell; the ROV drifts on its cable (AIROV)
     the seabed   a survey vehicle passes over; what its beam covers lights up,
                  and it marks the boulder it finds (SeabedAI)
   The sediment layers below (Smart GeoRisk) move with CSS only.

   Positions are in the scenes' own units (viewBox 820 × 200). The page mirrors
   the scenes (.scene in src/styles.css), so x runs from right to left on screen. With reduced
   motion the picture holds one still pose. Hidden tabs cost nothing
   (requestAnimationFrame stops by itself).

   Angular mapping
     a directive on <app-depth-scene>, started in afterNextRender() and
     stopped with DestroyRef; it needs no state from the page.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const $ = (name) => document.querySelector(`[data-scene="${name}"]`);
  const route = $('route'), driven = $('driven'), arrow = $('arrow'), pin = $('pin-ring');
  const water = $('water'), ship = $('ship'), rov = $('rov'), cable = $('cable');
  const auv = $('auv'), beam = $('beam'), lit = $('lit-clip'), found = $('found');
  if (![route, driven, arrow, pin, water, ship, rov, cable, auv, beam, lit, found].every(Boolean)) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };
  const set = (el, attrs) => { for (const k in attrs) el.setAttribute(k, attrs[k]); };
  const n = (v) => v.toFixed(2);

  const LENGTH = route.getTotalLength();
  const LAP = 12;          // seconds for one trip along the road, with a rest at the pin
  const BOULDER = 634;     // where the boulder lies on the seabed
  const SHIP = { x: 24, y: -10 };
  const ROV = { x: 640, y: 104 };
  const phone = matchMedia('(max-width: 40rem)');
  let shipX = 0, shipScale = 1;
  let survey = { mid: 612, reach: 128 };   // the stretch of seabed the vehicle covers; shorter on a phone, clear of the text

  const readLayout = () => {
    const css = getComputedStyle(water);
    shipX = Number(css.getPropertyValue('--ship-x')) || 0;
    shipScale = Number(css.getPropertyValue('--ship-scale')) || 1;
    survey = phone.matches ? { mid: 652, reach: 72 } : { mid: 612, reach: 128 };
  };

  function road(t) {
    const lap = t % LAP;
    const p = smooth(lap / 8);
    const at = route.getPointAtLength(p * LENGTH);
    const a = route.getPointAtLength(Math.max(0, p * LENGTH - 2));
    const b = route.getPointAtLength(Math.min(LENGTH, p * LENGTH + 2));
    const turn = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90;
    const show = smooth(lap / 0.7) * (1 - smooth((lap - 10.8) / 1));
    set(driven, { 'stroke-dasharray': `${n(p * LENGTH)} ${n(LENGTH + 10)}`, opacity: n(show) });
    set(arrow, { transform: `translate(${n(at.x)} ${n(at.y)}) rotate(${n(turn)})`, opacity: n(show * (1 - smooth((lap - 7.7) / 0.6))) });
    const ring = clamp((lap - 7.9) / 1.8);
    set(pin, { r: n(8 + ring * 26), opacity: n(ring > 0 && ring < 1 ? (1 - ring) * 0.8 : 0) });
  }

  function sea(t) {
    const heave = Math.sin(t * 0.9) * 1.6, roll = Math.sin(t * 0.7 + 1) * 0.9;
    const k = shipScale, sx = SHIP.x + shipX, sy = SHIP.y - (1 - k) * 34 + heave;   // a smaller ship rides higher
    set(ship, { transform: `translate(${n(sx)} ${n(sy)}) scale(${k}) rotate(${n(roll)} 168 0)` });
    const rx = ROV.x + Math.sin(t * 0.23) * 16, ry = ROV.y + Math.sin(t * 0.41 + 0.6) * 6;
    set(rov, { transform: `translate(${n(rx)} ${n(ry)}) rotate(${n(Math.sin(t * 0.36) * 1.8)})` });
    const x0 = sx + 247 * k, y0 = sy - 38 * k;       // the tip of the stern frame
    const slack = Math.max(40, (rx - x0) * 0.5);
    set(cable, { d: `M${n(x0)} ${n(y0)} C${n(x0 + 10)} ${n(y0 + 84)} ${n(rx - slack)} ${n(ry - 8)} ${n(rx + 4)} ${n(ry - 19)}` });
  }

  function seabed(t) {
    const x = survey.mid - Math.cos(t * 0.26) * survey.reach;
    const y = 46 + Math.sin(t * 0.6) * 2;
    const ahead = Math.sin(t * 0.26) >= 0 ? 1 : -1;   // it faces the way it travels
    const face = clamp(Math.sin(t * 0.26) * 6, -1, 1) || ahead;
    set(auv, { transform: `translate(${n(x)} ${n(y)}) scale(${n(Math.abs(face) < 0.12 ? 0.12 * ahead : face)} 1)` });
    const fan = `${n(x)},${n(y + 9)} ${n(x - 78)},204 ${n(x + 78)},204`;
    set(beam, { points: fan });
    set(lit, { points: fan });
    const seen = smooth((66 - Math.abs(x - BOULDER)) / 30);
    set(found, { opacity: n(seen), transform: `translate(${BOULDER} 143) scale(${n(1.3 - 0.3 * seen)})` });
  }

  const draw = (t) => { road(t); sea(t); seabed(t); };

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const POSE = 6;          // the still picture: the arrow well on its way, the boulder in the beam
  let frame = 0;
  function loop(now) { draw(POSE + now / 1000); frame = requestAnimationFrame(loop); }
  function start() {
    cancelAnimationFrame(frame);
    readLayout();
    if (still.matches) draw(POSE); else frame = requestAnimationFrame(loop);
  }
  still.addEventListener('change', start);
  window.addEventListener('resize', () => { readLayout(); if (still.matches) draw(POSE); });
  start();
})();
