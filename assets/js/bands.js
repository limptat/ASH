/* ──────────────────────────────────────────────────────────────────────────
   ASH — is a product's graphic on screen?

   The header of a product page (.band) and that product's card on the home page
   (.tile) carry the moving graphic of the product's login page. The graphic starts
   when a quarter of it is in view, rests while you read further down, and goes on
   when you are back. Load this before scene-*.js.

     ASH.bands.start(el, fn)   run fn once, when the header or card around el is first seen
     ASH.bands.away(el)        true while that header or card is off screen
     ASH.bands.words(el)       the box around its logo, line and button, which lie on the graphic. In a card: around its logo
   A header or card that waits has the class .is-away, which also pauses its CSS
   animations (src/styles.css).

   Angular mapping
     @defer (on viewport) around the graphic in <app-product-header>, and an
     IntersectionObserver in its directive for the rest.
   ────────────────────────────────────────────────────────────────────────── */
(() => {
  const waiting = new Map([...document.querySelectorAll('.band, .tile')].map((band) => [band, []]));
  const watch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
    const todo = waiting.get(target), show = todo ? intersectionRatio >= 0.25 : isIntersecting;
    target.classList.toggle('is-away', !show);
    if (show && todo) { waiting.delete(target); todo.forEach((fn) => fn()); }
  }), { threshold: [0, 0.25] });
  waiting.forEach((_, band) => { band.classList.add('is-away'); watch.observe(band); });

  const bandOf = (el) => el.closest('.band, .tile');
  window.ASH = { ...(window.ASH || {}), bands: {
    start: (el, fn) => { const todo = waiting.get(bandOf(el)); if (todo) todo.push(fn); else fn(); },
    away: (el) => bandOf(el).classList.contains('is-away'),
    words: (el) => {
      const body = bandOf(el).querySelector('.band-body, .tile-name');
      const boxes = (body.matches('.tile-name') ? [body] : [...body.children]).map((part) => part.getBoundingClientRect());
      return { left: Math.min(...boxes.map((b) => b.left)), top: Math.min(...boxes.map((b) => b.top)), right: Math.max(...boxes.map((b) => b.right)), bottom: Math.max(...boxes.map((b) => b.bottom)) };
    },
  } };
})();
