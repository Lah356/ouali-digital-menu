import { assetPath, httpsUrl, languageCode, languages, localized, menuMetadata } from './content.mjs';
import { icon } from './icons.mjs';
import { cartLimit, cartSelection, decodeCart, encodeCart, extraKey, unitCents } from './cart.mjs';

const byId = (id) => document.getElementById(id);
const root = document.documentElement;
const getText = (key) => translations[language]?.[key] ?? translations.fr?.[key] ?? '';
const local = (value) => localized(value, language, languageCode(restaurant.defaultLanguage));
const storagePath = new URL('.', location.href).pathname;
const storageKey = 'ouali-digital.menu-language:' + storagePath;
const cartStorageKey = 'ouali-digital.menu-cart:' + storagePath;
const viewStorageKey = 'ouali-digital.menu-view:' + storagePath;
const availableStorageKey = 'ouali-digital.menu-available:' + storagePath;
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
const cartDialog = byId('cart-dialog');
const cartList = byId('cart-lines');
const cartOpen = byId('cart-open');
const menuCartOpen = byId('menu-cart-open');
const textToggle = byId('text-mode');
const availableToggle = byId('available-only');
const shareDialog = byId('share-dialog');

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
let cart = [];
let cartRestoreNotice = false;
let cartTrigger;
let categoryFrame = 0;
let motionRequested = false;
const requestedView = new URLSearchParams(location.search).get('view');
let textMode = requestedView === 'text' || (requestedView !== 'photos' && readPreference(viewStorageKey) === 'text');
let hideUnavailable = readPreference(availableStorageKey) === 'yes';
root.classList.toggle('text-view', textMode);

function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function savePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* The setting still applies to this page. */ }
}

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
  if (!textMode && !reducedMotion.matches && window.gsap && target) {
    gsap.from(target, { ...from, duration, stagger, ease: 'power2.out', clearProps: 'opacity,transform', overwrite: 'auto' });
  }
}

