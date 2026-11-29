import React from 'react';
import type { Area, ShopCategorySlug, StyleTag } from '../../types/domain';
import type { ShopSortKey } from '../../lib/mapEngine';
import type { PriceFilterValue } from '../../lib/searchEngine';

interface MapFilterPanelProps {
  idPrefix: string;
  areas: Area[];
  styles: StyleTag[];
  selectedArea: string;
  selectedStyle: string;
  selectedPriceTier: PriceFilterValue;
  verifiedOnly: boolean;
  openNowOnly: boolean;
  sortKey: ShopSortKey;
  activeFilterCount: number;
  selectedCategory?: ShopCategorySlug | 'all';
  onAreaChange: (area: string) => void;
  onStyleChange: (style: string) => void;
  onPriceTierChange: (tier: PriceFilterValue) => void;
  onVerifiedOnlyChange: (checked: boolean) => void;
  onOpenNowOnlyChange: (checked: boolean) => void;
  onSortChange: (sort: ShopSortKey) => void;
  onReset: () => void;
  onApplyClose?: () => void;
}

const PRICE_OPTIONS: Array<{ value: PriceFilterValue; label: string; title: string }> = [
  { value: 'all', label: 'Any', title: 'Any price' },
  { value: 'under-100k', label: '<100k', title: 'Under 100,000 VND' },
  { value: 'under-200k', label: '<200k', title: 'Under 200,000 VND' },
  { value: 'under-500k', label: '<500k', title: 'Under 500,000 VND' },
  { value: 'budget', label: '$', title: 'Budget (Under 400k)' },
  { value: 'mid', label: '$$', title: 'Mid-Range' },
  { value: 'premium', label: '$$$', title: 'Premium' },
  { value: 'luxury', label: '$$$$', title: 'Atelier / Archive' },
];

export function MapFilterPanel({
  idPrefix,
  areas,
  styles,
  selectedArea,
  selectedStyle,
  selectedPriceTier,
  verifiedOnly,
  openNowOnly,
  sortKey,
  activeFilterCount,
  onAreaChange,
  onStyleChange,
  onPriceTierChange,
  onVerifiedOnlyChange,
  onOpenNowOnlyChange,
  onSortChange,
  onReset,
  onApplyClose,
}: MapFilterPanelProps) {
  return (
    <div className="space-y-3.5 text-xs">
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor={`${idPrefix}-area`}
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#4A4461] mb-1"
          >
            District
          </label>
          <select
            id={`${idPrefix}-area`}
            value={selectedArea}
            onChange={(e) => onAreaChange(e.target.value)}
            className="w-full min-h-[40px] px-2.5 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-semibold text-[#151322] focus-visible:border-[#245BFF]"
          >
            <option value="all">All Districts</option>
            {areas.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-sort`}
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#4A4461] mb-1"
          >
            Sort by
          </label>
          <select
            id={`${idPrefix}-sort`}
            value={sortKey}
            onChange={(e) => onSortChange(e.target.value as ShopSortKey)}
            className="w-full min-h-[40px] px-2.5 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-semibold text-[#151322] focus-visible:border-[#245BFF]"
          >
            <option value="featured">Featured</option>
            <option value="distance">Nearest first</option>
            <option value="price-asc">Price: Low–High</option>
            <option value="price-desc">Price: High–Low</option>
            <option value="checkins">Most Check-ins</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <label
            htmlFor={`${idPrefix}-style`}
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#4A4461] mb-1"
          >
            Style vibe
          </label>
          <select
            id={`${idPrefix}-style`}
            value={selectedStyle}
            onChange={(e) => onStyleChange(e.target.value)}
            className="w-full min-h-[40px] px-2.5 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-semibold text-[#151322] focus-visible:border-[#245BFF]"
          >
            <option value="all">All Styles</option>
            {styles.map((st) => (
              <option key={st.slug} value={st.slug}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#4A4461] mb-1">
            Price band (VND)
          </span>
          <div
            role="group"
            aria-label="Filter by price band"
            className="grid grid-cols-4 gap-1.5 rounded-xl border-2 border-[#151322]/15 bg-[#F8F7FF] p-1"
          >
            {PRICE_OPTIONS.map((opt) => {
              const active = selectedPriceTier === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.title}
                  onClick={() => onPriceTierChange(opt.value)}
                  aria-pressed={active}
                  className={`min-h-[34px] rounded-lg text-[11px] font-mono font-bold cursor-pointer transition-all border ${
                    active
                      ? 'bg-[#792EFF] text-white border-[#151322] shadow-[1px_1px_0px_#151322]'
                      : 'bg-white text-[#4A4461] border-transparent hover:border-[#792EFF] hover:text-[#792EFF]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-0.5">
        <label className="inline-flex items-center gap-2 min-h-[36px] text-xs font-semibold text-[#151322] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={openNowOnly}
            onChange={(e) => onOpenNowOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#151322]/30 accent-[#792EFF]"
          />
          <span>Open now (Saigon)</span>
        </label>

        <label className="inline-flex items-center gap-2 min-h-[36px] text-xs font-semibold text-[#151322] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => onVerifiedOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#151322]/30 accent-[#245BFF]"
          />
          <span>Field verified only</span>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#DDD6F6]">
        <button
          type="button"
          onClick={onReset}
          disabled={activeFilterCount === 0}
          data-control="MAP-RESET"
          className="min-h-[40px] px-3.5 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#FF3D9A] hover:border-[#FF3D9A] hover:bg-[#FFEAF4] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
        >
          Reset filters
        </button>

        {onApplyClose ? (
          <button
            type="button"
            onClick={onApplyClose}
            className="min-h-[40px] px-4 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] shadow-[2px_2px_0px_#151322] text-xs font-extrabold hover:bg-[#c8f51f] cursor-pointer transition-colors whitespace-nowrap"
          >
            Show results
          </button>
        ) : null}
      </div>
    </div>
  );
}
