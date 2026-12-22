/* ──────────────────────────────────────────────────────────────────────────
   ASH — shared app code (prototype)

   Where a product link goes:
     online              the href in index.html (the product's page on claude.ai)
     opened from disk    data-local, the product's login page in the folder next to ASH
                         (~/Desktop/ASH, arah, airov, seabedAI, SmartGeoRisk), so the
                         whole set works offline

   Angular mapping
     A PRODUCTS array (key, name, about, url) in the gateway feature, with the
     urls taken from environment.ts. data-local goes away.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  if (location.protocol !== 'file:') return;
  document.querySelectorAll('a[data-local]').forEach((link) => { link.href = link.dataset.local; });
})();