function loadMotion() {
  if (motionRequested || textMode || reducedMotion.matches) return;
  motionRequested = true;
  const start = performance.now();
  const script = make('script');
  script.src = 'assets/vendor/gsap.min.js';
  script.addEventListener('load', () => {
    if (performance.now() - start < 600 && !window.scrollY) {
      animate(document.querySelector('.hero-content').children, { y: 6, opacity: .9 }, .28, .035);
    }
  }, { once: true });
  document.head.append(script);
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
  byId('share-status').textContent = '';
  renderBrand();
  if (loadState === 'ready') {
    renderCategories();
    renderFeatured();
    renderMenu();
    renderCart();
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
    image.hidden = !logo || textMode;
    if (!image.hidden && image.getAttribute('src') !== logo) image.src = logo;
    if (image.hidden) image.removeAttribute('src');
  }
  document.querySelector('link[rel="icon"]').href = !textMode && logo ? logo : 'assets/icon-empty.png';
  for (const [key, property] of Object.entries({
    accent: '--accent', onAccent: '--on-accent', hero: '--hero', onHero: '--on-hero',
    ink: '--ink', muted: '--muted', background: '--background', surface: '--surface',
    line: '--line', price: '--price', pink: '--pink',
  })) {
    const color = restaurant.colors?.[key];
    if (/^#[\da-f]{6}$/i.test(color)) root.style.setProperty(property, color);
  }

  const title = local(restaurant.hero?.title);
  const titleParts = Array.isArray(title) ? title : [title];
  if (titleParts[0]) {
    byId('hero-title').replaceChildren(...titleParts.filter(Boolean).flatMap((line, index) => index ? [' ', make('span', '', line)] : [make('span', '', line)]));
  }
  byId('hero-eyebrow').lastElementChild.textContent = local(restaurant.hero?.eyebrow);

  renderHeroImage();
  byId('restaurant-address').textContent = local(restaurant.address);
  byId('location-address').hidden = !byId('restaurant-address').textContent;
  for (const [id, configured] of [['maps-link', restaurant.mapsUrl], ['review-link', restaurant.reviewUrl]]) {
    const link = byId(id);
    const url = httpsUrl(configured);
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute('href');
  }
  byId('location-strip').hidden = ['location-address', 'maps-link', 'review-link'].every((id) => byId(id).hidden);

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
  setMeta('og:site_name', meta.name, 'property');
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

function renderHeroImage() {
  const heroMedia = document.querySelector('.hero-media');
  const heroImage = heroMedia.querySelector('img');
  const source = heroMedia.querySelector('source');
  const heroPath = textMode ? '' : assetPath(restaurant.heroImage?.src);
  const mobilePath = heroPath ? assetPath(restaurant.heroImage?.small) : '';
  heroImage.alt = local(restaurant.heroImage?.alt);
  if (heroPath !== heroMedia.dataset.src || mobilePath !== heroMedia.dataset.small) {
    heroMedia.hidden = !heroPath;
    heroImage.hidden = !heroPath;
    heroMedia.dataset.src = heroPath;
    heroMedia.dataset.small = mobilePath;
    if (mobilePath) source.srcset = mobilePath;
    else source.removeAttribute('srcset');
    if (heroPath) heroImage.src = heroPath;
    else heroImage.removeAttribute('src');
  }
  const position = restaurant.heroImage?.position;
  if (/^(?:left|center|right|\d{1,3}%)(?: (?:top|center|bottom|\d{1,3}%))?$/.test(position)) {
    heroMedia.style.setProperty('--hero-position', position);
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
      const selection = byId('dish-options') ? formSelection(byId('dish-options'), item) : null;
      if (item) renderDetails(item, selection);
    }
    if (cartDialog.open) renderCart();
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
  return item.sizes.reduce((lowest, size) => !lowest || dishAmount(size) < dishAmount(lowest) ? size : lowest, null) ?? item;
}

function dishAmount(entry) {
  return activeOffer(entry)?.newPrice ?? entry.price;
}

function badge(key) {
  const status = make('span', 'pill pill-' + key);
  if (key === 'best') status.append(glyph('bolt'));
  status.append(getText(key));
  return status;
}

function foodMedia(item, detail = false) {
  if (textMode) return null;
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

function categoryPhoto(category) {
  const path = assetPath(category.image);
  if (!path) return null;

  const picture = make('picture', 'menu-category-photo');
  const source = make('source');
  source.media = '(min-width: 950px)';
  source.srcset = path;
  const image = make('img');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.fetchPriority = 'low';
  image.addEventListener('error', () => picture.remove(), { once: true });
  picture.append(source, image);
  return picture;
}

function card(item, featured = false) {
  const article = make('article', featured ? 'dish-card featured-card' : 'dish-card menu-card');
  const media = foodMedia(item);
  const badges = make('div', 'card-badges');
  if (!featured && item.bestSeller === true) badges.append(badge('best'));
  const body = make('div', 'card-body');
  if (badges.childElementCount) (media ?? body).append(badges);
  const heading = make('div', 'card-heading');
  heading.append(make(featured ? 'h3' : 'h4', 'card-title', local(item.name)));
  if (!available(item)) heading.append(badge('unavailable'));
  body.append(heading, make('p', 'card-description', local(item.description)));
  const hasSizes = item.sizes.length > 0;
  if (hasSizes) {
    const sizes = make('ul', 'card-sizes');
    sizes.setAttribute('aria-label', getText('sizes'));
    for (const size of item.sizes) {
      const row = make('li');
      row.append(make('bdi', 'size-label', size.label), priceLine(size, false, false));
      sizes.append(row);
    }
    body.append(sizes);
  }
  if (item.extras.length) {
    body.append(make('p', 'card-extras-hint', getText('extrasAvailable')));
  }
  const bottom = make('div', 'card-bottom');
  bottom.append(priceLine(basePrice(item), hasSizes));
  body.append(bottom);

  const button = make('button', 'card-trigger');
  button.type = 'button';
  button.dataset.dish = item.id;
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', getText('details').replace('{name}', () => local(item.name)));
  const arrow = make('span', 'card-arrow');
  arrow.append(glyph('arrow'));
  arrow.setAttribute('aria-hidden', 'true');
  button.append(arrow);
  if (media) article.append(media);
  article.append(body, button);
  return article;
}

function renderFeatured() {
  const featured = items.filter((item) => item.bestSeller === true && (!hideUnavailable || available(item)));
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
  track.removeAttribute('aria-hidden');
  categoryBar.setAttribute('aria-busy', 'false');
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
      if (item.category !== category.id || (hideUnavailable && !available(item))) return false;
      const words = normalize([local(item.name), local(item.description), local(category.name)].join(' '));
      return tokens.every((token) => words.includes(token));
    });
    if (!dishes.length) continue;
    count += dishes.length;
    const group = make('section', 'menu-group');
    group.dataset.group = category.id;
    const grid = make('div', 'menu-grid');
    grid.append(...dishes.map((item) => card(item)));
    if (!textMode && !filter && dishes.length % 3 !== 0) {
      const photo = categoryPhoto(category);
      if (photo) grid.append(photo);
    }
    group.append(make('h3', '', local(category.name)), grid);
    groups.push(group);
  }

  menuItems.replaceChildren(...groups);
  menuItems.setAttribute('aria-busy', 'false');
  resultCount.textContent = filter || hideUnavailable ? getText(count === 1 ? 'resultOne' : 'resultMany').replace('{count}', numberFormat.format(count)) : '';
  searchClear.hidden = !search.value;
  statusPanel.hidden = count > 0;
  if (!count && items.length) {
    const reset = make('button', '', getText('reset'));
    reset.type = 'button';
    reset.addEventListener('click', () => {
      selected = 'all';
      search.value = '';
      setAvailability(false);
      updateCategorySelection();
      search.focus();
    });
    statusPanel.replaceChildren(make('strong', '', getText('emptyTitle')), make('p', '', getText('emptyText')), reset);
  } else if (!items.length) {
    statusPanel.replaceChildren(make('p', '', getText('noDishes')));
  }
  if (withMotion && groups.length) animate(groups.map((group) => group.lastElementChild), { y: 6, opacity: .83 });
  scheduleCategoryUpdate();
}

