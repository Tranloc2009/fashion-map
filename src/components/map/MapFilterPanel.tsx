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
  { value: 'under-200k', label: '<200k', title: 'Under 200,000 VND' },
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
            className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A] mb-1"
          >
            District
          </label>
          <select
            id={`${idPrefix}-area`}
            value={selectedArea}
            onChange={(e) => onAreaChange(e.target.value)}
            className="w-full min-h-[40px] px-2.5 rounded-sm border border-[#D8D3C8] bg-white text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
            className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A] mb-1"
          >
            Sort by
          </label>
          <select
            id={`${idPrefix}-sort`}
            value={sortKey}
            onChange={(e) => onSortChange(e.target.value as ShopSortKey)}
            className="w-full min-h-[40px] px-2.5 rounded-sm border border-[#D8D3C8] bg-white text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
            className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A] mb-1"
          >
            Style
          </label>
          <select
            id={`${idPrefix}-style`}
            value={selectedStyle}
            onChange={(e) => onStyleChange(e.target.value)}
            className="w-full min-h-[40px] px-2.5 rounded-sm border border-[#D8D3C8] bg-white text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
          <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A] mb-1">
            Price band
          </span>
          <div
            role="group"
            aria-label="Filter by price band"
            className="grid grid-cols-6 gap-1 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] p-0.5"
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
                  className={`min-h-[34px] rounded-sm text-[11px] font-mono font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0A0A09] text-[#F4F1EA]'
                      : 'text-[#52504A] hover:text-[#0E0E0D]'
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
        <label className="inline-flex items-center gap-2 min-h-[36px] text-xs font-medium text-[#0E0E0D] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={openNowOnly}
            onChange={(e) => onOpenNowOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded-sm border-[#D8D3C8] accent-[#E63B1E]"
          />
          <span>Open now (Saigon)</span>
        </label>

        <label className="inline-flex items-center gap-2 min-h-[36px] text-xs font-medium text-[#0E0E0D] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => onVerifiedOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded-sm border-[#D8D3C8] accent-[#E63B1E]"
          />
          <span>Field verified only</span>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#EAE6DC]">
        <button
          type="button"
          onClick={onReset}
          disabled={activeFilterCount === 0}
          data-control="MAP-RESET"
          className="min-h-[40px] px-3 rounded-sm border border-[#D8D3C8] bg-white font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[#0E0E0D] hover:border-[#0A0A09] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
        >
          Reset filters
        </button>

        {onApplyClose ? (
          <button
            type="button"
            onClick={onApplyClose}
            className="min-h-[40px] px-4 rounded-sm bg-[#0A0A09] text-[#F4F1EA] font-mono text-[11px] uppercase tracking-[0.12em] font-semibold hover:bg-[#E63B1E] cursor-pointer transition-colors whitespace-nowrap"
          >
            Show results
          </button>
        ) : null}
      </div>
    </div>
  );
}
