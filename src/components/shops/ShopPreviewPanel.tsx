import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, ExternalLink, MapPin, Navigation, Share2, X } from 'lucide-react';
import type { Shop } from '../../types/domain';
import {
  buildExternalDirectionsUrl,
  computeHcmcOpenStatus,
  formatVndRange,
} from '../../lib/mapEngine';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { ResilientImage } from '../ui/Primitives';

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
          compact ? 'h-[124px] lg:h-[156px]' : 'aspect-[16/10]'
        } w-full rounded-lg overflow-hidden bg-[#EAEAE4]`}
      >
        <ResilientImage
          src={primaryPhoto?.url}
          alt={primaryPhoto?.alt ?? shop.name}
          fallbackTitle={shop.name}
          className="w-full h-full object-cover"
        />
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${shop.name} preview`}
            className="absolute top-2 right-2 min-h-[38px] min-w-[38px] rounded-md bg-white/95 text-[#111111] border border-[#E3E3DD] shadow-sm hover:bg-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div>
        <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#575752]">
          <span className="font-medium text-[#111111]">{shop.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span>{shop.district}</span>
          <span aria-hidden="true">·</span>
          <span className={openStatus.isOpen ? 'text-[#166534] font-medium' : 'text-[#787872]'}>
            {openStatus.label}
          </span>
        </div>
        <h3
          className={`mt-0.5 font-display font-bold text-[#111111] ${
            compact ? 'text-base lg:text-lg leading-snug' : 'text-xl'
          }`}
        >
          {shop.name}
        </h3>
        <p className="mt-1 text-xs lg:text-sm text-[#575752] leading-relaxed line-clamp-2">
          {shop.tagline}
        </p>
      </div>

      <dl className="space-y-1.5 text-xs text-[#575752] border-y border-[#EFEFEB] py-2">
        <div className="flex items-start gap-2">
          <MapPin className="h-3.5 w-3.5 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
          <dd className="text-[#111111] line-clamp-1">{shop.address}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="h-3.5 w-3.5 text-[#111111] shrink-0" aria-hidden="true" />
            <dd className="truncate">{openStatus.todayHoursText}</dd>
          </div>
          <dd className="font-mono tabular-nums font-medium text-[#111111] shrink-0">
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </dd>
        </div>
      </dl>

      <div className="flex flex-nowrap items-center gap-1.5">
        <Link
          to={`/shop/${shop.slug}`}
          state={fromMap ? { fromMap: true } : undefined}
          data-control="MAP-SHOP-DETAIL"
          className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs lg:text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
        >
          View Profile
        </Link>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-control="MAP-DIRECTIONS"
          className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-md border border-[#D8D8D1] bg-white text-xs lg:text-sm font-medium text-[#111111] hover:bg-[#EFEFEB] transition-colors whitespace-nowrap shrink-0"
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          Directions
          <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={handleShare}
          aria-label={`Share ${shop.name}`}
          className="min-h-[44px] min-w-[42px] inline-flex items-center justify-center rounded-md border border-[#D8D8D1] bg-white hover:bg-[#EFEFEB] cursor-pointer shrink-0"
        >
          <Share2 className="h-4 w-4 text-[#111111]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            toggleSaveShop(shop.slug);
            pushToast(isSaved ? `Removed ${shop.name}` : `Saved ${shop.name}`);
          }}
          aria-label={isSaved ? `Unsave ${shop.name}` : `Save ${shop.name}`}
          aria-pressed={isSaved}
          className="min-h-[44px] min-w-[42px] inline-flex items-center justify-center rounded-md border border-[#D8D8D1] bg-white hover:bg-[#EFEFEB] cursor-pointer shrink-0"
        >
          <Bookmark
            className={`h-4 w-4 ${isSaved ? 'fill-[#C83E2B] text-[#C83E2B]' : 'text-[#111111]'}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
