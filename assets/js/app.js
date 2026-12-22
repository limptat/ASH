/* ──────────────────────────────────────────────────────────────────────────
   ASH — shared app code (prototype), on every page

   Where a product's sign-in link goes:
     online              the href in the page (the product's login page on claude.ai)
     opened from disk    data-local, the login page in the product's folder next to ASH
                         (~/Desktop/ASH, arah, airov, seabedAI, SmartGeoRisk), so the
                         whole set works offline

   The menus in the header. A button with data-opens="<id>" opens the menu with that id:
     #products-menu      the four products, under the header. It also opens when the mouse
                         rests on Products, and closes when it leaves
     #site-menu          everything, on small screens
   One menu is open at a time. Escape, a click outside, a chosen link or tabbing out
   closes it. A button with data-choose opens the products from anywhere on the page.

   The header is see-through: over a dark ground (the SeabedAI and Smart GeoRisk headers,
     the footer) it takes the dark colours, so its logo and words can be read by day too.
   It moves out of the way when you scroll down (data-away) and comes back when you scroll
     up, or tab into it. At the top of the page, and while a menu is open, it is always there.

   Angular mapping
     A PRODUCTS array (key, name, about, url), with the urls taken from
     environment.ts; data-local goes away. The open menu, the ground under the
     header and data-away are signals in <app-site-header>, with <app-products-menu> and <app-site-menu>.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  if (location.protocol === 'file:') document.querySelectorAll('a[data-local]').forEach((link) => { link.href = link.dataset.local; });

  let open = null, pinned = false, timer = 0;       // the button of the open menu. pinned: opened by a click, so the mouse may leave it

  const header = document.querySelector('.site-header');
  let last = scrollY;
  const follow = () => {
    const y = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));   // not the bounce past the ends
    const stay = open || y < header.offsetHeight;
    if (!stay && Math.abs(y - last) < 6) return;     // a tremble is not a scroll
    header.toggleAttribute('data-away', !stay && y > last);
    last = y;
  };
  addEventListener('scroll', follow, { passive: true });
  header.addEventListener('focusin', () => {         // the keyboard reached it: show it, and keep the page where it is
    if (!header.hasAttribute('data-away')) return;
    const y = last;
    header.removeAttribute('data-away');
    requestAnimationFrame(() => { scrollTo({ top: y, behavior: 'instant' }); last = y; });
  });

  const pill = document.querySelector('.site-pill'), dark = document.querySelectorAll('.band[data-color-mode="dark"], .site-footer');
  if (pill && dark.length) {
    let due = false;
    const look = () => {
      due = false;
      const y = pill.offsetTop + pill.offsetHeight / 2;     // where it stands when it is there
      const deep = [...dark].some((el) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
      if (deep !== (pill.dataset.colorMode === 'dark')) deep ? pill.dataset.colorMode = 'dark' : delete pill.dataset.colorMode;
    };
    const soon = () => { if (!due) { due = true; requestAnimationFrame(look); } };
    addEventListener('scroll', soon, { passive: true });
    addEventListener('resize', soon);
    look();
  }

  const buttons = [...document.querySelectorAll('[data-opens]')];
  const menuOf = (button) => document.getElementById(button.dataset.opens);
  function hide(refocus = false) {
    clearTimeout(timer);
    if (!open) return;
    const button = open; open = null;
    menuOf(button).hidden = true; button.setAttribute('aria-expanded', 'false');
    if (refocus) button.focus();
  }
  function show(button, pin = true) {
    clearTimeout(timer);
    if (open !== button) hide();
    open = button; pinned = pin;
    follow();                                       // bring the header back if it is away
    menuOf(button).hidden = false; button.setAttribute('aria-expanded', 'true');
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => { if (open === button && pinned) hide(); else show(button); });
    menuOf(button).addEventListener('click', (event) => { if (event.target.closest('a[href]')) hide(); });
  });

  // Products also opens on hover, with a short wait so passing over it does nothing
  document.querySelectorAll('[data-hover]').forEach((button) => [button, menuOf(button)].forEach((el) => {
    el.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(timer);
      if (open !== button) timer = setTimeout(() => show(button, false), 110);
    });
    el.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(timer);
      if (open === button && !pinned) timer = setTimeout(hide, 220);
    });
  }));

  // Choose your product: the products menu, or on small screens the menu that holds them
  document.querySelectorAll('[data-choose]').forEach((choose) => choose.addEventListener('click', (event) => {
    event.stopPropagation();
    const button = buttons.find((b) => b.offsetParent && menuOf(b).querySelector('[data-product]'));
    if (!button) return;
    show(button);
    menuOf(button).querySelector('[data-product]').focus({ preventScroll: true });
  }));

  const outside = (target) => open && !open.contains(target) && !menuOf(open).contains(target);
  document.addEventListener('click', (event) => { if (outside(event.target)) hide(); });
  document.addEventListener('focusin', (event) => { if (outside(event.target)) hide(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hide(true); });
  addEventListener('resize', () => { if (open && !open.offsetParent) hide(); });
})();
