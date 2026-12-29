import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { assetPath, httpsUrl, languageCode, languages, localized, menuMetadata } from '../content.mjs';
import qrcode from './vendor/qrcode.mjs';

const project = new URL('../', import.meta.url);
const output = new URL('dist/', project);
const inputs = ['index.html', 'restaurant.json', 'translations.json', 'qr.html', 'menu.json'];
const [template, restaurantText, translationText, qrTemplate, menuText] = await Promise.all(
  inputs.map((name) => readFile(new URL(name, project), 'utf8')),
);
const restaurant = JSON.parse(restaurantText);
if (JSON.parse(menuText).status === 'demo') restaurant.demo = true;
if (process.env.MENU_SITE_URL) {
  const deploymentUrl = httpsUrl(process.env.MENU_SITE_URL);
  if (!deploymentUrl) throw new Error('MENU_SITE_URL must be a valid HTTPS URL.');
  const site = new URL(deploymentUrl);
  if (!site.pathname.endsWith('/')) site.pathname += '/';
  restaurant.siteUrl = site.href;
}
const translations = JSON.parse(translationText);
const language = languageCode(restaurant.defaultLanguage);
const copy = translations[language];
const meta = menuMetadata(restaurant, translations, language);
const local = (value) => localized(value, language);

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);

let page = template
  .replace('<html lang="fr" dir="ltr">', '<html lang="' + language + '" dir="' + languages[language].dir + '">')
  .replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(meta.title) + '</title>')
  .replace(/(<meta (?:name|property)="([^"]+)" content=")[^"]*(")/g, (tag, start, key, end) => {
    const values = {
      description: meta.description,
      'theme-color': meta.theme,
      robots: meta.robots,
      'og:locale': languages[language].social,
      'og:site_name': meta.name,
      'og:title': meta.title,
      'og:description': meta.description,
      'og:image': meta.image,
      'og:image:alt': meta.imageAlt,
    };
    return Object.hasOwn(values, key) ? start + escape(values[key]) + end : tag;
  })
  .replace('<!-- canonical -->', () => meta.siteUrl
    ? '<link rel="canonical" href="' + escape(meta.siteUrl) + '">\n  <meta property="og:url" content="' + escape(meta.siteUrl) + '">'
    : '')
  .replace(/(data-text="([^"]+)"[^>]*>)[^<]+(?=<\/)/g, (part, start, key) => copy[key] ? start + escape(copy[key]) : part)
  .replace(/aria-label="[^"]*"([^>]*?)data-label="([^"]+)"/g, (part, rest, key) => copy[key]
    ? 'aria-label="' + escape(copy[key]) + '"' + rest + 'data-label="' + key + '"'
    : part)
  .replace(/(data-brand-wordmark>)[^<]+/g, (_, start) => start + escape(local(restaurant.wordmark) || restaurant.name))
  .replace(/(data-brand-tagline>)[^<]+/g, (_, start) => start + escape(local(restaurant.tagline)))
  .replace(/(id="language-current">)[^<]+/, (_, start) => start + language.toUpperCase())
  .replace(/(data-language="([^"]+)" aria-pressed=")[^"]+/g, (_, start, key) => start + String(key === language))
  .replace(/(id="restaurant-hours">)[^<]+/, (_, start) => start + escape(local(restaurant.hours)))
  .replace(/(class="hero-signal" aria-hidden="true"><\/span><span>)[^<]+/, (_, start) => start + escape(local(restaurant.hero?.eyebrow)))
  .replace(/(id="hero-title">).*?(<\/h1>)/, (_, start, end) => {
    const title = local(restaurant.hero?.title);
    return start + [title].flat().filter(Boolean).map((line) => '<span>' + escape(line) + '</span>').join(' ') + end;
  })
  .replace(/(id="studio-link" )href="[^"]+"/, (_, start) => {
    const link = httpsUrl(restaurant.creditUrl);
    return start + (link ? 'href="' + escape(link) + '"' : '');
  });

const logo = assetPath(restaurant.logo);
const hero = assetPath(restaurant.heroImage?.src);
const mobileHero = assetPath(restaurant.heroImage?.small);
const address = local(restaurant.address);
const maps = httpsUrl(restaurant.mapsUrl);
const review = httpsUrl(restaurant.reviewUrl);
page = page
  .replace(/(src="hero-load.js" data-desktop=")[^"]*(" data-mobile=")[^"]+/, (_, desktop, mobile) => desktop + hero + mobile + mobileHero)
  .replace('id="location-strip" hidden', address || maps || review ? 'id="location-strip"' : 'id="location-strip" hidden')
  .replace('id="location-address" hidden', address ? 'id="location-address"' : 'id="location-address" hidden')
  .replace('id="restaurant-address">', () => 'id="restaurant-address">' + escape(address))
  .replace(/(id="(maps-link|review-link)" [^>]+) hidden>/g, (_, start, id) => {
    const link = id === 'maps-link' ? maps : review;
    return start + (link ? ' href="' + escape(link) + '">' : ' hidden>');
  });
if (restaurant.demo === false) page = page.replaceAll(' data-demo ', ' data-demo hidden ');

let qrGraphic = '';
if (meta.siteUrl) {
  const code = qrcode(0, 'M');
  code.addData(meta.siteUrl, 'Byte');
  code.make();
  qrGraphic = code.createSvgTag({ cellSize: 4, scalable: true });
}
const qrPage = qrTemplate
  .replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(restaurant.name) + ' | QR du menu</title>')
  .replace(/(class="brand-name">)[^<]+/, (_, start) => start + escape(restaurant.name))
  .replace(/(class="brand-name-ar" lang="ar" dir="rtl">)[^<]+/, (_, start) => start + escape(localized(restaurant.wordmark, 'ar') || restaurant.name))
  .replace('<!-- qr-logo -->', () => logo ? '<img class="print-logo" src="' + escape(logo) + '" alt="">' : '')
  .replace('<!-- qr-graphic -->', () => qrGraphic
    ? '<img class="qr-image" src="assets/menu-qr.svg" alt="QR du menu / رمز القائمة">'
    : '<p class="qr-placeholder">QR en attente du lien définitif.<br><span lang="ar" dir="rtl">سيظهر الرمز بعد ضبط رابط القائمة النهائي.</span></p>')
  .replace('<!-- qr-link -->', () => qrGraphic
    ? '<a class="qr-link" dir="ltr" href="' + escape(meta.siteUrl) + '">' + escape(meta.siteUrl) + '</a>' : '')
  .replace('<!-- qr-instructions -->', () => qrGraphic
    ? '<p class="qr-instructions">Format A6 · Imprimez cette page depuis votre navigateur.</p>'
    : '<p class="qr-instructions">Prévisualisation du support de table.</p>');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(new URL('index.html', output), page),
  writeFile(new URL('qr.html', output), qrPage),
  writeFile(new URL('restaurant.json', output), JSON.stringify(restaurant, null, 2) + '\n'),
  ...['assets', 'app.js', 'cart.mjs', 'content.mjs', 'hero-load.js', 'icons.mjs', 'styles.css', 'qr.css', 'menu.json', 'translations.json'].map(
    (entry) => cp(new URL(entry, project), new URL(entry, output), { recursive: true }),
  ),
]);
if (qrGraphic) await writeFile(new URL('assets/menu-qr.svg', output), qrGraphic);
console.log('Static site written to dist/');
