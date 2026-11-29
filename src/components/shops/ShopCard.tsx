import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bookmark, Eye, MapPin, Share2, Star, Tag } from 'lucide-react';
import type { Shop } from '../../types/domain';
import { getCategoryTheme } from '../../config/designTokens';
import { computeHcmcOpenStatus, formatVndRange } from '../../lib/mapEngine';
import { formatShortLocationCue } from '../../lib/homepageEngine';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { CategoryBadge, PriceBadge, ResilientImage } from '../ui/Primitives';

export const ShopCard = React.memo(function ShopCard({
  shop,
  onQuickView,
  aspectRatio = '4/3',
  distanceKm,
  showDeal = true,
  className = '',
}: {
  shop: Shop;
  onQuickView?: (shop: Shop) => void;
  aspectRatio?: '4/3' | '3/2' | '4/5';
  distanceKm?: number | null;
  showDeal?: boolean;
  className?: string;
}) {
  const { savedShopSet, toggleSaveShop, dealsByShopSlug } = useAppState();
  const { pushToast } = useToast();
  const isSaved = savedShopSet.has(shop.slug);
  const activeDeal = showDeal ? dealsByShopSlug.get(shop.slug) : undefined;
  const primaryPhoto = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
  const secondaryPhoto = shop.photos.find((p) => p.id !== primaryPhoto?.id);
  const openStatus = computeHcmcOpenStatus(shop);
  const catTheme = getCategoryTheme(shop.categorySlug);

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
      isSaved ? 'neutral' : 'success'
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
    <article
      className={`group bg-white border-2 border-[#151322] rounded-2xl overflow-hidden transition-[transform,box-shadow] duration-200 hover:-translate-y-1 shadow-[4px_4px_0px_#151322] hover:shadow-[6px_6px_0px_#151322] flex flex-col ${className}`}
    >
      {/* Category color signature top bar */}
      <div className="h-1.5 w-full" style={{ backgroundColor: catTheme.bg }} aria-hidden="true" />

      <div className={`relative ${aspectClass} bg-[#F0ECFF] overflow-hidden`}>
        <Link to={`/shop/${shop.slug}`} className="block w-full h-full">
          <ResilientImage
            src={primaryPhoto?.url}
            alt={primaryPhoto?.alt ?? `${shop.name} storefront in ${shop.district}`}
            fallbackTitle={shop.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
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

        {/* Top-left category pill */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
          <CategoryBadge categorySlug={shop.categorySlug} label={shop.categoryName} />
        </div>

        {/* Top-right action pills */}
        <div className="absolute top-3 right-3 flex items-center gap-1">
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView(shop);
              }}
              aria-label={`Quick preview ${shop.name}`}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-xl bg-white/95 backdrop-blur-sm border-2 border-[#151322] flex items-center justify-center text-[#151322] hover:bg-[#20DFFF] transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => void handleShare(e)}
            aria-label={`Share ${shop.name}`}
            className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-xl bg-white/95 backdrop-blur-sm border-2 border-[#151322] flex items-center justify-center text-[#151322] hover:bg-[#792EFF] hover:text-white transition-colors cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleSave}
            aria-label={isSaved ? `Remove ${shop.name} from saved shops` : `Save ${shop.name}`}
            aria-pressed={isSaved}
            className={`min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-xl border-2 border-[#151322] flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#FF3D9A] text-white'
                : 'bg-white/95 text-[#151322] hover:bg-[#FFEAF4]'
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 transition-colors ${isSaved ? 'fill-white text-white' : ''}`}
              aria-hidden="true"
            />
          </motion.button>
        </div>

        {/* Bottom-left rating + open indicator overlay */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.05em] ${
              openStatus.isOpen
                ? 'bg-[#D7FF38] text-[#151322] border border-[#151322]'
                : 'bg-[#151322]/85 text-white/85'
            }`}
          >
            {openStatus.label}
          </span>
          {shop.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#151322]/90 text-white px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums">
              <Star className="h-3 w-3 fill-[#D7FF38] text-[#D7FF38]" aria-hidden="true" />
              {shop.ratingAvg.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4A4461]">
          <span className="truncate">{shop.district}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {shop.isVerified && (
              <span className="rounded-full bg-[#151322] text-[#D7FF38] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em] leading-none">
                Verified
              </span>
            )}
            {typeof distanceKm === 'number' && Number.isFinite(distanceKm) && (
              <span className="font-mono tabular-nums text-[#245BFF] font-bold">
                {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`}
              </span>
            )}
          </div>
        </div>

        <h3 className="mt-1 font-display text-lg font-extrabold text-[#151322] leading-snug tracking-tight">
          <Link
            to={`/shop/${shop.slug}`}
            className="hover:text-[#792EFF] transition-colors underline-offset-4 hover:underline"
          >
            {shop.name}
          </Link>
        </h3>

        <p className="mt-1.5 text-sm text-[#4A4461] line-clamp-2 leading-relaxed">
          {shop.tagline}
        </p>

        {activeDeal && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#FFF1E8] border border-[#FF6B24]/40 px-2.5 py-1 text-xs font-bold text-[#C2410C] line-clamp-1">
            <Tag className="h-3.5 w-3.5 shrink-0 text-[#FF6B24]" aria-hidden="true" />
            <span className="truncate">{activeDeal.title}</span>
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs border-t border-[#F0ECFF]">
          <PriceBadge tone="tangerine">
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </PriceBadge>
          <span className="inline-flex items-center gap-1 min-w-0 truncate text-[#4A4461] font-medium">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#792EFF]" aria-hidden="true" />
            <span className="truncate">{formatShortLocationCue(shop.address, shop.district)}</span>
          </span>
        </div>
      </div>
    </article>
  );
});
