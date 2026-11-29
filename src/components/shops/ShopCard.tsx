import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bookmark, Eye, MapPin, Share2, Tag } from 'lucide-react';
import type { Shop } from '../../types/domain';
import { computeHcmcOpenStatus, formatVndRange } from '../../lib/mapEngine';
import { formatShortLocationCue } from '../../lib/homepageEngine';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { ResilientImage } from '../ui/Primitives';

export const ShopCard = React.memo(function ShopCard({
  shop,
  onQuickView,
  aspectRatio = '4/3',
  distanceKm,
  showDeal = true,
}: {
  shop: Shop;
  onQuickView?: (shop: Shop) => void;
  aspectRatio?: '4/3' | '3/2' | '4/5';
  distanceKm?: number | null;
  showDeal?: boolean;
}) {
  const { savedShopSet, toggleSaveShop, dealsByShopSlug } = useAppState();
  const { pushToast } = useToast();
  const isSaved = savedShopSet.has(shop.slug);
  const activeDeal = showDeal ? dealsByShopSlug.get(shop.slug) : undefined;
  const primaryPhoto = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
  const secondaryPhoto = shop.photos.find((p) => p.id !== primaryPhoto?.id);
  const openStatus = computeHcmcOpenStatus(shop);

  const aspectClass =
    aspectRatio === '3/2'
      ? 'aspect-[3/2]'
      : aspectRatio === '4/5'
        ? 'aspect-[4/5]'
        : 'aspect-[4/3]';

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleSaveShop(shop.slug);
    pushToast(
      isSaved ? `Removed ${shop.name} from saved shops` : `Saved ${shop.name}`,
      'neutral'
    );
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/shop/${shop.slug}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      pushToast(`Copied link for ${shop.name}`, 'success');
    } catch {
      pushToast(`Share URL ready: /shop/${shop.slug}`, 'neutral');
    }
  };

  return (
    <article className="group bg-white border border-[#E3E3DD] rounded-lg overflow-hidden transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#C5C5BC] hover:shadow-[0_10px_24px_-12px_rgba(17,17,17,0.16)] flex flex-col">
      <div className={`relative ${aspectClass} bg-[#EAEAE4] overflow-hidden`}>
        <Link to={`/shop/${shop.slug}`} className="block w-full h-full">
          <ResilientImage
            src={primaryPhoto?.url}
            alt={primaryPhoto?.alt ?? `${shop.name} storefront in ${shop.district}`}
            fallbackTitle={shop.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {secondaryPhoto && (
            <ResilientImage
              src={secondaryPhoto.url}
              alt={secondaryPhoto.alt}
              fallbackTitle={shop.name}
              className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </Link>

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView(shop);
              }}
              aria-label={`Quick preview ${shop.name}`}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-md bg-white/92 backdrop-blur-sm border border-[#E3E3DD] flex items-center justify-center text-[#111111] hover:bg-white transition-colors cursor-pointer"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => void handleShare(e)}
            aria-label={`Share ${shop.name}`}
            className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-md bg-white/92 backdrop-blur-sm border border-[#E3E3DD] flex items-center justify-center text-[#111111] hover:bg-white transition-colors cursor-pointer"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleSave}
            aria-label={isSaved ? `Remove ${shop.name} from saved shops` : `Save ${shop.name}`}
            aria-pressed={isSaved}
            className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-md bg-white/92 backdrop-blur-sm border border-[#E3E3DD] flex items-center justify-center text-[#111111] hover:bg-white transition-colors cursor-pointer"
          >
            <Bookmark
              className={`h-4 w-4 transition-colors ${
                isSaved ? 'fill-[#C83E2B] text-[#C83E2B]' : 'text-[#111111]'
              }`}
              aria-hidden="true"
            />
          </motion.button>
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Clean unboxed metadata with typographic separators */}
        <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#575752]">
          <span className="font-medium text-[#111111]">{shop.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span>{shop.district}</span>
          {typeof distanceKm === 'number' && Number.isFinite(distanceKm) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#111111]">
                {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={openStatus.isOpen ? 'text-[#166534] font-medium' : 'text-[#787872]'}>
            {openStatus.label}
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-lg font-semibold text-[#111111] leading-snug">
          <Link to={`/shop/${shop.slug}`} className="hover:underline underline-offset-4">
            {shop.name}
          </Link>
        </h3>

        <p className="mt-1.5 text-sm text-[#575752] line-clamp-2 leading-relaxed">
          {shop.tagline}
        </p>

        {activeDeal && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#C83E2B] line-clamp-1">
            <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{activeDeal.title}</span>
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-[#575752] border-t border-[#EFEFEB]">
          <span className="font-mono tabular-nums text-[#111111] font-medium whitespace-nowrap">
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </span>
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{formatShortLocationCue(shop.address, shop.district)}</span>
          </span>
        </div>
      </div>
    </article>
  );
});
