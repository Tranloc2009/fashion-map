import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, ExternalLink, MapPin, Navigation, Share2, Star, X } from 'lucide-react';
import type { Shop } from '../../types/domain';
import {
  buildExternalDirectionsUrl,
  computeHcmcOpenStatus,
  formatVndRange,
} from '../../lib/mapEngine';
import { getCategoryTheme } from '../../config/designTokens';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { CategoryBadge, PriceBadge, ResilientImage } from '../ui/Primitives';

interface ShopPreviewPanelProps {
  shop: Shop;
  onClose?: () => void;
  compact?: boolean;
  fromMap?: boolean;
}

export function ShopPreviewPanel({
  shop,
  onClose,
  compact = false,
  fromMap = false,
}: ShopPreviewPanelProps) {
  const { savedShopSet, toggleSaveShop } = useAppState();
  const { pushToast } = useToast();
  const isSaved = savedShopSet.has(shop.slug);
  const primaryPhoto = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
  const openStatus = computeHcmcOpenStatus(shop);
  const directionsUrl = buildExternalDirectionsUrl(shop);
  const catTheme = getCategoryTheme(shop.categorySlug);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/shop/${shop.slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${shop.name} — LOCALFIT`, url: shareUrl });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        pushToast(`Copied link to ${shop.name}`, 'success');
        return;
      }
      pushToast(`Share URL: /shop/${shop.slug}`, 'neutral');
    } catch {
      // User dismissed native share dialog
    }
  };

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-4'} data-testid="shop-preview-panel">
      <div
        className={`relative ${
          compact ? 'h-[108px] lg:h-[152px]' : 'aspect-[16/10]'
        } w-full rounded-xl overflow-hidden bg-[#F0ECFF] border-2 border-[#151322]`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1.5 z-10"
          style={{ backgroundColor: catTheme.bg }}
          aria-hidden="true"
        />
        <ResilientImage
          src={primaryPhoto?.url}
          alt={primaryPhoto?.alt ?? shop.name}
          fallbackTitle={shop.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1.5">
          <CategoryBadge categorySlug={shop.categorySlug} label={shop.categoryName} />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#151322]/90 text-[#D7FF38] border border-white/15 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums">
            <Star className="h-3 w-3 fill-[#D7FF38] text-[#D7FF38]" aria-hidden="true" />
            {shop.ratingAvg.toFixed(1)}
          </span>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${shop.name} preview`}
            className="absolute top-2.5 right-2 z-10 min-h-[38px] min-w-[38px] rounded-xl bg-[#151322]/90 text-white border border-white/20 shadow-sm hover:bg-[#FF3D9A] hover:border-[#151322] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div>
        <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-semibold text-[#4A4461]">
          <span className="font-mono uppercase tracking-[0.06em] text-[#151322]">
            {shop.district}
          </span>
          <span aria-hidden="true" className="text-[#792EFF]">
            •
          </span>
          <span
            className={
              openStatus.isOpen
                ? 'text-[#15803D] font-bold'
                : 'text-[#6E6787] font-medium'
            }
          >
            {openStatus.label}
          </span>
        </div>
        <h3
          className={`mt-0.5 font-display font-extrabold tracking-tight text-[#151322] ${
            compact ? 'text-base lg:text-lg leading-snug' : 'text-xl'
          }`}
        >
          {shop.name}
        </h3>
        <p className="mt-0.5 text-xs text-[#4A4461] leading-relaxed line-clamp-2">
          {shop.tagline}
        </p>
      </div>

      <dl className="space-y-1.5 text-xs text-[#4A4461] border-y border-[#DDD6F6] py-2">
        <div className="flex items-start gap-2">
          <MapPin className="h-3.5 w-3.5 text-[#792EFF] shrink-0 mt-0.5" aria-hidden="true" />
          <dd className="text-[#151322] font-medium line-clamp-1">{shop.address}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="h-3.5 w-3.5 text-[#245BFF] shrink-0" aria-hidden="true" />
            <dd className="truncate font-medium">{openStatus.todayHoursText}</dd>
          </div>
          <dd className="shrink-0">
            <PriceBadge tone="tangerine">
              {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
            </PriceBadge>
          </dd>
        </div>
      </dl>

      <div className="flex flex-nowrap items-center gap-1.5 pt-0.5">
        <Link
          to={`/shop/${shop.slug}`}
          state={fromMap ? { fromMap: true } : undefined}
          data-control="MAP-SHOP-DETAIL"
          className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-xl bg-[#792EFF] text-white border-2 border-[#151322] shadow-[2px_2px_0px_#151322] text-xs lg:text-sm font-bold hover:bg-[#621CE6] active:translate-y-px transition-all whitespace-nowrap"
        >
          View Profile
        </Link>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-control="MAP-DIRECTIONS"
          className="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 lg:px-3 py-2 rounded-xl border-2 border-[#151322] bg-[#245BFF] text-xs lg:text-sm font-bold text-white shadow-[2px_2px_0px_#151322] hover:bg-[#1A49DB] transition-colors whitespace-nowrap shrink-0"
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          Directions
          <ExternalLink className="h-3 w-3 opacity-80 hidden sm:inline" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={handleShare}
          aria-label={`Share ${shop.name}`}
          className="min-h-[44px] min-w-[42px] inline-flex items-center justify-center rounded-xl border-2 border-[#151322] bg-white text-[#151322] hover:bg-[#20DFFF] cursor-pointer transition-colors shrink-0"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            toggleSaveShop(shop.slug);
            pushToast(isSaved ? `Removed ${shop.name}` : `Saved ${shop.name}`);
          }}
          aria-label={isSaved ? `Unsave ${shop.name}` : `Save ${shop.name}`}
          aria-pressed={isSaved}
          className={`min-h-[44px] min-w-[42px] inline-flex items-center justify-center rounded-xl border-2 border-[#151322] cursor-pointer transition-colors shrink-0 ${
            isSaved
              ? 'bg-[#FF3D9A] text-white'
              : 'bg-white text-[#151322] hover:bg-[#FFEAF4] hover:text-[#FF3D9A]'
          }`}
        >
          <Bookmark
            className={`h-4 w-4 ${isSaved ? 'fill-white text-white' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
