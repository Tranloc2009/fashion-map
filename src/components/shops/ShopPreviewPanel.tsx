import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, ExternalLink, MapPin, Navigation, Share2 } from 'lucide-react';
import type { Shop } from '../../types/domain';
import {
  buildExternalDirectionsUrl,
  computeHcmcOpenStatus,
  formatVndRange,
} from '../../lib/mapEngine';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { ResilientImage } from '../ui/Primitives';

export function ShopPreviewPanel({ shop }: { shop: Shop }) {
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
    <div className="space-y-4">
      <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-[#EAEAE4]">
        <ResilientImage
          src={primaryPhoto?.url}
          alt={primaryPhoto?.alt ?? shop.name}
          fallbackTitle={shop.name}
          className="w-full h-full object-cover"
        />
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
        <h3 className="mt-1 font-display text-xl font-bold text-[#111111]">{shop.name}</h3>
        <p className="mt-1.5 text-sm text-[#575752] leading-relaxed">{shop.tagline}</p>
      </div>

      <dl className="space-y-2 text-xs text-[#575752] border-y border-[#EFEFEB] py-3">
        <div className="flex items-start gap-2">
          <MapPin className="h-4 w-4 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
          <dd className="text-[#111111]">{shop.address}</dd>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#111111] shrink-0" aria-hidden="true" />
          <dd>Today (Saigon): {openStatus.todayHoursText}</dd>
        </div>
        <div className="flex items-center justify-between pt-1">
          <dt>Observed price band</dt>
          <dd className="font-mono tabular-nums font-medium text-[#111111]">
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/shop/${shop.slug}`}
          className="flex-1 min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
        >
          View Profile
        </Link>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm font-medium text-[#111111] hover:bg-[#EFEFEB] transition-colors whitespace-nowrap"
        >
          <Navigation className="h-4 w-4" aria-hidden="true" />
          Directions
          <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={handleShare}
          aria-label={`Share ${shop.name}`}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-[#D8D8D1] bg-white hover:bg-[#EFEFEB] cursor-pointer"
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
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-[#D8D8D1] bg-white hover:bg-[#EFEFEB] cursor-pointer"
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
