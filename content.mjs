export const languages = {
  fr: { locale: 'fr-MA', social: 'fr_MA', dir: 'ltr' },
  ar: { locale: 'ar-MA', social: 'ar_MA', dir: 'rtl' },
  en: { locale: 'en-GB', social: 'en_GB', dir: 'ltr' },
};

export function languageCode(value) {
  return Object.hasOwn(languages, value) ? value : 'fr';
}

export function localized(value, language, fallback = 'fr') {
  if (typeof value === 'string' || Array.isArray(value)) return value;
  return value?.[language] ?? value?.[fallback] ?? value?.fr ?? '';
}

export function assetPath(value) {
  if (typeof value !== 'string') return '';
  return /^assets\/(?:[\w-]+\/)*[\w-]+\.(?:webp|png|avif|jpe?g)$/i.test(value) ? value : '';
}

export function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function menuMetadata(restaurant, translations, language) {
  const siteUrl = httpsUrl(restaurant.siteUrl);
  const shareImage = assetPath(restaurant.shareImage) || assetPath(restaurant.heroImage?.src);
  const theme = restaurant.colors?.hero;
  const name = localized(restaurant.wordmark, language) || restaurant.name;
  return {
    name,
    title: [name, translations?.[language]?.pageTitle].filter(Boolean).join(' | '),
    description: localized(restaurant.seo?.description, language, languageCode(restaurant.defaultLanguage)),
    robots: restaurant.demo === false ? 'index, follow' : 'noindex, follow',
    theme: /^#[\da-f]{6}$/i.test(theme) ? theme : '#151515',
    image: siteUrl && shareImage ? new URL(shareImage, siteUrl).href : shareImage,
    imageAlt: localized(restaurant.heroImage?.alt, language),
    siteUrl,
  };
}