function scheduleCategoryUpdate() {
  if (categoryFrame) return;
  categoryFrame = requestAnimationFrame(() => {
    categoryFrame = 0;
    if (categoryBar.hidden || categoryBar.getAttribute('aria-busy') === 'true') return;
    const bar = categoryBar.getBoundingClientRect();
    const groups = menuItems.children;
    let current = selected;
    if (selected === 'all' && bar.top <= 1) {
      for (const group of groups) {
        if (group.getBoundingClientRect().top > bar.bottom + 38) break;
        current = group.dataset.group;
      }
      if (groups.length && window.scrollY + window.innerHeight >= root.scrollHeight - 2) current = groups[groups.length - 1].dataset.group;
    }
    const previous = track.querySelector('[aria-current="true"]');
    if (previous?.dataset.category === current) return;
    previous?.removeAttribute('aria-current');
    const button = [...track.children].find((entry) => entry.dataset.category === current);
    if (!button) return;
    button.setAttribute('aria-current', 'true');
    const buttonBox = button.getBoundingClientRect();
    const trackBox = track.getBoundingClientRect();
    const left = Math.max(0, buttonBox.right - trackBox.right + 4) + Math.min(0, buttonBox.left - trackBox.left - 4);
    if (left) track.scrollBy({ left, behavior: 'instant' });
  });
}

function setAvailability(value) {
  hideUnavailable = value;
  savePreference(availableStorageKey, value ? 'yes' : 'no');
  availableToggle.setAttribute('aria-pressed', String(value));
  renderFeatured();
  renderMenu();
}

