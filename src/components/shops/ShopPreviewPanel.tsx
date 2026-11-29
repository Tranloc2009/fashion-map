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
          compact ? 'h-[108px] lg:h-[164px]' : 'aspect-[16/10]'
        } w-full rounded-sm overflow-hidden bg-[#141413] border border-[#D8D3C8]`}
      >
        <ResilientImage
          src={primaryPhoto?.url}
          alt={primaryPhoto?.alt ?? shop.name}
          fallbackTitle={shop.name}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent"
        />
        {primaryPhoto?.isIllustrative ? (
          <span className="pointer-events-none absolute bottom-2 left-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85">
            Illustrative
          </span>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${shop.name} preview`}
            className="absolute top-2 right-2 min-h-[36px] min-w-[36px] rounded-sm bg-[#0A0A09]/85 text-[#F4F1EA] border border-white/15 hover:bg-[#E63B1E] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div>
        <div className="flex items-center flex-wrap gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A]">
          <span className="font-semibold text-[#E63B1E]">{shop.categoryName}</span>
          <span aria-hidden="true">/</span>
          <span>{shop.district}</span>
          <span aria-hidden="true">·</span>
          <span className={openStatus.isOpen ? 'text-[#166534] font-semibold' : 'text-[#7A776F]'}>
            {openStatus.label}
          </span>
        </div>
        <h3
          className={`mt-1 font-display font-extrabold tracking-[-0.025em] text-[#0E0E0D] ${
            compact ? 'text-lg lg:text-xl leading-tight' : 'text-2xl leading-tight'
          }`}
        >
          {shop.name}
        </h3>
        <p className="mt-1 text-xs lg:text-sm text-[#52504A] leading-relaxed line-clamp-2">
          {shop.tagline}
        </p>
      </div>

      <dl className="space-y-1.5 text-xs text-[#52504A] border-y border-[#D8D3C8] py-2.5">
        <div className="flex items-start gap-2">
          <MapPin className="h-3.5 w-3.5 text-[#E63B1E] shrink-0 mt-0.5" aria-hidden="true" />
          <dd className="text-[#0E0E0D] font-medium line-clamp-1">{shop.address}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="h-3.5 w-3.5 text-[#0E0E0D] shrink-0" aria-hidden="true" />
            <dd className="truncate">{openStatus.todayHoursText}</dd>
          </div>
          <dd className="font-mono tabular-nums font-semibold text-[#0E0E0D] shrink-0">
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </dd>
        </div>
      </dl>

      <div className="flex flex-nowrap items-center gap-1.5">
        <Link
          to={`/shop/${shop.slug}`}
          state={fromMap ? { fromMap: true } : undefined}
          data-control="MAP-SHOP-DETAIL"
          className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-sm bg-[#0A0A09] text-[#F4F1EA] font-mono text-[11px] uppercase tracking-[0.12em] font-semibold hover:bg-[#E63B1E] transition-colors whitespace-nowrap"
        >
          View Profile
        </Link>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-control="MAP-DIRECTIONS"
          className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[#0E0E0D] hover:border-[#0A0A09] hover:bg-white transition-colors whitespace-nowrap shrink-0"
        >
          <Navigation className="h-3.5 w-3.5 text-[#E63B1E]" aria-hidden="true" />
          Directions
          <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={handleShare}
          aria-label={`Share ${shop.name}`}
          className="min-h-[44px] min-w-[42px] inline-flex items-center justify-center rounded-sm border border-[#D8D3C8] bg-white hover:border-[#0A0A09] cursor-pointer shrink-0 transition-colors"
        >
          <Share2 className="h-4 w-4 text-[#0E0E0D]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            toggleSaveShop(shop.slug);
            pushToast(isSaved ? `Removed ${shop.name}` : `Saved ${shop.name}`);
          }}
          aria-label={isSaved ? `Unsave ${shop.name}` : `Save ${shop.name}`}
          aria-pressed={isSaved}
          className="min-h-[44px] min-w-[42px] inline-flex items-center justify-center rounded-sm border border-[#D8D3C8] bg-white hover:border-[#0A0A09] cursor-pointer shrink-0 transition-colors"
        >
          <Bookmark
            className={`h-4 w-4 ${isSaved ? 'fill-[#E63B1E] text-[#E63B1E]' : 'text-[#0E0E0D]'}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
