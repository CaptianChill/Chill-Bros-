// BookedUp product brand, powered by Chill Pros. Every page that shows the lockup has
// <div class="bu-lockup" data-bookedup-lockup></div>; this fills it. To rebrand, change
// BRAND below (and colors in bookedup.css). No page markup needs to change.
(function () {
  const BRAND = {
    name: ['Booked', 'Up'],
    poweredBy: 'powered by',
    partner: { name: 'Chill Pros', webp: '/brand/chillpros-logo.webp?v=1', png: '/brand/chillpros-logo.png?v=1', width: 133, height: 120 },
  };
  window.BOOKEDUP = BRAND;
  const fill = (el) => {
    const p = BRAND.partner;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${BRAND.name.join('')}, ${BRAND.poweredBy} ${p.name}`);
    el.innerHTML = `<b class="bu-word" aria-hidden="true">${BRAND.name[0]}<span>${BRAND.name[1]}</span></b>`
      + `<span class="bu-by" aria-hidden="true">${BRAND.poweredBy} <picture><source srcset="${p.webp}" type="image/webp"><img src="${p.png}" alt="${p.name}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"></picture></span>`;
  };
  const run = () => document.querySelectorAll('[data-bookedup-lockup]').forEach(fill);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