function updateCategorySelection() {
  for (const button of track.children) {
    button.setAttribute('aria-pressed', String(button.dataset.category === selected));
  }
}

function detailList(title, entries, label, control) {
  const section = make(control ? 'fieldset' : 'section', 'detail-list');
  const list = make('dl');
  for (const entry of entries) {
    const row = make('div');
    const price = make('dd');
    price.append(priceLine(entry, false, false));
    const name = make('dt');
    if (control) {
      const option = make('label', 'detail-option');
      const input = make('input');
      input.type = control.type;
      input.name = control.name;
      input.value = control.value(entry);
      input.checked = control.checked(entry);
      option.append(input, make('span', '', label(entry)));
      name.append(option);
    } else {
      name.textContent = label(entry);
    }
    row.append(name, price);
    list.append(row);
  }
  section.append(make(control ? 'legend' : 'h3', '', title), list);
  return section;
}

function formSelection(form, item) {
  const fields = new FormData(form);
  return cartSelection(item, fields.get('size'), fields.getAll('extra'));
}

function renderDetails(item, selection) {
  const container = byId('dish-details');
  const actions = byId('dish-cart-actions');
  actions.replaceChildren();
  actions.hidden = !available(item);
  container.dataset.item = item.id;
  const body = make('div', 'detail-body');
  const tags = make('div', 'detail-tags');
  if (item.bestSeller === true) tags.append(badge('best'));
  tags.append(badge(available(item) ? 'available' : 'unavailable'));
  const title = make('h2', 'detail-title', local(item.name));
  title.id = 'dish-title';
  body.append(tags, title, make('p', 'detail-description', local(item.description)), priceLine(basePrice(item), item.sizes.length > 0));
  const canAdd = available(item);
  const options = canAdd ? make('form', 'dish-options') : body;
  if (item.sizes.length) {
    const defaultSize = selection?.size ?? basePrice(item);
    const sizes = canAdd && { type: 'radio', name: 'size', value: ({ label }) => label, checked: (size) => size === defaultSize };
    options.append(detailList(getText('sizes'), item.sizes, ({ label }) => label, sizes));
  }
  if (item.extras.length) {
    const extras = canAdd && { type: 'checkbox', name: 'extra', value: extraKey, checked: (extra) => selection?.extras.includes(extra) ?? false };
    options.append(detailList(getText('extras'), item.extras, ({ name }) => local(name), extras));
  }
  if (canAdd) {
    options.id = 'dish-options';
    const add = make('button', 'primary-button dish-add');
    add.type = 'submit';
    add.setAttribute('form', options.id);
    const price = make('span', 'dish-add-price');
    add.append(glyph('cart'), make('span', 'dish-add-label', getText('cartAdd')), price);
    const updatePrice = () => {
      const line = formSelection(options, item);
      if (line) price.replaceChildren(money(unitCents(line, dishAmount) / 100));
    };
    options.addEventListener('change', updatePrice);
    options.addEventListener('submit', (event) => {
      event.preventDefault();
      const line = formSelection(options, item);
      if (!line) return;
      const existing = cart.find(({ key }) => key === line.key);
      if (!existing) cart.push(line);
      else existing.quantity = Math.min(cartLimit, existing.quantity + 1);
      storeCart();
      dialog.close();
      openCart(trigger);
    });
    updatePrice();
    body.append(options);
    actions.append(add);
  }
  if (restaurant.demo !== false) body.append(make('p', 'detail-demo', getText('demoDetails')));
  const media = foodMedia(item, true);
  container.replaceChildren(...(media ? [media, body] : [body]));
}

function storeCart() {
  try {
    if (cart.length) localStorage.setItem(cartStorageKey, encodeCart(cart));
    else localStorage.removeItem(cartStorageKey);
  } catch {
    // The selection is still available in memory when storage is disabled.
  }
}

function restoreCart(value) {
  const restored = decodeCart(items, value);
  cart = restored.lines;
  cartRestoreNotice = restored.removed;
  if (restored.removed) storeCart();
}

