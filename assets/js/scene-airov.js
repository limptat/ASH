/* ──────────────────────────────────────────────────────────────────────────
   ASH — AIROV's login graphic in the header of its page: the sonar contacts

   Copied from "Sonar contacts on the map" in airov/platform/assets/js/login.js.
   One contact at a time, a new one every 1.5 s, picked at random and never the
   same one twice in a row; the first goes with the map sweep. The contours and
   the ship are in airov.html, the styles in src/styles.css.
   Changes for the header: the parts of a contact are added here, so airov.html only
   holds the positions, the contours are revealed from the first contact, and it
   waits while the header is off screen (bands.js).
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
  const map = scene.querySelector('.bathymetry'), box = map.getBoundingClientRect(), sweep = scene.querySelector('.sonar-sweep').getBoundingClientRect();
  map.style.setProperty('--sweep-x', `${sweep.left - box.left}px`);
  map.style.setProperty('--sweep-y', `${sweep.top - box.top}px`);

  if (!contacts.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // the contacts then show still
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
    let i = Math.floor(Math.random() * contacts.length);
    if (contacts.length > 1 && i === last) i = (i + 1 + Math.floor(Math.random() * (contacts.length - 1))) % contacts.length;
    ping(i);
  };
  ASH.bands.start(scene, () => setTimeout(() => { ping(0); setInterval(pingRandom, PING_EVERY); }, 250));
})();
