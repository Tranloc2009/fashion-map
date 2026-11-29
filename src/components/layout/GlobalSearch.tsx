import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Compass, FolderOpen, MapPin, Search, Store, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import {
  buildGlobalSearchSuggestions,
  getNextKeyboardIndex,
  type SearchSuggestion,
  type SearchSuggestionKind,
} from '../../lib/homepageEngine';
import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
} from '../../lib/searchEngine';

interface GlobalSearchProps {
  variant?: 'desktop' | 'mobile' | 'hero';
  autoFocus?: boolean;
  placeholder?: string;
  onNavigateComplete?: () => void;
}

function SuggestionIcon({ kind }: { kind: SearchSuggestionKind }) {
  if (kind === 'shop') {
    return (
      <span className="h-7 w-7 rounded-lg bg-[#792EFF]/12 text-[#792EFF] flex items-center justify-center shrink-0">
        <Store className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (kind === 'area') {
    return (
      <span className="h-7 w-7 rounded-lg bg-[#20DFFF]/20 text-[#0E7490] flex items-center justify-center shrink-0">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (kind === 'collection') {
    return (
      <span className="h-7 w-7 rounded-lg bg-[#FF3D9A]/15 text-[#FF3D9A] flex items-center justify-center shrink-0">
        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="h-7 w-7 rounded-lg bg-[#FF6B24]/15 text-[#FF6B24] flex items-center justify-center shrink-0">
      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

export function GlobalSearch({
  variant = 'desktop',
  autoFocus = false,
  placeholder,
  onNavigateComplete,
}: GlobalSearchProps) {
  const { shops, categories, areas } = useAppState();
  const navigate = useNavigate();
  const listboxId = useId();
  const inputId = useId();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(variant === 'mobile');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(
    () => buildGlobalSearchSuggestions(query, { shops, categories, areas }),
    [query, shops, categories, areas]
  );

  const hasQuery = query.trim().length > 0;
  const isNoResult = hasQuery && suggestions.length === 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  useEffect(() => {
    if (open) {
      setRecentSearches(readRecentSearches());
    }
  }, [open]);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    if (variant === 'mobile' || !open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [variant, open]);

  const selectSuggestion = (item: SearchSuggestion) => {
    setRecentSearches(addRecentSearch(item.label));
    setOpen(false);
    setActiveIndex(-1);
    navigate(item.href);
    onNavigateComplete?.();
  };

  const submitFreeSearch = (overrideTerm?: string) => {
    const trimmed = (overrideTerm ?? query).trim();
    setOpen(false);
    setActiveIndex(-1);
    if (trimmed) {
      setRecentSearches(addRecentSearch(trimmed));
      navigate(`/discover?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/discover');
    }
    onNavigateComplete?.();
  };

  const handleClear = () => {
    setQuery('');
    setActiveIndex(-1);
    setOpen(true);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      if (!open) setOpen(true);
      if (suggestions.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) =>
          getNextKeyboardIndex(prev, event.key as 'ArrowDown' | 'ArrowUp' | 'Home' | 'End', suggestions.length)
        );
      }
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        selectSuggestion(suggestions[activeIndex]);
      } else {
        submitFreeSearch();
      }
      return;
    }

    if (event.key === 'Escape') {
      if (variant === 'mobile') {
        onNavigateComplete?.();
      } else {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
  };

  const activeOptionId =
    activeIndex >= 0 && suggestions[activeIndex]
      ? `${listboxId}-opt-${suggestions[activeIndex].id}`
      : undefined;

  const isDesktop = variant === 'desktop';
  const isHero = variant === 'hero';
  const effectivePlaceholder =
    placeholder ??
    (isHero ? 'Find vintage, thrift, streetwear, sneakers...' : 'Search Saigon shops...');

  return (
    <div
      ref={containerRef}
      className={
        isDesktop
          ? 'relative w-full max-w-[210px] xl:max-w-[250px]'
          : isHero
            ? 'relative w-full max-w-xl'
            : 'relative w-full'
      }
    >
      <label htmlFor={inputId} className="sr-only">
        Search Saigon shops, styles, or districts
      </label>
      <div className="relative flex items-center gap-2">
        <div className="relative flex-1 flex items-center">
          <Search
            className={`h-4 w-4 absolute left-3.5 pointer-events-none ${
              isDesktop ? 'text-[#D7FF38]' : 'text-[#792EFF]'
            }`}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id={inputId}
            name={isHero ? 'hero-search' : 'global-search'}
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!open) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={effectivePlaceholder}
            className={`w-full transition-all focus-visible:outline-none ${
              isDesktop
                ? 'h-10 pl-10 pr-8 rounded-xl border border-white/20 bg-[#211D31] text-white placeholder:text-white/55 text-xs focus-visible:border-[#20DFFF] focus-visible:ring-2 focus-visible:ring-[#20DFFF]/30'
                : isHero
                  ? 'min-h-[54px] pl-11 pr-10 rounded-2xl border-2 border-[#151322] bg-white text-[#151322] placeholder:text-[#6E6787] text-sm font-medium shadow-[4px_4px_0px_#151322] focus-visible:border-[#245BFF] focus-visible:ring-4 focus-visible:ring-[#D7FF38]/60'
                  : 'min-h-[48px] pl-11 pr-11 rounded-2xl border-2 border-[#151322] bg-white text-[#151322] placeholder:text-[#6E6787] text-sm font-medium focus-visible:border-[#245BFF] focus-visible:ring-4 focus-visible:ring-[#245BFF]/20'
            }`}
          />
          {hasQuery && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className={`absolute right-1 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                isDesktop
                  ? 'h-8 w-8 text-white/70 hover:text-white hover:bg-white/10'
                  : 'h-10 w-10 text-[#4A4461] hover:text-[#151322] hover:bg-[#F0ECFF]'
              }`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {isHero && (
          <button
            type="button"
            onClick={() => submitFreeSearch()}
            className="min-h-[54px] px-5 rounded-2xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] shadow-[4px_4px_0px_#151322] font-display text-sm font-extrabold uppercase tracking-[0.04em] hover:bg-[#C6F01E] hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Find
          </button>
        )}
      </div>

      {open && (
        <div
          className={
            isDesktop
              ? 'absolute right-0 top-[calc(100%+10px)] w-[370px] rounded-2xl bg-white border-2 border-[#151322] shadow-[6px_6px_0px_#792EFF] overflow-hidden z-50 text-[#151322]'
              : isHero
                ? 'absolute left-0 right-0 top-[calc(100%+10px)] rounded-2xl bg-white border-2 border-[#151322] shadow-[6px_6px_0px_#151322] overflow-hidden z-40 text-[#151322]'
                : 'mt-3 rounded-2xl bg-white border-2 border-[#151322] overflow-hidden text-[#151322]'
          }
        >
          {!hasQuery && recentSearches.length > 0 && (
            <div className="border-b border-[#DDD6F6]">
              <div className="px-3.5 py-2 bg-[#F8F7FF] flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.06em] text-[#4A4461]">
                <span>Recent searches</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setRecentSearches(clearRecentSearches())}
                  className="text-[#FF3D9A] hover:underline font-bold cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="px-3 py-2 flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-full border border-[#792EFF]/30 bg-[#F0ECFF] text-xs font-medium text-[#151322]"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setQuery(term);
                        submitFreeSearch(term);
                      }}
                      className="min-h-[32px] pl-2.5 pr-1.5 inline-flex items-center gap-1.5 hover:text-[#792EFF] cursor-pointer"
                    >
                      <Clock className="h-3 w-3 text-[#792EFF]" aria-hidden="true" />
                      <span>{term}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove recent search ${term}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setRecentSearches(removeRecentSearch(term))}
                      className="min-h-[32px] px-1.5 text-[#6E6787] hover:text-[#FF3D9A] cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="px-3.5 py-2 border-b border-[#DDD6F6] bg-[#F8F7FF] flex items-center justify-between text-[11px] font-mono text-[#4A4461]">
            <span className="truncate pr-2">
              {hasQuery ? `Matches for “${query.trim()}”` : 'Popular in Saigon'}
            </span>
            <span className="shrink-0 text-[#792EFF] font-bold">↑↓ · Enter</span>
          </div>

          {isNoResult ? (
            <div className="p-5 text-center space-y-3" role="status" aria-live="polite">
              <p className="font-display text-sm font-extrabold text-[#151322]">
                No Saigon matches for “{query.trim()}”
              </p>
              <p className="text-xs text-[#4A4461]">
                Try District 1, Thảo Điền, vintage, thrift, streetwear, or denim.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border-2 border-[#151322] bg-white text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] cursor-pointer"
                >
                  Reset search
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('/discover');
                    onNavigateComplete?.();
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#792EFF] text-white text-xs font-bold hover:bg-[#621CE6] cursor-pointer"
                >
                  Browse all shops
                </button>
              </div>
            </div>
          ) : (
            <>
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Search suggestions"
                className="divide-y divide-[#F0ECFF] max-h-[320px] overflow-y-auto overscroll-contain"
              >
                {suggestions.map((item, idx) => {
                  const isSelected = idx === activeIndex;
                  return (
                    <li
                      key={item.id}
                      id={`${listboxId}-opt-${item.id}`}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectSuggestion(item)}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#F0ECFF]' : 'hover:bg-[#F8F7FF]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SuggestionIcon kind={item.kind} />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#151322] truncate">{item.label}</p>
                          <p className="text-xs text-[#4A4461] truncate">{item.subtitle}</p>
                        </div>
                      </div>
                      {item.meta && (
                        <span className="font-mono text-[11px] font-bold text-[#792EFF] tabular-nums whitespace-nowrap shrink-0">
                          {item.meta}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-[#DDD6F6] bg-[#F8F7FF] p-2">
                <button
                  type="button"
                  onClick={() => submitFreeSearch()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold text-[#151322] hover:bg-[#D7FF38] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>
                    {hasQuery
                      ? `Explore results for “${query.trim()}”`
                      : 'Explore full Saigon discovery directory'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
