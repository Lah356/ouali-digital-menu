import { assetPath, httpsUrl, languageCode, languages, localized, menuMetadata } from './content.mjs';
import { icon } from './icons.mjs';

const byId = (id) => document.getElementById(id);
const root = document.documentElement;
const getText = (key) => translations[language]?.[key] ?? translations.fr?.[key] ?? '';
const local = (value) => localized(value, language, languageCode(restaurant.defaultLanguage));
const storageKey = 'ouali-digital.menu-language:' + new URL('.', location.href).pathname;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const imageFallback = 'assets/food/placeholder.webp';
const dialog = byId('dish-dialog');
const menuItems = byId('menu-items');
const featuredItems = byId('featured-items');
const track = byId('category-track');
const categoryBar = byId('category-bar');
const search = byId('menu-search');
const searchClear = byId('search-clear');
const statusPanel = byId('menu-state');
const resultCount = byId('result-count');
const languagePicker = byId('language');

let restaurant = {};
let translations = {};
let language = 'fr';
let categories = [];
let items = [];
let selected = 'all';
let loadState = 'loading';
let trigger;
let numberFormat = new Intl.NumberFormat('fr-MA');
let offerRefresh;

function make(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function glyph(name) {
  const node = make('span', 'icon');
  node.append(icon(name));
  return node;
}

function animate(target, from, duration = .26, stagger = 0) {
  if (!reducedMotion.matches && window.gsap && target) {
    gsap.from(target, { ...from, duration, stagger, ease: 'power2.out', clearProps: 'opacity,transform', overwrite: 'auto' });
  }
}

function loadLanguage() {
  try {
    const stored = localStorage.getItem(storageKey);
    if (Object.hasOwn(languages, stored)) return stored;
  } catch {
    // Browser storage can be disabled while the menu remains usable.
  }
  return languageCode(restaurant.defaultLanguage);
}

function setLanguage(next) {
  language = languageCode(next);
  root.lang = language;
  root.dir = languages[language].dir;
  numberFormat = new Intl.NumberFormat(languages[language].locale, { maximumFractionDigits: 2 });
  byId('language-current').textContent = language.toUpperCase();
  document.querySelectorAll('[data-language]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  });
  document.querySelectorAll('[data-text]').forEach((node) => {
    const value = getText(node.dataset.text);
    if (value) node.textContent = value;
  });
  document.querySelectorAll('[data-label]').forEach((node) => {
    const value = getText(node.dataset.label);
    if (value) node.setAttribute('aria-label', value);
  });
  if (getText('searchPlaceholder')) search.placeholder = getText('searchPlaceholder');
  renderBrand();
  if (loadState === 'ready') {
    renderCategories();
    renderFeatured();
    renderMenu();
  } else if (loadState === 'error') {
    renderError();
  }
}

function setMeta(key, value, property = 'name') {
  if (typeof value === 'string' && value) {
    document.querySelector('meta[' + property + '="' + key + '"]')?.setAttribute('content', value);
  }
}

function renderBrand() {
  if (!restaurant.name) return;

  document.querySelectorAll('[data-brand-wordmark]').forEach((node) => {
    node.textContent = local(restaurant.wordmark) || restaurant.name;
  });
  document.querySelectorAll('[data-brand-tagline]').forEach((node) => {
    node.textContent = local(restaurant.tagline);
    node.hidden = !node.textContent;
  });

  const logo = assetPath(restaurant.logo);
  for (const image of document.querySelectorAll('[data-brand-logo]')) {
    image.hidden = !logo;
    if (logo && image.getAttribute('src') !== logo) image.src = logo;
  }
  if (logo) document.querySelector('link[rel="icon"]').href = logo;
  for (const [key, property] of Object.entries({
    accent: '--accent', onAccent: '--on-accent', hero: '--hero', onHero: '--on-hero',
    ink: '--ink', muted: '--muted', background: '--background', surface: '--surface',
    line: '--line', price: '--price',
  })) {
    const color = restaurant.colors?.[key];
    if (/^#[\da-f]{6}$/i.test(color)) root.style.setProperty(property, color);
  }

  const title = local(restaurant.hero?.title);
  const titleParts = Array.isArray(title) ? title : [title];
  if (titleParts[0]) {
    byId('hero-title').replaceChildren(...titleParts.filter(Boolean).map((line) => make('span', '', line)));
  }
  byId('hero-eyebrow').lastElementChild.textContent = local(restaurant.hero?.eyebrow);
  byId('hero-description').textContent = local(restaurant.hero?.description);

  const heroMedia = document.querySelector('.hero-media');
  const heroImage = heroMedia.querySelector('img');
  const source = heroMedia.querySelector('source');
  const heroPath = assetPath(restaurant.heroImage?.src);
  const mobilePath = assetPath(restaurant.heroImage?.small);
  heroImage.alt = local(restaurant.heroImage?.alt);
  if (heroPath !== heroMedia.dataset.src || mobilePath !== heroMedia.dataset.small) {
    heroImage.hidden = !heroPath;
    heroMedia.dataset.src = heroPath;
    heroMedia.dataset.small = mobilePath;
    if (heroPath && heroPath !== heroImage.getAttribute('src')) heroImage.src = heroPath;
    if (mobilePath && heroPath) source.srcset = mobilePath;
    else source.removeAttribute('srcset');
  }
  const position = restaurant.heroImage?.position;
  if (/^(?:left|center|right|\d{1,3}%)(?: (?:top|center|bottom|\d{1,3}%))?$/.test(position)) {
    heroMedia.style.setProperty('--hero-position', position);
  }

  byId('restaurant-hours').textContent = local(restaurant.hours);
  document.querySelector('.footer-hours').hidden = !byId('restaurant-hours').textContent;
  const credit = byId('studio-link');
  const creditUrl = httpsUrl(restaurant.creditUrl);
  if (creditUrl) credit.href = creditUrl;
  else credit.removeAttribute('href');
  document.querySelectorAll('[data-demo]').forEach((node) => {
    node.hidden = restaurant.demo === false;
  });

  const meta = menuMetadata(restaurant, translations, language);
  document.title = meta.title;
  setMeta('description', meta.description);
  setMeta('theme-color', meta.theme);
  setMeta('robots', meta.robots);
  setMeta('og:locale', languages[language].social, 'property');
  setMeta('og:site_name', restaurant.name, 'property');
  setMeta('og:title', meta.title, 'property');
  setMeta('og:description', meta.description, 'property');
  setMeta('og:image', meta.image, 'property');
  setMeta('og:image:alt', meta.imageAlt, 'property');
  if (meta.siteUrl) {
    const canonical = document.querySelector('link[rel="canonical"]') ?? make('link');
    canonical.rel = 'canonical';
    canonical.href = meta.siteUrl;
    if (!canonical.isConnected) document.head.append(canonical);
  }
}

function validPrice(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function available(item) {
  return item.available !== false;
}

function dateValue(value, fallback) {
  return value === undefined ? fallback : Date.parse(value);
}

function activeOffer(entry, now = Date.now()) {
  const offer = entry.offer;
  if (restaurant.demo !== false || offer?.enabled !== true || !validPrice(offer.newPrice)) return null;
  if (offer.oldPrice !== entry.price || offer.newPrice >= offer.oldPrice) return null;
  const starts = dateValue(offer.startsAt, -Infinity);
  const ends = dateValue(offer.endsAt, Infinity);
  return starts <= now && now < ends ? offer : null;
}

function watchOfferDates() {
  clearTimeout(offerRefresh);
  if (restaurant.demo !== false) return;

  const now = Date.now();
  const future = items.flatMap((item) => item.sizes.length ? item.sizes : [item])
    .filter((entry) => entry.offer?.enabled === true)
    .flatMap(({ offer }) => [Date.parse(offer.startsAt), Date.parse(offer.endsAt)])
    .filter((timestamp) => timestamp > now);
  if (!future.length) return;

  offerRefresh = setTimeout(() => {
    renderFeatured();
    renderMenu();
    if (dialog.open) {
      const item = items.find(({ id }) => id === byId('dish-details').dataset.item);
      if (item) renderDetails(item);
    }
    watchOfferDates();
  }, Math.min(Math.min(...future) - now + 25, 2_147_483_647));
}

function currencyLabel() {
  const currency = /^[A-Z]{3}$/.test(restaurant.currency) ? restaurant.currency : 'MAD';
  return currency === 'MAD' && language === 'ar' ? 'د.م.' : currency;
}

function money(amount, prominent = false) {
  const value = make('bdi', 'price-value');
  value.append(make('span', prominent ? 'price-amount' : '', numberFormat.format(amount)), ' ', make('span', 'price-currency', currencyLabel()));
  return value;
}

function priceLine(entry, from = false, prominent = true) {
  const value = make('span', 'price');
  const offer = activeOffer(entry);
  if (from) value.append(make('span', 'price-from', getText('from')));
  if (offer) {
    const previous = make('del', 'price-old');
    previous.append(make('span', 'visually-hidden', getText('oldPrice') + ' '), money(offer.oldPrice));
    value.append(previous, make('span', 'visually-hidden', getText('newPrice') + ' '));
  }
  value.append(money(offer?.newPrice ?? entry.price, prominent));
  return value;
}

function basePrice(item) {
  const amount = (entry) => activeOffer(entry)?.newPrice ?? entry.price;
  return item.sizes.reduce((lowest, size) => !lowest || amount(size) < amount(lowest) ? size : lowest, null) ?? item;
}

function badge(key) {
  const status = make('span', 'pill pill-' + key);
  if (key === 'best') status.append(glyph('bolt'));
  status.append(getText(key));
  return status;
}

function foodMedia(item, detail = false) {
  const media = make('div', detail ? 'card-media detail-media' : 'card-media');
  const img = make('img');
  img.alt = '';
  img.width = 506;
  img.height = 506;
  img.decoding = 'async';
  if (!detail) img.loading = 'lazy';

  const image = assetPath(item.image);
  if (!image) img.classList.add('is-placeholder');
  img.addEventListener('error', () => {
    if (!img.classList.contains('is-placeholder')) {
      img.classList.add('is-placeholder');
      img.src = imageFallback;
    } else {
      img.hidden = true;
    }
  });
  img.addEventListener('load', () => animate(img, { opacity: .76 }), { once: true });
  img.src = image || imageFallback;
  media.append(img);
  return media;
}

function card(item, featured = false) {
  const article = make('article', featured ? 'dish-card' : 'dish-card menu-card');
  const media = foodMedia(item);
  const badges = make('div', 'card-badges');
  if (item.bestSeller === true) badges.append(badge('best'));
  if (!available(item)) badges.append(badge('unavailable'));
  if (badges.childElementCount) media.append(badges);

  const body = make('div', 'card-body');
  const bottom = make('div', 'card-bottom');
  const hasSizes = item.sizes.length > 0;
  bottom.append(priceLine(basePrice(item), hasSizes));

  const button = make('button', 'card-trigger');
  button.type = 'button';
  button.dataset.dish = item.id;
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', getText('details').replace('{name}', () => local(item.name)));
  const arrow = make('span', 'card-arrow');
  arrow.append(glyph('arrow'));
  arrow.setAttribute('aria-hidden', 'true');
  button.append(arrow);
  body.append(make(featured ? 'h3' : 'h4', 'card-title', local(item.name)), make('p', 'card-description', local(item.description)));
  if (hasSizes) {
    const sizes = make('ul', 'card-sizes');
    sizes.setAttribute('aria-label', getText('sizes'));
    for (const size of item.sizes) {
      const row = make('li');
      row.append(make('bdi', '', size.label), priceLine(size, false, false));
      sizes.append(row);
    }
    body.append(sizes);
  }
  if (item.extras.length) {
    const extras = make('ul', 'card-extras');
    extras.setAttribute('aria-label', getText('extras'));
    for (const extra of item.extras) {
      const row = make('li');
      row.append('+ ', make('span', '', local(extra.name)), ' ', money(extra.price));
      extras.append(row);
    }
    body.append(extras);
  }
  if (available(item)) {
    const status = make('span', 'card-meta');
    status.append(make('span', 'status-dot'), getText('available'));
    bottom.append(status);
  }
  body.append(bottom);
  article.append(media, body, button);
  return article;
}

function renderFeatured() {
  const featured = items.filter((item) => item.bestSeller === true);
  const section = byId('best-sellers');
  section.hidden = !featured.length;
  section.removeAttribute('data-loading');
  byId('nav-featured').hidden = !featured.length;
  featuredItems.replaceChildren(...featured.map((item) => card(item, true)));
  featuredItems.setAttribute('aria-busy', 'false');
}

function categoryButton(id, name, glyphName) {
  const button = make('button', 'category-button');
  button.type = 'button';
  button.dataset.category = id;
  button.setAttribute('aria-pressed', String(id === selected));
  button.append(glyph(glyphName), make('span', '', name));
  return button;
}

function renderCategories() {
  const activeCategories = categories.filter(({ id }) => items.some((item) => item.category === id));
  track.replaceChildren(
    categoryButton('all', getText('all'), 'all'),
    ...activeCategories.map(({ id, name, icon: glyphName }) => categoryButton(id, local(name), glyphName)),
  );
  categoryBar.hidden = !activeCategories.length;
}

function normalize(text) {
  return String(text).normalize('NFKD').toLocaleLowerCase(languages[language].locale)
    .replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ـ/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function renderMenu(withMotion = false) {
  const filter = normalize(search.value);
  const tokens = filter ? filter.split(' ') : [];
  const groups = [];
  let count = 0;
  for (const category of categories) {
    if (selected !== 'all' && category.id !== selected) continue;
    const dishes = items.filter((item) => {
      if (item.category !== category.id) return false;
      const words = normalize([local(item.name), local(item.description), local(category.name)].join(' '));
      return tokens.every((token) => words.includes(token));
    });
    if (!dishes.length) continue;
    count += dishes.length;
    const group = make('section', 'menu-group');
    const grid = make('div', 'menu-grid');
    grid.append(...dishes.map((item) => card(item)));
    group.append(make('h3', '', local(category.name)), grid);
    groups.push(group);
  }

  menuItems.replaceChildren(...groups);
  menuItems.setAttribute('aria-busy', 'false');
  resultCount.textContent = filter ? getText(count === 1 ? 'resultOne' : 'resultMany').replace('{count}', numberFormat.format(count)) : '';
  searchClear.hidden = !search.value;
  statusPanel.hidden = count > 0;
  if (!count && items.length) {
    const reset = make('button', '', getText('reset'));
    reset.type = 'button';
    reset.addEventListener('click', () => {
      selected = 'all';
      search.value = '';
      updateCategorySelection();
      renderMenu();
      search.focus();
    });
    statusPanel.replaceChildren(make('strong', '', getText('emptyTitle')), make('p', '', getText('emptyText')), reset);
  } else if (!items.length) {
    statusPanel.replaceChildren(make('p', '', getText('noDishes')));
  }
  if (withMotion && groups.length) animate(groups, { y: 6, opacity: .83 });
}

function updateCategorySelection() {
  for (const button of track.children) {
    button.setAttribute('aria-pressed', String(button.dataset.category === selected));
  }
}

function detailList(title, entries, label) {
  const section = make('section', 'detail-list');
  const list = make('dl');
  for (const entry of entries) {
    const row = make('div');
    const price = make('dd');
    price.append(priceLine(entry, false, false));
    row.append(make('dt', '', label(entry)), price);
    list.append(row);
  }
  section.append(make('h3', '', title), list);
  return section;
}

function renderDetails(item) {
  const container = byId('dish-details');
  container.dataset.item = item.id;
  const body = make('div', 'detail-body');
  const tags = make('div', 'detail-tags');
  if (item.bestSeller === true) tags.append(badge('best'));
  tags.append(badge(available(item) ? 'available' : 'unavailable'));
  const title = make('h2', 'detail-title', local(item.name));
  title.id = 'dish-title';
  body.append(tags, title, make('p', 'detail-description', local(item.description)), priceLine(basePrice(item), item.sizes.length > 0));
  if (item.sizes.length) body.append(detailList(getText('sizes'), item.sizes, ({ label }) => label));
  if (item.extras.length) body.append(detailList(getText('extras'), item.extras, ({ name }) => local(name)));
  if (restaurant.demo !== false) body.append(make('p', 'detail-demo', getText('demoDetails')));
  container.replaceChildren(foodMedia(item, true), body);
}

async function getJSON(path) {
  const response = await fetch(path, { cache: 'no-cache', signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error('Could not load ' + path);
  return response.json();
}

const validId = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);
const validText = (value) => typeof value === 'string' || (value && typeof value === 'object' && !Array.isArray(value));

function validateMenu(data) {
  if (!Array.isArray(data?.categories) || !Array.isArray(data?.items)) throw new Error('Invalid menu');
  const seen = new Set(['all']);
  const knownCategories = data.categories.filter((category) => {
    if (!validId(category?.id) || seen.has(category.id) || !validText(category.name)) return false;
    seen.add(category.id);
    return true;
  });
  seen.delete('all');
  const dishIds = new Set();
  const dishes = [];
  for (const item of data.items) {
    if (!validId(item?.id) || dishIds.has(item.id) || !seen.has(item.category) || !validText(item.name) || !validPrice(item.price)) continue;
    dishIds.add(item.id);
    const sizes = Array.isArray(item.sizes) ? item.sizes.filter((size) => typeof size?.label === 'string' && validPrice(size.price)) : [];
    const extras = Array.isArray(item.extras) ? item.extras.filter((extra) => validText(extra?.name) && validPrice(extra.price)) : [];
    dishes.push({ ...item, sizes, extras });
  }
  if (data.items.length && !dishes.length) throw new Error('No valid dishes');
  return { categories: knownCategories, items: dishes };
}

function renderError() {
  byId('best-sellers').hidden = true;
  byId('nav-featured').hidden = true;
  menuItems.setAttribute('aria-busy', 'false');
  statusPanel.hidden = false;
  const retry = make('button', '', getText('retry') || 'Réessayer');
  retry.type = 'button';
  retry.addEventListener('click', initialize, { once: true });
  statusPanel.replaceChildren(
    make('strong', '', getText('loadError') || 'Impossible de charger la carte'),
    make('p', '', getText('loadHint') || 'Vérifiez votre connexion et réessayez.'),
    retry,
  );
}

async function initialize() {
  loadState = 'loading';
  statusPanel.hidden = false;
  statusPanel.replaceChildren(make('p', '', getText('loading') || 'Chargement de la carte…'));
  menuItems.setAttribute('aria-busy', 'true');
  const [branding, copy, menu] = await Promise.allSettled([
    getJSON('restaurant.json'), getJSON('translations.json'), getJSON('menu.json'),
  ]);
  const validBranding = branding.status === 'fulfilled' && typeof branding.value?.name === 'string';
  const validTranslations = copy.status === 'fulfilled' && copy.value?.fr && copy.value?.ar && copy.value?.en;
  if (validBranding) restaurant = branding.value;
  if (validTranslations) translations = copy.value;
  try {
    if (!validBranding || !validTranslations || menu.status !== 'fulfilled') throw new Error('Incomplete menu data');
    ({ categories, items } = validateMenu(menu.value));
    loadState = 'ready';
    byId('search-box').hidden = !items.length;
    watchOfferDates();
  } catch {
    loadState = 'error';
  }
  setLanguage(loadLanguage());
}

document.querySelectorAll('[data-icon]').forEach((node) => {
  node.setAttribute('aria-hidden', 'true');
  node.append(icon(node.dataset.icon));
});

document.querySelectorAll('[data-brand-logo]').forEach((image) => {
  image.addEventListener('error', () => { image.hidden = true; });
});

const heroPicture = document.querySelector('.hero-media');
const heroPhoto = heroPicture.querySelector('img');
function heroFallback() {
  const source = heroPicture.querySelector('source[srcset]');
  if (source && heroPhoto.currentSrc === new URL(source.srcset, location.href).href) {
    source.removeAttribute('srcset');
  } else {
    heroPhoto.hidden = true;
  }
}
heroPhoto.addEventListener('error', heroFallback);
if (heroPhoto.complete && !heroPhoto.naturalWidth) heroFallback();

languagePicker.addEventListener('click', (event) => {
  const button = event.target.closest('[data-language]');
  if (!button) return;
  const next = languageCode(button.dataset.language);
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // A language change does not depend on browser storage.
  }
  setLanguage(next);
  languagePicker.open = false;
  languagePicker.querySelector('summary').focus();
});
document.addEventListener('click', (event) => {
  if (languagePicker.open && !languagePicker.contains(event.target)) languagePicker.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && languagePicker.open) {
    languagePicker.open = false;
    languagePicker.querySelector('summary').focus();
  }
});

track.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (!button || button.dataset.category === selected) return;
  const pinned = categoryBar.getBoundingClientRect().top <= 1;
  selected = button.dataset.category;
  updateCategorySelection();
  renderMenu(true);
  if (pinned) (menuItems.firstElementChild ?? statusPanel).scrollIntoView({ block: 'start' });
});

search.addEventListener('input', () => renderMenu());
searchClear.addEventListener('click', () => {
  search.value = '';
  renderMenu();
  search.focus();
});

function openDish(event) {
  const button = event.target.closest('[data-dish]');
  if (!button) return;
  const item = items.find(({ id }) => id === button.dataset.dish);
  if (!item) return;
  trigger = button;
  renderDetails(item);
  dialog.showModal();
  dialog.scrollTop = 0;
  animate(dialog, { y: 9, opacity: .9 });
}

featuredItems.addEventListener('click', openDish);
menuItems.addEventListener('click', openDish);
byId('dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
});
dialog.addEventListener('close', () => {
  const target = trigger?.isConnected
    ? trigger
    : document.querySelector('[data-dish="' + trigger?.dataset.dish + '"]') ?? search;
  target.focus({ preventScroll: true });
});

initialize();
requestAnimationFrame(() => animate(document.querySelector('.hero-content').children, { y: 12, opacity: .75 }, .36, .045));
