/* ──────────────────────────────────────────────────────────────────────────
   ASH — shared app code (prototype), on every page

   Where a product link goes:
     online              the href in the page (the product's page on claude.ai)
     opened from disk    data-local, the product's login page in the folder next to ASH
                         (~/Desktop/ASH, arah, airov, seabedAI, SmartGeoRisk), so the
                         whole set works offline
   The site menu on small screens: the button in the header opens and closes it.

   Angular mapping
     A PRODUCTS array (key, name, about, url), with the urls taken from
     environment.ts; data-local goes away. The menu is a signal in <app-site-header>.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  if (location.protocol === 'file:') document.querySelectorAll('a[data-local]').forEach((link) => { link.href = link.dataset.local; });

  const button = document.querySelector('[data-menu-button]'), menu = document.getElementById('site-menu');
  if (!button || !menu) return;
  const show = (open) => { button.setAttribute('aria-expanded', String(open)); menu.hidden = !open; };
  button.addEventListener('click', () => show(menu.hidden));
  menu.addEventListener('click', (event) => { if (event.target.closest('a')) show(false); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !menu.hidden) { show(false); button.focus(); } });
  document.addEventListener('click', (event) => { if (!menu.hidden && !event.target.closest('.site-header')) show(false); });
  matchMedia('(min-width: 48rem)').addEventListener('change', (event) => { if (event.matches) show(false); });
})();
