/* ──────────────────────────────────────────────────────────────────────────
   ASH — the four cards on the home page: their moving graphics

   Each card (.tile) shows a part of its product's login graphic, moving, drawn by the
   same scene-*.js as the header of that product's page. This puts the drawings in the
   cards and starts those scripts just before the cards come into the window, so
   the home page opens as fast as without them. Until then a card shows its ground.
   Load it after bands.js, which starts each graphic when its card is on screen and
   lets it rest when it isn't.

   The drawings come from soundings-data.js, made by build/soundings-data.py.
   The graphics follow the colour mode of the page. With the pointer or the keyboard on
   it, a card turns to the other one: dark on the light page, light on the dark page. It gets
   that mode in data-color-mode, and its scene hears "modechange".

   Angular mapping
     @defer (on viewport) around the four graphics in <app-solutions>, each the
     product's own graphic component. The card's hover → a host listener on it.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const tiles = [...document.querySelectorAll('.tile[data-scene]')];
  if (!tiles.length) return;
  const here = document.currentScript.src.replace(/[^/]*$/, '');
  const load = (name) => new Promise((done, fail) => {
    document.head.append(Object.assign(document.createElement('script'), { src: `${here}${name}.js`, onload: done, onerror: fail }));
  });

  async function draw() {
    await load('soundings-data');
    for (const tile of tiles) {
      const name = tile.dataset.scene, scene = tile.querySelector('.scene');
      if (ASH.soundings[name]) scene.innerHTML = ASH.soundings[name];
    }
    // The ground under each line of Smart GeoRisk's relief, so nearer lines hide the ones behind
    document.querySelectorAll('.tile .relief .profile').forEach((line) => {
      const d = line.getAttribute('d'), x = d.slice(1).split(' ').filter((_, i) => i % 2 === 0);
      const under = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      under.setAttribute('class', 'occlude');
      under.setAttribute('d', `${d} L${x[x.length - 1]} 1100 L${x[0]} 1100Z`);
      line.before(under);
    });
    for (const tile of tiles) load(`scene-${tile.dataset.scene}`).catch(() => {});   // one that fails leaves the others alone
  }

  const near = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    near.disconnect();
    draw().catch(() => {});
  }, { rootMargin: '30% 0px' });
  tiles.forEach((tile) => near.observe(tile));

  // While the pointer or the keyboard is on a card it is in the other mode: the ground fades, and the drawing and the logo come up in the new colours
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const HOVERS = matchMedia('(hover: hover) and (min-width: 64rem)');   // not on phones and tablets, nor in a window as narrow as theirs
  document.querySelectorAll('.sounding-card').forEach((card) => {
    let on = false;
    const dress = () => { if (on) card.dataset.colorMode = ASH.colorMode.get() === 'dark' ? 'light' : 'dark'; else delete card.dataset.colorMode; };
    const turn = (to) => {
      to &&= HOVERS.matches;
      if (to === on) return;
      on = to; dress();
      card.querySelector('.scene').dispatchEvent(new Event('modechange'));
      if (!calm.matches) card.querySelectorAll('.band-view, .tile-name').forEach((el) => el.animate({ opacity: [0, 1] }, { duration: 450, easing: 'ease-out' }));
    };
    ASH.colorMode.subscribe(dress);
    HOVERS.addEventListener('change', () => turn(false));
    const focused = () => !!card.querySelector(':focus-visible');
    card.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') turn(true); });   // a tap opens the page: nothing to show first
    card.addEventListener('pointerleave', () => turn(focused()));
    card.addEventListener('focusin', () => { if (focused()) turn(true); });
    card.addEventListener('focusout', () => turn(card.matches(':hover')));
    addEventListener('pagehide', () => turn(false));                 // so it isn't still turned when you come back
  });
})();
