import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, MapPin } from 'lucide-react';
import type { Shop } from '../../types/domain';
import { formatVndRange } from '../../lib/mapEngine';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../ui/Toast';
import { ResilientImage } from '../ui/Primitives';

export function ShopCard({ shop }: { shop: Shop }) {
  const { savedShopSlugs, toggleSaveShop } = useAppState();
  const { pushToast } = useToast();
  const isSaved = savedShopSlugs.includes(shop.slug);
  const primaryPhoto = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleSaveShop(shop.slug);
    pushToast(
      isSaved ? `Removed ${shop.name} from saved shops` : `Saved ${shop.name}`,
      'neutral'
    );
  };

  return (
    <article className="group bg-white border border-[#E3E3DD] rounded-lg overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#C5C5BC] flex flex-col">
      <div className="relative aspect-[4/3] bg-[#EAEAE4] overflow-hidden">
        <Link to={`/shop/${shop.slug}`} className="block w-full h-full">
          <ResilientImage
            src={primaryPhoto?.url}
            alt={primaryPhoto?.alt ?? `${shop.name} storefront in ${shop.district}`}
            fallbackTitle={shop.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        <button
          type="button"
          onClick={handleSave}
          aria-label={isSaved ? `Remove ${shop.name} from saved shops` : `Save ${shop.name}`}
          aria-pressed={isSaved}
          className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-md bg-white/92 backdrop-blur-sm border border-[#E3E3DD] flex items-center justify-center text-[#111111] hover:bg-white transition-colors cursor-pointer"
        >
          <Bookmark
            className={`h-4 w-4 ${isSaved ? 'fill-[#C83E2B] text-[#C83E2B]' : 'text-[#111111]'}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        {/* Zero-pill editorial metadata line */}
        <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#575752]">
          <span className="font-medium text-[#111111]">{shop.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span>{shop.district}</span>
          {shop.isVerified && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#166534] font-medium">Verified</span>
            </>
          )}
        </div>

        <h3 className="mt-1.5 font-display text-lg font-semibold text-[#111111] leading-snug">
          <Link to={`/shop/${shop.slug}`} className="hover:underline underline-offset-4">
            {shop.name}
          </Link>
        </h3>

        <p className="mt-1.5 text-sm text-[#575752] line-clamp-2 leading-relaxed">
          {shop.tagline}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-[#575752] border-t border-[#EFEFEB]">
          <span className="font-mono tabular-nums text-[#111111] font-medium">
            {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
          </span>
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{shop.checkinCount} check-ins</span>
          </span>
        </div>
      </div>
    </article>
  );
}
