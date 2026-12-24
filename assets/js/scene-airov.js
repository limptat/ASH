/* ──────────────────────────────────────────────────────────────────────────
   ASH — AIROV's login graphic in the header of its page: the sonar contacts

   Copied from "Sonar contacts on the map" in airov/platform/assets/js/login.js.
   One contact at a time, a new one every 1.5 s, picked at random and never the
   same one twice in a row; the first goes with the map sweep. The contours and
   the ship are in airov.html, the styles in src/styles.css.
   Changes for the header: the parts of a contact are added here, so airov.html only
   holds the positions, the contours are revealed from the first contact, a contact
   behind the logo or the words is left out, and it waits while the header is off
   screen (bands.js). It also draws AIROV's card on the home page (.tile).
   When the login page changes, build/sync-logins.py says so.

   Angular mapping
     AIROV's SonarMapComponent, shared with its login page: setInterval in
     ngOnInit, cleared in ngOnDestroy.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const scene = document.querySelector('.scene-airov');
  if (!scene) return;
  const contacts = [...scene.querySelectorAll('[data-sonar-contact]')];
  const PING_EVERY = 1500;

  for (const el of contacts) {
    el.innerHTML = '<span class="sonar-dot-ring"></span><span class="sonar-dot-pulse"></span><span class="sonar-dot-core"></span>'
      + '<svg class="sonar-dot-vehicle" viewBox="0 0 24 24"><use href="#sonar-vehicle"></use></svg>';
  }

  // The sweep's centre, measured on the contours (they are larger than the header)
  const sweep = scene.querySelector('.sonar-sweep').getBoundingClientRect();
  scene.querySelectorAll('.bathymetry').forEach((map) => {     // the login drawing, and more of it to the right
    const box = map.getBoundingClientRect();
    map.style.setProperty('--sweep-x', `${sweep.left - box.left}px`);
    map.style.setProperty('--sweep-y', `${sweep.top - box.top}px`);
  });

  const clear = (el) => {                // room for the dot and its ship beside the logo and the words
    const c = el.getBoundingClientRect(), w = ASH.bands.words(scene), card = scene.closest('.tile')?.getBoundingClientRect();
    if (card) return c.top < card.top + card.height * 0.74;       // in a card: above the fade that its logo stands on
    return c.left < w.left - 64 || c.left > w.right + 24 || c.top < w.top - 32 || c.top > w.bottom + 32;
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {   // the contacts then show still, all but the ones behind the words
    const place = () => contacts.forEach((el) => { el.style.visibility = clear(el) ? '' : 'hidden'; });
    place();
    document.fonts?.ready.then(place);
    addEventListener('resize', place);
    return;
  }
  if (!contacts.length) return;
  let last = -1;
  const ping = (i) => {
    const el = contacts[i];
    el.classList.remove('is-pinging');
    void el.offsetWidth;                 // restart the animation if this contact pinged before
    el.classList.add('is-pinging');
    last = i;
  };
  const pingRandom = () => {
    if (ASH.bands.away(scene)) return;
    const pool = contacts.map((_, i) => i).filter((i) => i !== last && clear(contacts[i]));
    if (pool.length) ping(pool[Math.floor(Math.random() * pool.length)]);
  };
  ASH.bands.start(scene, () => setTimeout(() => { ping(0); setInterval(pingRandom, PING_EVERY); }, 250));
})();
