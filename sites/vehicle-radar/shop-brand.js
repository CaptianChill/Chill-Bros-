// Applies a shop's own logo and brand color on the pages its team and customers see.
// window.applyShopBrand({ name, logo_url, brand_color }, imgElement)
(function () {
  const VP = /v\s*performance/i;
  const DEFAULT_COLOR = '#d8b56b';
  const safeLogo = (u) => typeof u === 'string' && (/^https:\/\//i.test(u) || /^\/(?:img|brand)\/[\w.-]+(?:\?v=\d+)?$/.test(u)) ? u : '';
  const hex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '';
  // Relative luminance, so a dark brand color never ends up behind dark button text.
  const light = (c) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3;
  };
  window.applyShopBrand = function (shop, img) {
    shop = shop || {};
    const logo = safeLogo(shop.logo_url);
    if (img) {
      if (logo) { img.src = logo; img.hidden = false; img.alt = shop.name || ''; img.onerror = () => { img.hidden = true; }; }
      else if (VP.test(shop.name || '')) { img.hidden = false; img.alt = shop.name; }
      else img.hidden = true;
    }
    const color = hex(shop.brand_color);
    if (color && color !== DEFAULT_COLOR) {
      const root = document.documentElement.style;
      root.setProperty('--shop-accent', color);
      if (light(color)) { root.setProperty('--vp-gold', color); root.setProperty('--vp-gold-grad', color); }
      document.documentElement.classList.add('shop-branded');
    }
  };
})();
