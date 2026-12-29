import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { assetPath, httpsUrl, languageCode, languages, localized, menuMetadata } from '../content.mjs';

const project = new URL('../', import.meta.url);
const output = new URL('dist/', project);
const inputs = ['index.html', 'restaurant.json', 'translations.json'];
const [template, restaurantText, translationText] = await Promise.all(
  inputs.map((name) => readFile(new URL(name, project), 'utf8')),
);
const restaurant = JSON.parse(restaurantText);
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
      'og:site_name': restaurant.name,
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
  .replace(/(id="hero-description">)[^<]+/, (_, start) => start + escape(local(restaurant.hero?.description)))
  .replace(/(class="hero-signal" aria-hidden="true"><\/span><span>)[^<]+/, (_, start) => start + escape(local(restaurant.hero?.eyebrow)))
  .replace(/(id="hero-title">).*?(<\/h1>)/, (_, start, end) => {
    const title = local(restaurant.hero?.title);
    return start + [title].flat().filter(Boolean).map((line) => '<span>' + escape(line) + '</span>').join('') + end;
  })
  .replace(/(id="studio-link" )href="[^"]+"/, (_, start) => {
    const link = httpsUrl(restaurant.creditUrl);
    return start + (link ? 'href="' + escape(link) + '"' : '');
  });

const logo = assetPath(restaurant.logo);
const hero = assetPath(restaurant.heroImage?.src);
const smallHero = assetPath(restaurant.heroImage?.small);
if (logo) page = page.replaceAll('assets/logo.png', logo);
if (smallHero || hero) page = page.replaceAll('assets/food/hero-mobile.webp', smallHero || hero);
if (hero) page = page.replace(/(class="hero-media">[\s\S]*?<img src=")[^"]+("[^>]* alt=")[^"]+/, (_, start, middle) => start + hero + middle + escape(meta.imageAlt));
if (restaurant.demo === false) page = page.replaceAll(' data-demo ', ' data-demo hidden ');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(new URL('index.html', output), page),
  ...['assets', 'app.js', 'cart.mjs', 'content.mjs', 'icons.mjs', 'styles.css', 'restaurant.json', 'menu.json', 'translations.json'].map(
    (entry) => cp(new URL(entry, project), new URL(entry, output), { recursive: true }),
  ),
]);
console.log('Static site written to dist/');