function cartAction(action, item, symbol, disabled = false) {
  const button = make('button', 'icon-button cart-action');
  button.type = 'button';
  button.dataset.cartAction = action;
  button.disabled = disabled;
  button.setAttribute('aria-label', getText('cart' + action).replace('{name}', () => local(item.name)));
  button.append(glyph(symbol));
  return button;
}

function renderCart() {
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const label = count ? getText(count === 1 ? 'cartCountOne' : 'cartCountMany').replace('{count}', numberFormat.format(count)) : getText('cartTitle');
  cartOpen.disabled = false;
  menuCartOpen.hidden = !count;
  for (const button of [cartOpen, menuCartOpen]) {
    button.setAttribute('aria-label', label);
    const badge = button.querySelector('.cart-count');
    badge.hidden = !count;
    badge.textContent = count > 99 ? '99+' : numberFormat.format(count);
  }

  byId('cart-update').hidden = !cartRestoreNotice;
  byId('cart-empty').hidden = !!count;
  byId('cart-total-row').hidden = !count;
  byId('cart-notes').hidden = !count;
  cartList.hidden = !count;
  let total = 0;
  cartList.replaceChildren(...cart.map((line, index) => {
    const { item, size, extras, quantity } = line;
    const li = make('li', 'cart-line');
    li.dataset.cartLine = index;
    const description = make('div', 'cart-line-info');
    description.append(make('h3', 'cart-line-name', local(item.name)));
    if (size || extras.length) {
      const choices = make('p', 'cart-line-options');
      if (size) choices.append(make('bdi', '', size.label));
      if (size && extras.length) choices.append(' · ');
      choices.append(extras.map(({ name }) => local(name)).join(', '));
      description.append(choices);
    }
    const actions = make('div', 'cart-line-actions');
    const quantityControl = make('div', 'cart-quantity');
    quantityControl.append(
      cartAction('Decrease', item, 'minus', quantity === 1),
      make('bdi', '', numberFormat.format(quantity)),
      cartAction('Increase', item, 'plus', quantity === cartLimit),
    );
    const lineTotal = unitCents(line, dishAmount) * quantity;
    total += lineTotal;
    actions.append(quantityControl, money(lineTotal / 100), cartAction('Remove', item, 'trash'));
    description.append(actions);
    const media = foodMedia(item);
    if (media) li.append(media);
    li.append(description);
    return li;
  }));
  byId('cart-total').replaceChildren(money(total / 100, true));
}

