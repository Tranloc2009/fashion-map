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
  indexLabel,
}: {
  shop: Shop;
  onQuickView?: (shop: Shop) => void;
  aspectRatio?: '4/3' | '3/2' | '4/5';
  distanceKm?: number | null;
  showDeal?: boolean;
  variant?: 'editorial' | 'dark' | 'featured' | 'magic';
  indexLabel?: string;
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

  const actionControls = (
    <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
      {onQuickView && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onQuickView(shop);
          }}
          aria-label={`Quick preview ${shop.name}`}
          className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] rounded-sm bg-[#0A0A09]/78 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#F4F1EA] hover:bg-[#E63B1E] hover:border-[#E63B1E] transition-colors cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        onClick={(e) => void handleShare(e)}
        aria-label={`Share ${shop.name}`}
        className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] rounded-sm bg-[#0A0A09]/78 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#F4F1EA] hover:bg-[#0A0A09] transition-colors cursor-pointer"
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        onClick={handleSave}
        aria-label={isSaved ? `Remove ${shop.name} from saved shops` : `Save ${shop.name}`}
        aria-pressed={isSaved}
        className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] rounded-sm bg-[#0A0A09]/78 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#F4F1EA] hover:bg-[#0A0A09] transition-colors cursor-pointer"
      >
        <Bookmark
          className={`h-3.5 w-3.5 transition-colors ${
            isSaved ? 'fill-[#E63B1E] text-[#E63B1E]' : 'text-[#F4F1EA]'
          }`}
          aria-hidden="true"
        />
      </motion.button>
    </div>
  );

  // FEATURED VARIANT: Oversized Panoramic Magazine Spread Card (designed for 2-col spans)
  if (variant === 'featured') {
    return (
      <article className="group grid grid-cols-1 md:grid-cols-[1.35fr_1fr] bg-[#0A0A09] text-[#F4F1EA] border border-[#0A0A09] overflow-hidden h-full">
        <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[360px] overflow-hidden bg-[#141413]">
          <Link to={`/shop/${shop.slug}`} className="block w-full h-full">
            <ResilientImage
              src={primaryPhoto?.url}
              alt={primaryPhoto?.alt ?? `${shop.name} storefront in ${shop.district}`}
              fallbackTitle={shop.name}
              className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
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
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 via-black/15 to-transparent"
            />
          </Link>

          {indexLabel ? (
            <span className="pointer-events-none absolute top-3 left-3 bg-[#E63B1E] text-white font-mono text-[11px] font-semibold tracking-[0.14em] px-2.5 py-1">
              {indexLabel}
            </span>
          ) : null}

          {primaryPhoto?.isIllustrative ? (
            <span className="pointer-events-none absolute bottom-3 left-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/80">
              Illustrative
            </span>
          ) : null}

          {actionControls}
        </div>

        <div className="p-6 lg:p-7 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">
              <span className="text-[#E63B1E] font-semibold">{shop.categoryName}</span>
              <span>{shop.district}</span>
            </div>

            <h3 className="mt-3 font-display text-2xl lg:text-3xl font-extrabold tracking-[-0.03em] leading-[1.02] text-[#F4F1EA]">
              <Link
                to={`/shop/${shop.slug}`}
                className="hover:text-[#E63B1E] transition-colors inline-flex items-baseline gap-1.5"
              >
                <span>{shop.name}</span>
              </Link>
            </h3>

            <p className="mt-3 text-sm text-white/72 leading-relaxed line-clamp-3">
              {shop.tagline}
            </p>

            {activeDeal && (
              <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#E63B1E]">
                <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{activeDeal.title}</span>
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div className="pt-4 border-t border-white/12 flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-white/70 min-w-0 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E63B1E]" aria-hidden="true" />
                <span className="truncate">{formatShortLocationCue(shop.address, shop.district)}</span>
              </span>
              <span className="font-mono text-xs tabular-nums font-semibold text-[#F4F1EA] shrink-0">
                {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.12em] ${
                  openStatus.isOpen ? 'text-[#86EFAC]' : 'text-white/45'
                }`}
              >
                {openStatus.label}
                {typeof distanceKm === 'number' && Number.isFinite(distanceKm)
                  ? ` · ${distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`}`
                  : ''}
              </span>
              <Link
                to={`/shop/${shop.slug}`}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] font-semibold text-[#F4F1EA] hover:text-[#E63B1E] transition-colors"
              >
                <span>Inspect Space</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  const cardInner = (
    <article
      className={`group flex flex-col h-full ${variant === 'magic' ? 'p-3.5' : ''}`}
    >
      {/* Full-bleed sharp-framed editorial photograph */}
      <div
        className={`relative ${aspectClass} overflow-hidden ${
          isDark
            ? 'bg-[#141413] border border-white/12'
            : 'bg-[#E4E0D6] border border-[#D8D3C8]'
        }`}
      >
        <Link to={`/shop/${shop.slug}`} className="block w-full h-full">
          <ResilientImage
            src={primaryPhoto?.url}
            alt={primaryPhoto?.alt ?? `${shop.name} storefront in ${shop.district}`}
            fallbackTitle={shop.name}
            className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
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
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
          />
        </Link>

        {/* Editorial Index Stamp */}
        {indexLabel ? (
          <span className="pointer-events-none absolute top-3 left-3 bg-[#0A0A09]/88 text-[#F4F1EA] border border-white/15 font-mono text-[11px] font-semibold tracking-[0.14em] px-2 py-0.5">
            {indexLabel}
          </span>
        ) : null}

        {/* Subtle honest illustrative preview caption */}
        {primaryPhoto?.isIllustrative ? (
          <span className="pointer-events-none absolute bottom-2.5 left-3 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 drop-shadow-xs">
            Illustrative
          </span>
        ) : null}

        {actionControls}
      </div>

      {/* Brutalist Editorial Typography Plate */}
      <div className="pt-3.5 flex-1 flex flex-col">
        <div
          className={`flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.1em] ${
            isDark ? 'text-white/60' : 'text-[#52504A]'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className={isDark ? 'text-[#E63B1E] font-semibold' : 'text-[#0E0E0D] font-semibold'}>
              {shop.categoryName}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{shop.district}</span>
          </div>
          <span
            className={`tabular-nums font-semibold whitespace-nowrap shrink-0 ${
              isDark ? 'text-[#F4F1EA]' : 'text-[#0E0E0D]'
            }`}
          >
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </span>
        </div>

        <h3
          className={`mt-1.5 font-display text-xl font-extrabold tracking-[-0.025em] leading-tight ${
            isDark ? 'text-[#F4F1EA]' : 'text-[#0E0E0D]'
          }`}
        >
          <Link
            to={`/shop/${shop.slug}`}
            className="inline-flex items-baseline gap-1.5 group-hover:text-[#E63B1E] transition-colors"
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
            isDark ? 'text-white/65' : 'text-[#52504A]'
          }`}
        >
          {shop.tagline}
        </p>

        {activeDeal && (
          <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#E63B1E] line-clamp-1">
            <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{activeDeal.title}</span>
          </p>
        )}

        <div
          className={`mt-auto pt-3 flex items-center justify-between gap-2 text-xs border-t ${
            isDark
              ? 'border-white/12 text-white/55'
              : 'border-[#D8D3C8] text-[#52504A]'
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
                  isDark ? 'text-[#F4F1EA]' : 'text-[#0E0E0D]'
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
                    : 'text-[#166534] font-semibold'
                  : isDark
                    ? 'text-white/45'
                    : 'text-[#7A776F]'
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
        className="h-full rounded-sm bg-white border border-[#D8D3C8]"
        gradientColor="#F4F1EA"
        gradientFrom="#E63B1E"
        gradientTo="#0A0A09"
        gradientOpacity={0.42}
      >
        {cardInner}
      </MagicCard>
    );
  }

  return cardInner;
});
