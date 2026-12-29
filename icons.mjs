const paths = {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a16 16 0 0 1 0 18 16 16 0 0 1 0-18Z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  down: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  'up-right': '<path d="M6 18 18 6M8 6h10v10"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  share: '<path d="M12 16V3m-4 4 4-4 4 4M7 11H4v9h16v-9h-3"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  text: '<path d="M4 5h16M4 10h16M4 15h12M4 20h9"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  cart: '<path d="M3 4h2l2.4 11h11l2-7H6"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  spark: '<path fill="currentColor" stroke="none" d="M12 0c.8 8 3.9 11.2 12 12-8.1.8-11.2 4-12 12C11.2 16 8.1 12.8 0 12 8.1 11.2 11.2 8 12 0Z"/>',
  bolt: '<path fill="currentColor" stroke="none" d="M13 2 4 13h7l-1 9 10-12h-7l1-8Z"/>',
  all: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  tacos: '<path d="M3 17a9 9 0 0 1 18 0H3Zm5-5 1-1m3 3 1-1m3-2 1 1"/>',
  burgers: '<path d="M4 9a8 6 0 0 1 16 0H4Zm0 4h16M4 17h16l-2 3H6l-2-3Zm6-11h.01m4 0h.01"/>',
  pizzas: '<path d="M4 5a16 16 0 0 1 16 0l-8 15L4 5Zm2 3a13 13 0 0 1 12 0m-7 3h.01m3 3h.01"/>',
  paninis: '<rect x="3" y="7" width="18" height="10" rx="4"/><path d="m8 9 2 6m3-6 2 6m3-6 1 3"/>',
  sandwichs: '<path d="M3 14 7 7h10l4 7H3Zm1 3h16l-2 3H6l-2-3ZM8 11h.01m4 0h.01m4 0h.01"/>',
  shawarma: '<path d="M7 10 6 4l5 2 2-3 4 3 2-1-2 7-5 9-5-11Zm0 1 10 1m-8 4 5 1"/>',
  formules: '<path d="M3 14a5 4 0 0 1 10 0H3Zm0 3h10m-9 3h8m3-13h6l-1 13h-5m4-13 1-4 2-1"/>',
  supplements: '<path d="M6 11h12l-2 10H8L6 11Zm2 0L7 5l3-1 1 7m0-1V3h3v8m0 0 2-7 3 1-2 6"/>',
  boissons: '<path d="M5 8h14l-2 13H7L5 8Zm9 0 2-5 4-1M6 12h12"/>',
  desserts: '<path d="m8 13 4 8 4-8H8Zm0 0c-4-1-4-6 0-7 0-4 6-4 7 0 4 0 5 6 1 7"/>',
};

const svgNamespace = 'http://www.w3.org/2000/svg';
// Icon markup comes exclusively from this module. Menu data can only select a key.
const parser = new DOMParser();
const templates = new Map();

export function icon(name) {
  const key = Object.hasOwn(paths, name) ? name : 'all';
  if (!templates.has(key)) {
    const markup = '<svg xmlns="' + svgNamespace + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths[key] + '</svg>';
    templates.set(key, parser.parseFromString(markup, 'image/svg+xml').documentElement);
  }
  return document.importNode(templates.get(key), true);
}
