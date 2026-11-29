import type { Shop } from '../types/domain';

export const MAP_CARD_START_ZOOM = 15.4;
export const MAP_CARD_WIDTH = 220;
export const MAP_CARD_HEIGHT = 112;
export const MAP_CARD_TAIL = 21;

type Point = { x: number; y: number };
export type MapShopCard = Point & {
  shop: Shop;
  scale: number;
  opacity: number;
  weight: number;
  side: 'above' | 'below';
};

function overlaps(a: {left:number;top:number;right:number;bottom:number}, b: typeof a) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function mapCardZoom(zoom: number, compact: boolean) {
  const delta = zoom - MAP_CARD_START_ZOOM;
  const fade = Math.max(0, Math.min(1, delta / 0.65));
  return {
    scale: Math.min(compact ? 0.91 : 1.14, 0.36 * 2 ** (Math.max(0, delta) * 0.64)),
    opacity: fade * fade * (3 - 2 * fade),
  };
}

export function layoutMapShopCards(
  shops: readonly Shop[], width: number, height: number, zoom: number,
  project: (shop: Shop) => Point,
  compact = width < 580,
  previousCards: readonly MapShopCard[] = [],
): MapShopCard[] {
  if (zoom <= MAP_CARD_START_ZOOM || width < 160 || height < 160) return [];
  const margin = 9;
  const topSafe = compact ? 165 : 56;
  const bottomSafe = compact ? 62 : 22;
  const zoomVisual = mapCardZoom(zoom, compact);
  const candidates = shops.flatMap((shop) => {
    if (!Number.isFinite(shop.lat) || !Number.isFinite(shop.lng)) return [];
    const { x, y } = project(shop);
    if (x < margin || x > width - margin || y < topSafe || y > height - 28) return [];
    return [{ shop, x, y, distance: Math.hypot(x - width / 2, y - height / 2) }];
  }).sort((a,b) => a.distance - b.distance || a.shop.slug.localeCompare(b.shop.slug));

  const placed: Array<{ card: MapShopCard; box: {left:number;top:number;right:number;bottom:number}; distance:number }> = [];
  for (const { shop, x, y, distance } of candidates) {
    const primary = placed[0];
    const weight = primary ? 0.97 - 0.23 * Math.min(1, (distance - primary.distance) / (width * 0.4)) : 1;
    const scale = zoomVisual.scale * weight;
    const halfWidth = MAP_CARD_WIDTH * scale / 2;
    if (x - halfWidth < margin || x + halfWidth > width - margin) continue;
    const cardHeight = MAP_CARD_HEIGHT * scale;
    const tail = MAP_CARD_TAIL * scale;
    const aboveTop = y - tail - cardHeight;
    const belowTop = y + tail;
    const canPlaceAbove = aboveTop >= topSafe;
    const canPlaceBelow = belowTop + cardHeight <= height - bottomSafe;
    if (!canPlaceAbove && !canPlaceBelow) continue;
    const previous = previousCards.find((card) => card.shop.slug === shop.slug);
    const side = canPlaceAbove && (!canPlaceBelow || previous?.side !== 'below' || aboveTop >= topSafe + 20)
      ? 'above' : 'below';
    const top = side === 'above' ? aboveTop : belowTop;
    const box = { left:x-halfWidth-6, right:x+halfWidth+6, top:top-8, bottom:top+cardHeight+8 };
    if (placed.some((item) => overlaps(item.box, box))) continue;
    placed.push({ card: { shop, x, y, scale, weight, opacity: zoomVisual.opacity * (primary ? 0.9 : 1), side }, box, distance });
    if (placed.length === (compact ? 2 : 3)) break;
  }
  return placed.map(({ card }) => card);
}
