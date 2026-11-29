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
  if (kind === 'shop') return <Store className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
  if (kind === 'area') return <MapPin className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
  if (kind === 'collection') {
    return <FolderOpen className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
  }
  return <Compass className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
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
    (isHero ? 'Search vintage, Thảo Điền, District 1, denim…' : 'Search shops, districts…');

  return (
    <div
      ref={containerRef}
      className={
        isDesktop
          ? 'relative w-full max-w-[230px] xl:max-w-[260px]'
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
            className="h-4 w-4 text-[#787872] absolute left-3 pointer-events-none"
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
            className={`w-full rounded-md border border-[#D8D8D1] bg-white text-[#111111] placeholder:text-[#787872] transition-colors focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15 ${
              isDesktop
                ? 'h-9 pl-9 pr-8 text-xs'
                : isHero
                  ? 'min-h-[46px] pl-10 pr-10 text-sm shadow-xs'
                  : 'min-h-[44px] pl-10 pr-11 text-sm'
            }`}
          />
          {hasQuery && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className={`absolute right-0.5 flex items-center justify-center rounded text-[#575752] hover:text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer ${
                isDesktop ? 'h-8 w-8' : 'h-10 w-10'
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
            className="min-h-[46px] px-4 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Search
          </button>
        )}
      </div>

      {open && (
        <div
          className={
            isDesktop
              ? 'absolute right-0 top-[calc(100%+8px)] w-[360px] rounded-xl bg-white border border-[#E3E3DD] shadow-[0_18px_40px_-14px_rgba(17,17,17,0.18)] overflow-hidden z-50'
              : isHero
                ? 'absolute left-0 right-0 top-[calc(100%+8px)] rounded-xl bg-white border border-[#E3E3DD] shadow-[0_18px_40px_-14px_rgba(17,17,17,0.18)] overflow-hidden z-40'
                : 'mt-3 rounded-xl bg-white border border-[#E3E3DD] overflow-hidden'
          }
        >
          {/* Recent Searches section when input is empty */}
          {!hasQuery && recentSearches.length > 0 && (
            <div className="border-b border-[#EFEFEB]">
              <div className="px-3.5 py-2 bg-[#FAF9F7] flex items-center justify-between text-[11px] text-[#787872]">
                <span>Recent searches</span>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setRecentSearches(clearRecentSearches());
                  }}
                  className="text-[#C83E2B] hover:underline font-medium cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="px-3 py-2 flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-md border border-[#E3E3DD] bg-[#F7F7F5] text-xs text-[#111111]"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setQuery(term);
                        submitFreeSearch(term);
                      }}
                      className="min-h-[32px] pl-2.5 pr-1.5 inline-flex items-center gap-1.5 hover:text-[#C83E2B] cursor-pointer"
                    >
                      <Clock className="h-3 w-3 text-[#787872]" aria-hidden="true" />
                      <span>{term}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove recent search ${term}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setRecentSearches(removeRecentSearch(term));
                      }}
                      className="min-h-[32px] px-1.5 text-[#787872] hover:text-[#111111] cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="px-3.5 py-2 border-b border-[#EFEFEB] flex items-center justify-between text-[11px] text-[#787872]">
            <span>{hasQuery ? `Suggestions for “${query.trim()}”` : 'Popular in Ho Chi Minh City'}</span>
            <span className="font-mono">↑↓ · Enter</span>
          </div>

          {isNoResult ? (
            <div className="p-5 text-center space-y-3" role="status" aria-live="polite">
              <p className="font-display text-sm font-semibold text-[#111111]">
                No Saigon matches for “{query.trim()}”
              </p>
              <p className="text-xs text-[#575752]">
                Try searching District 1, Thảo Điền, vintage, thrift, or denim.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[40px] px-3 py-1.5 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] cursor-pointer"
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
                  className="min-h-[40px] px-3 py-1.5 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] cursor-pointer"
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
                className="divide-y divide-[#F3F3EE] max-h-[320px] overflow-y-auto overscroll-contain"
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
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectSuggestion(item);
                      }}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#F3F3EE]' : 'hover:bg-[#FAF9F7]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SuggestionIcon kind={item.kind} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111111] truncate">{item.label}</p>
                          <p className="text-xs text-[#575752] truncate">{item.subtitle}</p>
                        </div>
                      </div>
                      {item.meta && (
                        <span className="font-mono text-[11px] text-[#787872] tabular-nums whitespace-nowrap shrink-0">
                          {item.meta}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-[#EFEFEB] bg-[#FAF9F7] p-2">
                <button
                  type="button"
                  onClick={() => submitFreeSearch()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-md text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>
                    {hasQuery
                      ? `Search discovery results for “${query.trim()}”`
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
