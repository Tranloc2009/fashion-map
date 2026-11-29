import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Camera, MapPin } from 'lucide-react';
import type { Shop } from '../../types/domain';
import { layoutMapShopCards, mapCardZoom, MAP_CARD_HEIGHT, MAP_CARD_START_ZOOM, MAP_CARD_TAIL, MAP_CARD_WIDTH, type MapShopCard } from '../../lib/mapShopCards';
import './map-shop-cards.css';

type RegisterBubble = (shop: Shop, element: HTMLDivElement | null, key: string) => void;

function ShopBubble({ card, priority, onSelectShop, register }: {
  card: MapShopCard; priority: number; onSelectShop: (shop: Shop) => void; register: RegisterBubble;
}) {
  const { shop, x, y, scale, opacity, side, weight } = card;
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const photo = shop.photos.find((item) => item.isPrimary) || shop.photos[0];
  const photoUrl = photo?.url;
  const reducedMotion = useReducedMotion();
  const isPresent = useIsPresent();
  const above = side === 'above';
  const registerAnchor = useCallback((node: HTMLDivElement | null) => {
    register(shop, node, shop.slug + ':' + side);
  }, [register, shop, side]);
  const initialStyle = useRef({
    transform: `translate3d(${x}px,${y}px,0)`,
    '--map-bubble-scale': scale / weight,
    '--map-bubble-opacity': priority === 0 ? opacity : opacity / 0.9,
  } as CSSProperties);

  return (
    <div ref={registerAnchor} className="map-shop-card-anchor" data-shop={shop.slug} data-primary={priority === 0} data-side={side}
      style={{ ...initialStyle.current, zIndex: isPresent ? 3 - priority : 0 }}>
      <div className="map-shop-card-position" style={{ width: MAP_CARD_WIDTH, [above ? 'bottom' : 'top']: 0 }}>
        <motion.div className="map-shop-card-rank"
          style={{ transformOrigin: above ? 'center bottom' : 'center top' }}
          initial={reducedMotion ? false : { opacity: 0, scale: weight * 0.94 }}
          animate={{ opacity: 1, scale: weight }}
          exit={{ opacity: 0 }}
          transition={reducedMotion ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }}>
          <div className="map-shop-card-body" style={{
            minHeight: MAP_CARD_HEIGHT + MAP_CARD_TAIL,
            transformOrigin: above ? 'center bottom' : 'center top',
            [above ? 'paddingBottom' : 'paddingTop']: MAP_CARD_TAIL,
          }}>
          <span className="map-shop-card-tail" aria-hidden="true" style={{height: MAP_CARD_TAIL + 3}} />
          <button type="button" className="map-shop-card" aria-label={`Xem thông tin ${shop.name}`}
            tabIndex={isPresent ? 0 : -1}
            onClick={() => onSelectShop(shop)}
            style={{ height: MAP_CARD_HEIGHT, pointerEvents: isPresent ? 'auto' : 'none' }}>
            <span className="map-shop-card-media">
              {photoUrl && failedPhoto !== photoUrl
                ? <img src={photoUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedPhoto(photoUrl)} />
                : <span className="map-shop-card-no-photo"><Camera size={23} aria-hidden="true" />Chưa có ảnh</span>}
            </span>
            <span className="map-shop-card-copy">
              <span className="map-shop-card-category">{shop.categoryName}</span>
              <span className="map-shop-card-name">{shop.name}</span>
              <span className="map-shop-card-address"><MapPin size={11} aria-hidden="true" /> <span>{shop.address}</span></span>
            </span>
            <span className="map-shop-card-arrow"><ArrowUpRight size={13} aria-hidden="true" /></span>
          </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export function MapShopCards({ map, shops, onSelectShop }: {
  map: MapLibreMap; shops: Shop[]; onSelectShop: (shop: Shop) => void;
}) {
  const [cards, setCards] = useState<MapShopCard[]>([]);
  const previousCards = useRef<MapShopCard[]>([]);
  const anchors = useRef(new Map<string, { shop: Shop; element: HTMLDivElement }>());
  const register = useCallback<RegisterBubble>((shop, element, key) => {
    if (element) anchors.current.set(key, { shop, element });
    else anchors.current.delete(key);
  }, []);

  useEffect(() => {
    let timer: number | undefined;
    let closeZoom = false;
    let width = 0;
    let height = 0;
    const media = window.matchMedia('(max-width: 1023px)');

    const reconcile = () => {
      const container = map.getContainer();
      width = container.clientWidth;
      height = container.clientHeight;
      const zoom = map.getZoom();
      closeZoom = zoom > MAP_CARD_START_ZOOM;
      const previous = previousCards.current;
      const next = layoutMapShopCards(shops, width, height, zoom,
        (shop) => map.project([shop.lng, shop.lat]), media.matches, previous);
      if (next.length !== previous.length || next.some((entry, index) =>
        entry.shop !== previous[index].shop || entry.side !== previous[index].side ||
        Math.abs(entry.weight - previous[index].weight) > 0.005)) {
        previousCards.current = next;
        setCards(next);
      }
    };

    const paint = () => {
      const zoom = map.getZoom();
      if ((zoom > MAP_CARD_START_ZOOM) !== closeZoom) reconcile();
      if (!anchors.current.size) return;
      const {scale, opacity} = mapCardZoom(zoom, media.matches);
      for (const {shop, element} of anchors.current.values()) {
        const {x, y} = map.project([shop.lng, shop.lat]);
        const edge = Math.min(x, width - x, y, height - y);
        const visibility = opacity * Math.max(0, Math.min(1, edge / 44));
        element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
        element.style.setProperty('--map-bubble-scale', scale.toFixed(4));
        element.style.setProperty('--map-bubble-opacity', visibility.toFixed(4));
        const inert = visibility < 0.25;
        if (element.inert !== inert) element.inert = inert;
      }
    };

    const settle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (!map.isMoving()) reconcile(); }, 70);
    };

    map.on('render', paint);
    map.on('moveend', settle);
    map.on('resize', reconcile);
    media.addEventListener('change', reconcile);
    reconcile();
    return () => {
      map.off('render', paint);
      map.off('moveend', settle);
      map.off('resize', reconcile);
      media.removeEventListener('change', reconcile);
      window.clearTimeout(timer);
    };
  }, [map, shops]);

  return (
    <div className="map-shop-cards" aria-label="Thông tin cửa hàng trên bản đồ">
      <AnimatePresence>
        {cards.map((card, index) =>
          <ShopBubble key={card.shop.slug + ':' + card.side} card={card} priority={index} onSelectShop={onSelectShop} register={register} />
        )}
      </AnimatePresence>
    </div>
  );
}
