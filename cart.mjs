import { localized } from './content.mjs';

export const cartLimit = 99;

export function extraKey(extra) {
  if (typeof extra.id === 'string' && extra.id) return 'id:' + extra.id;
  return 'name:' + (localized(extra.name, 'fr') || localized(extra.name, 'ar') || localized(extra.name, 'en'));
}

export function cartSelection(item, sizeLabel, extraKeys) {
  if (!item || item.available === false || !Array.isArray(extraKeys)) return null;
  const size = item.sizes.find(({ label }) => label === sizeLabel);
  if (item.sizes.length ? !size : sizeLabel !== null) return null;

  const extras = extraKeys.map((key) => item.extras.find((extra) => extraKey(extra) === key));
  if (extras.some((extra) => !extra) || new Set(extras).size !== extras.length) return null;

  const key = JSON.stringify([item.id, sizeLabel, [...extraKeys].sort()]);
  return { key, item, size, extras, quantity: 1 };
}

export function decodeCart(items, raw) {
  const lines = new Map();
  let removed = false;
  try {
    const saved = JSON.parse(raw ?? '[]');
    if (!Array.isArray(saved)) return { lines: [], removed: false };
    for (const entry of saved) {
      const item = items.find(({ id }) => id === entry?.id);
      const line = cartSelection(item, entry?.size, entry?.extras);
      if (!line || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > cartLimit) {
        removed = true;
        continue;
      }
      line.quantity = Math.min(cartLimit, (lines.get(line.key)?.quantity ?? 0) + entry.quantity);
      lines.set(line.key, line);
    }
  } catch {
    return { lines: [], removed: false };
  }
  return { lines: [...lines.values()], removed };
}

export function encodeCart(lines) {
  return JSON.stringify(lines.map(({ item, size, extras, quantity }) => ({
    id: item.id,
    size: size?.label ?? null,
    extras: extras.map(extraKey),
    quantity,
  })));
}

export function unitCents({ item, size, extras }, dishPrice) {
  const cents = (price) => Math.round(price * 100);
  return cents(dishPrice(size ?? item)) + extras.reduce((total, extra) => total + cents(extra.price), 0);
}
