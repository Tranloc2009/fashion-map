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
            className="block text-[11px] font-medium text-[#575752] mb-1"
          >
            District
          </label>
          <select
            id={`${idPrefix}-area`}
            value={selectedArea}
            onChange={(e) => onAreaChange(e.target.value)}
            className="w-full min-h-[40px] px-2.5 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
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
            className="block text-[11px] font-medium text-[#575752] mb-1"
          >
            Sort by
          </label>
          <select
            id={`${idPrefix}-sort`}
            value={sortKey}
            onChange={(e) => onSortChange(e.target.value as ShopSortKey)}
            className="w-full min-h-[40px] px-2.5 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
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
            className="block text-[11px] font-medium text-[#575752] mb-1"
          >
            Style
          </label>
          <select
            id={`${idPrefix}-style`}
            value={selectedStyle}
            onChange={(e) => onStyleChange(e.target.value)}
            className="w-full min-h-[40px] px-2.5 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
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
          <span className="block text-[11px] font-medium text-[#575752] mb-1">Price band</span>
          <div
            role="group"
            aria-label="Filter by price band"
            className="grid grid-cols-6 gap-1 rounded-md border border-[#E3E3DD] bg-[#F7F7F5] p-0.5"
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
                  className={`min-h-[34px] rounded text-[11px] font-mono font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#111111] text-[#F7F7F5]'
                      : 'text-[#575752] hover:text-[#111111]'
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
        <label className="inline-flex items-center gap-2 min-h-[36px] text-xs text-[#111111] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={openNowOnly}
            onChange={(e) => onOpenNowOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
          />
          <span>Open now (Saigon)</span>
        </label>

        <label className="inline-flex items-center gap-2 min-h-[36px] text-xs text-[#111111] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => onVerifiedOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
          />
          <span>Field verified only</span>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFEFEB]">
        <button
          type="button"
          onClick={onReset}
          disabled={activeFilterCount === 0}
          data-control="MAP-RESET"
          className="min-h-[40px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
        >
          Reset filters
        </button>

        {onApplyClose ? (
          <button
            type="button"
            onClick={onApplyClose}
            className="min-h-[40px] px-4 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] cursor-pointer transition-colors whitespace-nowrap"
          >
            Show results
          </button>
        ) : null}
      </div>
    </div>
  );
}
