import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, Bookmark, Eye, MapPin, Share2, Tag } from 'lucide-react';
import type { Shop } from '../../types/domain';
import { computeHcmcOpenStatus, formatVndRange } from '../../lib/mapEngine';
import { formatShortLocationCue } from '../../lib/homepageEngine';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { ResilientImage } from '../ui/Primitives';
import { MagicCard } from '../magicui';

export const ShopCard = React.memo(function ShopCard({
  shop,
  onQuickView,
  aspectRatio = '4/5',
  distanceKm,
  showDeal = true,
  variant = 'editorial',
}: {
  shop: Shop;
  onQuickView?: (shop: Shop) => void;
  aspectRatio?: '4/3' | '3/2' | '4/5';
  distanceKm?: number | null;
  showDeal?: boolean;
  variant?: 'editorial' | 'dark' | 'magic';
}) {
  const { savedShopSet, toggleSaveShop, dealsByShopSlug } = useAppState();
  const { pushToast } = useToast();
  const isSaved = savedShopSet.has(shop.slug);
  const activeDeal = showDeal ? dealsByShopSlug.get(shop.slug) : undefined;
  const primaryPhoto = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
  const secondaryPhoto = shop.photos.find((p) => p.id !== primaryPhoto?.id);
  const openStatus = computeHcmcOpenStatus(shop);
  const isDark = variant === 'dark';

  const aspectClass =
    aspectRatio === '3/2'
      ? 'aspect-[3/2]'
      : aspectRatio === '4/3'
        ? 'aspect-[4/3]'
        : 'aspect-[4/5]';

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

  const cardInner = (
    <article
      className={`group flex flex-col h-full ${
        variant === 'magic' ? 'p-3' : ''
      }`}
    >
      {/* Full-bleed editorial photograph */}
      <div
        className={`relative ${aspectClass} overflow-hidden rounded-xl ${
          isDark ? 'bg-[#1D1D1A]' : 'bg-[#E5E3DB]'
        }`}
      >
        <Link to={`/shop/${shop.slug}`} className="block w-full h-full">
          <ResilientImage
            src={primaryPhoto?.url}
            alt={primaryPhoto?.alt ?? `${shop.name} storefront in ${shop.district}`}
            fallbackTitle={shop.name}
            className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />
          {secondaryPhoto && (
            <ResilientImage
              src={secondaryPhoto.url}
              alt={secondaryPhoto.alt}
              fallbackTitle={shop.name}
              className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/10 to-transparent"
          />
        </Link>

        {/* Subtle honest illustrative preview caption */}
        {primaryPhoto?.isIllustrative ? (
          <span className="pointer-events-none absolute bottom-3 left-3 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 drop-shadow-xs">
            Illustrative
          </span>
        ) : null}

        {/* Floating action buttons */}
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
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-full bg-[#10100F]/70 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-[#10100F] transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => void handleShare(e)}
            aria-label={`Share ${shop.name}`}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-full bg-[#10100F]/70 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-[#10100F] transition-colors cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleSave}
            aria-label={isSaved ? `Remove ${shop.name} from saved shops` : `Save ${shop.name}`}
            aria-pressed={isSaved}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-full bg-[#10100F]/70 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-[#10100F] transition-colors cursor-pointer"
          >
            <Bookmark
              className={`h-3.5 w-3.5 transition-colors ${
                isSaved ? 'fill-[#E05A47] text-[#E05A47]' : 'text-white'
              }`}
              aria-hidden="true"
            />
          </motion.button>
        </div>
      </div>

      {/* Editorial unboxed typography directly on gallery surface */}
      <div className="pt-3.5 flex-1 flex flex-col">
        <div
          className={`flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.08em] ${
            isDark ? 'text-[#A8A79F]' : 'text-[#54534E]'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className={isDark ? 'text-[#F5F4F0] font-medium' : 'text-[#10100F] font-medium'}>
              {shop.categoryName}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{shop.district}</span>
          </div>
          <span
            className={`tabular-nums font-medium whitespace-nowrap shrink-0 ${
              isDark ? 'text-[#F5F4F0]' : 'text-[#10100F]'
            }`}
          >
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </span>
        </div>

        <h3
          className={`mt-1.5 font-display text-xl font-bold tracking-[-0.02em] leading-snug ${
            isDark ? 'text-[#F5F4F0]' : 'text-[#10100F]'
          }`}
        >
          <Link
            to={`/shop/${shop.slug}`}
            className="inline-flex items-baseline gap-1.5 group-hover:text-[#C83E2B] transition-colors"
          >
            <span>{shop.name}</span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
              aria-hidden="true"
            />
          </Link>
        </h3>

        <p
          className={`mt-1.5 text-sm line-clamp-2 leading-relaxed ${
            isDark ? 'text-[#A8A79F]' : 'text-[#54534E]'
          }`}
        >
          {shop.tagline}
        </p>

        {activeDeal && (
          <p
            className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium line-clamp-1 ${
              isDark ? 'text-[#E05A47]' : 'text-[#C83E2B]'
            }`}
          >
            <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{activeDeal.title}</span>
          </p>
        )}

        <div
          className={`mt-auto pt-3 flex items-center justify-between gap-2 text-xs border-t ${
            isDark
              ? 'border-white/10 text-[#8E8D85]'
              : 'border-[#DFDED6] text-[#54534E]'
          }`}
        >
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{formatShortLocationCue(shop.address, shop.district)}</span>
          </span>

          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            {typeof distanceKm === 'number' && Number.isFinite(distanceKm) && (
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  isDark ? 'text-[#F5F4F0]' : 'text-[#10100F]'
                }`}
              >
                {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`}
              </span>
            )}
            <span
              className={`font-mono text-[11px] ${
                openStatus.isOpen
                  ? isDark
                    ? 'text-[#86EFAC]'
                    : 'text-[#166534] font-medium'
                  : isDark
                    ? 'text-[#7E7D75]'
                    : 'text-[#787770]'
              }`}
            >
              {openStatus.label}
            </span>
          </div>
        </div>
      </div>
    </article>
  );

  if (variant === 'magic') {
    return (
      <MagicCard
        className="h-full rounded-2xl bg-white"
        gradientColor="#F5F4F0"
        gradientFrom="#C83E2B"
        gradientTo="#10100F"
        gradientOpacity={0.45}
      >
        {cardInner}
      </MagicCard>
    );
  }

  return cardInner;
});
