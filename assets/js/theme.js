/* ──────────────────────────────────────────────────────────────────────────
   ASH colour mode — light (default) or dark

   Load this in <head>, before the stylesheet, so a page never flashes the
   wrong mode. It sets data-color-mode on <html>; the colour tokens in
   src/styles.css follow that attribute.

   The website opens in light, every time. A choice holds while you look around:
   on every page, after a reload and with Back, until it is changed again. It ends
   with the visit, so the next time the website is opened it is light (VISIT, below).
   It is kept in sessionStorage, "ash.colorMode". Links carry it as well
   (page.html#dark), so it also arrives in a new tab, in the Design Docs, and where
   storage is blocked. A link needs nothing for that; for location.href = … in a
   script, use ASH.colorMode.carry(url).
   The Design Docs have VISIT off: they remember a choice for good, in localStorage,
   "ash-family.colorMode".

   The four platforms keep a mode of their own, apart from the website's:
     <html data-own-mode>         a platform page: its choice is remembered for that platform only
     <html data-own-mode="dark">  the login page: always opens in this mode (ARAH's in light). A switch
                                  made there holds in that tab, and goes along when you sign in
     <a data-own-mode …>          a link to such a page: it does not take the mode along

   Markup for the switch (any number per page):
     <div class="mode-switch" role="group" aria-label="Colour mode">
       <button type="button" data-set-mode="light" aria-pressed="false" …>…</button>
       <button type="button" data-set-mode="dark"  aria-pressed="true"  …>…</button>
     </div>

   Angular mapping
     ThemeService   → a mode signal; an effect writes data-color-mode and the
                      theme-color meta, and persists the choice
     <app-mode-switch> → the two buttons above
     The first-paint part becomes a short <script> in the <head> of index.html.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const KEY = 'ash.colorMode';
  const FAMILY = 'ash-family.colorMode';
  const MODES = ['dark', 'light'];
  const DEFAULT = 'light';
  const VISIT = true;                                                                       // every visit opens in DEFAULT. false: the last choice is kept for good
  const THEME_COLOR = { dark: '#020A1C', light: '#F4F8FA' };
  const root = document.documentElement;
  const listeners = new Set();

  const own = 'ownMode' in root.dataset;                                                    // a platform page: apart from the family
  const opens = MODES.includes(root.dataset.ownMode) ? root.dataset.ownMode : null;         // the login page: always opens in this mode
  const visit = VISIT && !own;
  const KEYS = own ? [`${KEY}.platform`] : visit ? [KEY] : [FAMILY, KEY];

  const read = (area, key) => { try { const v = window[area].getItem(key); return MODES.includes(v) ? v : null; } catch { return null; } };
  const stored = () => KEYS.map((key) => read(opens || visit ? 'sessionStorage' : 'localStorage', key)).find(Boolean)
    || (MODES.includes(history.state?.colorMode) ? history.state.colorMode : null);
  const keep = (mode) => { if (own) try { sessionStorage.setItem(KEYS[0], mode); } catch {} };   // for the login page in this tab
  const store = (mode) => {
    for (const key of KEYS) try { window[visit ? 'sessionStorage' : 'localStorage'].setItem(key, mode); } catch {}
    keep(mode);
    try { history.replaceState({ ...history.state, colorMode: mode }, ''); } catch {}   // for a reload, and Back, where storage is blocked
  };

  const get = () => (root.dataset.colorMode === 'light' ? 'light' : 'dark');

  function syncControls(mode = get()) {
    document.querySelectorAll('[data-set-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.setMode === mode));
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = THEME_COLOR[mode];
  }

  function apply(mode, { animate = true } = {}) {
    if (animate) root.classList.add('mode-switching');
    root.dataset.colorMode = mode;
    syncControls(mode);
    listeners.forEach((fn) => { try { fn(mode); } catch (err) { console.error(err); } });
    if (animate) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('mode-switching')));
  }

  function set(mode) {
    if (!MODES.includes(mode)) return;
    chosen = mode;
    store(mode);
    if (mode !== get()) apply(mode);
  }
  const toggle = () => set(get() === 'dark' ? 'light' : 'dark');
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  // The mode a link brought along: page.html#dark, or page.html#place~dark. It is taken off the address again.
  function arrived() {
    const [, place, mode] = location.hash.match(/^#(?:(.*)~)?(dark|light)$/) || [];
    if (mode) try { history.replaceState(history.state, '', location.pathname + location.search + (place ? `#${place}` : '')); } catch {}
    return mode || null;
  }

  // The same address with the mode on it: for the pages next to this one, and for the other sites of the ASH family.
  function carry(href, always = false) {
    let url;
    try { url = new URL(href, location.href); } catch { return href; }
    const family = !own && /^https:\/\/claude\.ai\/(code\/)?artifact\//.test(url.href);
    const page = url.protocol === location.protocol && url.host === location.host && url.pathname + url.search !== location.pathname + location.search && /(\/|\.html|\/[^/.]+)$/.test(url.pathname);   // a page: a folder, page.html, or page (online, see app.js)
    if (!family && !page) return href;
    if (!chosen && !family && !always && !opens) return href;
    const place = url.hash.slice(1).replace(/(^|~)(dark|light)$/, '');
    url.hash = (place ? `${place}~` : '') + get();
    return url.href;
  }

  // A visit starts when the page is opened from outside: an address, a bookmark, a link on another site.
  // Not with Back, a reload, or a link on these pages.
  function starts() {
    if (performance.getEntriesByType?.('navigation')[0]?.type !== 'navigate') return false;
    try { return new URL(document.referrer).origin !== location.origin; } catch { return true; }
  }

  // Before first paint
  let chosen = arrived();
  if (chosen && !opens) store(chosen);
  else if (visit && starts()) try { sessionStorage.removeItem(KEY); } catch {}
  else chosen = stored();
  apply(chosen || opens || DEFAULT, { animate: false });

  // Switch buttons (delegated, so it works for markup added later)
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-set-mode]');
    if (button) set(button.dataset.setMode);
  });
  document.addEventListener('DOMContentLoaded', () => syncControls());

  // Every link takes the mode along, just before it is followed. Not to a page with a mode of its own (data-own-mode)
  const send = (event) => {
    if (event.type === 'keydown' && event.key !== 'Enter') return;
    const link = event.target.closest?.('a[href]:not([download])');
    if (link && typeof link.href === 'string' && !('ownMode' in link.dataset)) { const to = carry(link.href, 'local' in link.dataset); if (to !== link.href) link.href = to; }
  };
  for (const type of ['pointerdown', 'keydown', 'click']) window.addEventListener(type, send, true);

  // Chosen in another tab (not on the website: there each visit has its own), or on a page you come back from with Back
  const follow = (mode) => { if (!MODES.includes(mode)) return; chosen = mode; keep(mode); if (mode !== get()) apply(mode); };
  window.addEventListener('storage', (event) => { if (!opens && !visit && KEYS.includes(event.key)) follow(event.newValue); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) follow(stored()); });
  window.addEventListener('hashchange', () => { const mode = arrived(); if (mode && !opens) set(mode); });

  window.ASH = { ...(window.ASH || {}), colorMode: { get, set, toggle, subscribe, carry } };
})();