function openCart(source) {
  cartTrigger = source;
  renderCart();
  cartDialog.showModal();
  cartDialog.querySelector('.cart-content').scrollTop = 0;
  animate(cartDialog, { y: 9, opacity: .9 });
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
  for (const id of ['search-box', 'menu-tools', 'category-bar']) byId(id).hidden = true;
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
  if (menu.status === 'fulfilled' && menu.value?.status === 'demo') restaurant = { ...restaurant, demo: true };
  if (validTranslations) translations = copy.value;
  try {
    if (!validBranding || !validTranslations || menu.status !== 'fulfilled') throw new Error('Incomplete menu data');
    ({ categories, items } = validateMenu(menu.value));
    try {
      restoreCart(localStorage.getItem(cartStorageKey));
    } catch {
      // The menu can still load with an empty cart when storage is blocked.
    }
    loadState = 'ready';
    byId('search-box').hidden = !items.length;
    search.disabled = !items.length;
    byId('menu-tools').hidden = false;
    textToggle.disabled = false;
    availableToggle.disabled = false;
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
textToggle.setAttribute('aria-pressed', String(textMode));
availableToggle.setAttribute('aria-pressed', String(hideUnavailable));
byId('share-open').hidden = false;

textToggle.addEventListener('click', () => {
  textMode = !textMode;
  textToggle.setAttribute('aria-pressed', String(textMode));
  root.classList.toggle('text-view', textMode);
  savePreference(viewStorageKey, textMode ? 'text' : 'photos');
  const url = new URL(location.href);
  if (textMode) url.searchParams.set('view', 'text');
  else url.searchParams.delete('view');
  history.replaceState(history.state, '', url);
  renderBrand();
  renderFeatured();
  renderMenu();
  renderCart();
  loadMotion();
});
availableToggle.addEventListener('click', () => setAvailability(!hideUnavailable));
window.addEventListener('scroll', scheduleCategoryUpdate, { passive: true });
window.addEventListener('resize', scheduleCategoryUpdate);

byId('share-open').addEventListener('click', async () => {
  const url = new URL(httpsUrl(restaurant.siteUrl) || location.pathname, location.origin);
  url.hash = '';
  if (textMode) url.searchParams.set('view', 'text');
  const title = local(restaurant.wordmark) || 'Food El Benna';
  byId('share-status').textContent = '';
  if (navigator.share) {
    try {
      await navigator.share({ title, url: url.href });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url.href);
      byId('share-status').textContent = getText('shareCopied');
      return;
    } catch { /* A selectable link is available when clipboard access is blocked. */ }
  }
  const input = byId('share-url');
  input.value = url.href;
  shareDialog.showModal();
  input.select();
});
byId('share-close').addEventListener('click', () => shareDialog.close());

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
  if (!button) return;
  if (button.dataset.category !== selected) {
    selected = button.dataset.category;
    updateCategorySelection();
    renderMenu(true);
  }

  const target = menuItems.firstElementChild ?? statusPanel;
  const targetTop = target.getBoundingClientRect().top;
  const barHeight = categoryBar.getBoundingClientRect().height;
  window.scrollTo({
    top: window.scrollY + targetTop - barHeight - 12,
    behavior: reducedMotion.matches ? 'instant' : 'smooth',
  });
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
  byId('dish-details').scrollTop = 0;
  animate(dialog, { y: 9, opacity: .9 });
}

featuredItems.addEventListener('click', openDish);
menuItems.addEventListener('click', openDish);
byId('dialog-close').addEventListener('click', () => dialog.close());
for (const modal of [dialog, cartDialog, shareDialog]) {
  modal.addEventListener('click', (event) => {
    if (event.target !== modal) return;
    const { left, right, top, bottom } = modal.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close();
  });
}
dialog.addEventListener('close', () => {
  if (cartDialog.open) return;
  const target = trigger?.isConnected
    ? trigger
    : document.querySelector('[data-dish="' + trigger?.dataset.dish + '"]') ?? search;
  target.focus({ preventScroll: true });
});

for (const button of [cartOpen, menuCartOpen]) {
  button.addEventListener('click', () => openCart(button));
}
for (const id of ['cart-close', 'cart-continue']) {
  byId(id).addEventListener('click', () => cartDialog.close());
}
cartDialog.addEventListener('close', () => {
  const target = cartTrigger?.isConnected && !cartTrigger.hidden
    ? cartTrigger
    : track.querySelector('[aria-pressed="true"]') ?? cartOpen;
  target.focus({ preventScroll: true });
});
cartList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-cart-action]');
  if (!button) return;
  const index = Number(button.closest('[data-cart-line]').dataset.cartLine);
  const line = cart[index];
  const action = button.dataset.cartAction;
  if (!line) return;

  if (action === 'Remove') cart.splice(index, 1);
  else if (action === 'Increase' && line.quantity < cartLimit) line.quantity++;
  else if (action === 'Decrease' && line.quantity > 1) line.quantity--;

  storeCart();
  renderCart();
  const row = cartList.children[Math.min(index, cart.length - 1)];
  const selector = '[data-cart-action="' + action + '"]:enabled';
  const next = row?.querySelector(selector) ?? row?.querySelector('button:enabled') ?? byId('cart-continue');
  next.focus({ preventScroll: true });
});
window.addEventListener('storage', (event) => {
  if (event.key !== cartStorageKey || loadState !== 'ready') return;
  restoreCart(event.newValue);
  renderCart();
});

initialize();
loadMotion();
