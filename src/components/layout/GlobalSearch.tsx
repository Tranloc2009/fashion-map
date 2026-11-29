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
  tone?: 'light' | 'dark';
  autoFocus?: boolean;
  placeholder?: string;
  onNavigateComplete?: () => void;
}

function SuggestionIcon({ kind }: { kind: SearchSuggestionKind }) {
  if (kind === 'shop') return <Store className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
  if (kind === 'area') return <MapPin className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
  if (kind === 'collection') {
    return <FolderOpen className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
  }
  return <Compass className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
}

export function GlobalSearch({
  variant = 'desktop',
  tone = 'light',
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
  const isDark = tone === 'dark';
  const effectivePlaceholder =
    placeholder ??
    (isHero
      ? 'Search vintage, Thảo Điền, District 1, workwear, denim…'
      : 'Search shops, districts…');

  return (
    <div
      ref={containerRef}
      className={
        isDesktop
          ? 'relative w-full max-w-[220px] xl:max-w-[250px]'
          : isHero
            ? 'relative w-full'
            : 'relative w-full'
      }
    >
      <label htmlFor={inputId} className="sr-only">
        Search Saigon shops, styles, or districts
      </label>
      <div className={`relative flex items-center ${isHero ? 'gap-0' : 'gap-2'}`}>
        <div className="relative flex-1 flex items-center">
          <Search
            className={`h-4 w-4 absolute left-3.5 pointer-events-none ${
              isHero && isDark
                ? 'text-white/55'
                : isDesktop && isDark
                  ? 'text-white/50'
                  : 'text-[#7A776F]'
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
            className={`w-full border transition-colors ${
              isDesktop
                ? isDark
                  ? 'h-9 rounded-sm pl-9 pr-8 text-xs bg-white/8 border-white/18 text-[#F4F1EA] placeholder:text-white/45 focus-visible:border-white/60'
                  : 'h-9 rounded-sm pl-9 pr-8 text-xs bg-white border-[#D8D3C8] text-[#0E0E0D] placeholder:text-[#7A776F] focus-visible:border-[#0A0A09]'
                : isHero
                  ? isDark
                    ? 'min-h-[54px] rounded-l-sm rounded-r-none pl-11 pr-10 text-sm bg-[#141413]/90 backdrop-blur-md border-white/25 border-r-0 text-[#F4F1EA] placeholder:text-white/50 focus-visible:border-[#E63B1E]'
                    : 'min-h-[54px] rounded-l-sm rounded-r-none pl-11 pr-10 text-sm bg-[#F4F1EA] border-[#0A0A09] border-r-0 text-[#0E0E0D] placeholder:text-[#7A776F] focus-visible:border-[#E63B1E]'
                  : 'min-h-[46px] rounded-sm pl-10 pr-11 text-sm bg-white border-[#D8D3C8] text-[#0E0E0D] placeholder:text-[#7A776F] focus-visible:border-[#0A0A09]'
            }`}
          />
          {hasQuery && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className={`absolute right-1.5 flex items-center justify-center rounded-sm transition-colors cursor-pointer ${
                isDesktop ? 'h-7 w-7' : 'h-10 w-10'
              } ${
                isDark
                  ? 'text-white/70 hover:text-white hover:bg-white/10'
                  : 'text-[#52504A] hover:text-[#0E0E0D] hover:bg-[#EAE6DC]'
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
            className="min-h-[54px] px-5 sm:px-7 rounded-r-sm rounded-l-none bg-[#E63B1E] text-white font-mono text-xs uppercase tracking-[0.14em] font-semibold hover:bg-[#C72E14] transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-[#E63B1E]"
          >
            Search
          </button>
        )}
      </div>

      {open && (
        <div
          className={
            isDesktop
              ? 'absolute right-0 top-[calc(100%+8px)] w-[370px] rounded-sm bg-[#F4F1EA] border border-[#0A0A09] shadow-[0_24px_48px_-14px_rgba(10,10,9,0.42)] overflow-hidden z-50 text-[#0E0E0D]'
              : isHero
                ? 'absolute left-0 right-0 top-[calc(100%+6px)] rounded-sm bg-[#F4F1EA] border border-[#0A0A09] shadow-[0_24px_48px_-14px_rgba(10,10,9,0.52)] overflow-hidden z-40 text-[#0E0E0D]'
                : 'mt-3 rounded-sm bg-white border border-[#D8D3C8] overflow-hidden text-[#0E0E0D]'
          }
        >
          {!hasQuery && recentSearches.length > 0 && (
            <div className="border-b border-[#D8D3C8]">
              <div className="px-3.5 py-2 bg-[#EAE6DC] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A]">
                <span>Recent searches</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setRecentSearches(clearRecentSearches())}
                  className="text-[#E63B1E] hover:underline font-semibold cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="px-3 py-2 flex flex-wrap gap-1.5 bg-white">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs text-[#0E0E0D]"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setQuery(term);
                        submitFreeSearch(term);
                      }}
                      className="min-h-[32px] pl-2.5 pr-1.5 inline-flex items-center gap-1.5 hover:text-[#E63B1E] cursor-pointer"
                    >
                      <Clock className="h-3 w-3 text-[#7A776F]" aria-hidden="true" />
                      <span>{term}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove recent search ${term}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setRecentSearches(removeRecentSearch(term))}
                      className="min-h-[32px] px-1.5 text-[#7A776F] hover:text-[#0E0E0D] cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="px-3.5 py-2 border-b border-[#D8D3C8] bg-[#EAE6DC] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A]">
            <span>{hasQuery ? `Matches for “${query.trim()}”` : 'Popular in Ho Chi Minh City'}</span>
            <span>↑↓ · Enter</span>
          </div>

          {isNoResult ? (
            <div className="p-5 bg-white text-center space-y-3" role="status" aria-live="polite">
              <p className="font-display text-sm font-bold text-[#0E0E0D]">
                No Saigon matches for “{query.trim()}”
              </p>
              <p className="text-xs text-[#52504A]">
                Try District 1, Thảo Điền, vintage, thrift, or denim.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-sm border border-[#D8D3C8] bg-white text-xs font-medium text-[#0E0E0D] hover:border-[#0A0A09] cursor-pointer"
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
                  className="min-h-[40px] px-3.5 py-1.5 rounded-sm bg-[#0A0A09] text-[#F4F1EA] text-xs font-medium hover:bg-[#E63B1E] cursor-pointer"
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
                className="divide-y divide-[#E4E0D6] bg-white max-h-[320px] overflow-y-auto overscroll-contain"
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
                        isSelected ? 'bg-[#EAE6DC]' : 'hover:bg-[#F4F1EA]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SuggestionIcon kind={item.kind} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0E0E0D] truncate">{item.label}</p>
                          <p className="text-xs text-[#52504A] truncate">{item.subtitle}</p>
                        </div>
                      </div>
                      {item.meta && (
                        <span className="font-mono text-[11px] text-[#7A776F] tabular-nums whitespace-nowrap shrink-0">
                          {item.meta}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-[#D8D3C8] bg-[#EAE6DC] p-2">
                <button
                  type="button"
                  onClick={() => submitFreeSearch()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-sm text-xs font-semibold text-[#0E0E0D] hover:bg-white flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>
                    {hasQuery
                      ? `Explore results for “${query.trim()}”`
                      : 'Open full Saigon discovery index'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#E63B1E]" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
