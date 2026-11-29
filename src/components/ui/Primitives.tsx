import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../config/designTokens';
import { Button } from './Button';

const EDITORIAL_EASE = DESIGN_TOKENS.motion.editorialEase;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapFocusInContainer(container: HTMLElement | null, event: KeyboardEvent) {
  if (event.key !== 'Tab' || !container) return;
  const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null && !el.hasAttribute('aria-hidden')
  );
  if (focusable.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (event.shiftKey) {
    if (!active || active === first || !container.contains(active)) {
      event.preventDefault();
      last.focus();
    }
  } else if (!active || active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

export function Card({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`bg-white border border-[#D8D3C8] rounded-sm ${className}`}>
      {children}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => panelRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      trapFocusInContainer(panelRef.current, e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] overscroll-contain"
          onClick={onClose}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
            className="w-full max-w-lg rounded-xl bg-white border border-[#E3E3DD] shadow-xl overflow-hidden focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E3DD]">
              <h2 className="font-display text-lg font-semibold text-[#111111] truncate pr-2">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-md text-[#575752] hover:text-[#111111] hover:bg-[#EFEFEB] cursor-pointer transition-colors shrink-0"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 max-h-[75vh] overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function LightboxModal({
  open,
  photos,
  initialIndex = 0,
  onClose,
}: {
  open: boolean;
  photos: Array<{
    id: string;
    url: string;
    alt: string;
    caption?: string;
    credit?: string;
    capturedAt?: string;
    source?: 'storefront' | 'community';
  }>;
  initialIndex?: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex, open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => dialogRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setIndex((i) => (i + 1) % photos.length);
        return;
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIndex((i) => (i - 1 + photos.length) % photos.length);
        return;
      }
      trapFocusInContainer(dialogRef.current, e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [open, photos.length, onClose]);

  const current = photos[index] ?? photos[0];

  return (
    <AnimatePresence>
      {open && current ? (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Storefront photography viewer"
          data-testid="shop-lightbox-viewer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/92 flex flex-col items-center justify-center p-4 overscroll-contain focus:outline-none"
          onClick={onClose}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between text-[#F7F7F5] mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                data-testid="lightbox-counter"
                className="font-mono text-xs tabular-nums opacity-90 shrink-0"
              >
                {index + 1} / {photos.length}
              </span>
              {current.credit ? (
                <span className="text-xs text-white/70 truncate">
                  {current.credit}
                  {current.capturedAt ? ` · ${current.capturedAt}` : ''}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              className="min-h-[44px] min-w-[44px] rounded-md flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            className="relative w-full max-w-4xl aspect-[16/10] rounded-lg overflow-hidden bg-[#1A1A18]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={current.url}
              alt={current.alt}
              referrerPolicy="no-referrer"
              decoding="async"
              className="w-full h-full object-contain"
            />
            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  data-control="SHOP-PREVIOUS-IMAGE"
                  onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-black/65 text-white hover:bg-black/90 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-control="SHOP-NEXT-IMAGE"
                  onClick={() => setIndex((i) => (i + 1) % photos.length)}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-black/65 text-white hover:bg-black/90 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </motion.div>

          <p
            data-testid="lightbox-caption"
            className="mt-3 text-xs text-white/85 text-center max-w-2xl leading-relaxed"
          >
            {current.caption || current.alt}
          </p>

          {photos.length > 1 ? (
            <div
              className="mt-4 flex items-center gap-2 overflow-x-auto max-w-4xl pb-1"
              onClick={(e) => e.stopPropagation()}
            >
              {photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  aria-label={`View image ${idx + 1}: ${photo.alt}`}
                  aria-current={idx === index ? 'true' : undefined}
                  className={`h-14 w-20 rounded overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                    idx === index
                      ? 'border-[#F7F7F5] opacity-100'
                      : 'border-transparent opacity-55 hover:opacity-85'
                  }`}
                >
                  <img
                    src={photo.url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setExpanded(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    const prevFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => sheetRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      trapFocusInContainer(sheetRef.current, e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 lg:hidden overscroll-contain"
          onClick={onClose}
        >
          <motion.div
            ref={sheetRef}
            tabIndex={-1}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className={`w-full ${
              expanded ? 'max-h-[90vh]' : 'max-h-[72vh]'
            } rounded-t-2xl bg-white border-t border-[#E3E3DD] shadow-2xl flex flex-col overflow-hidden pb-safe focus:outline-none`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Collapse sheet' : 'Expand sheet'}
              className="pt-2.5 pb-1 flex justify-center w-full cursor-pointer"
            >
              <span className="h-1.5 w-10 rounded-full bg-[#D1D1CA]" aria-hidden="true" />
            </button>
            <div className="flex items-center justify-between px-5 py-2 border-b border-[#E3E3DD]">
              <h3 className="font-display text-base font-semibold text-[#111111] truncate pr-2">
                {title}
              </h3>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  aria-label={expanded ? 'Reduce sheet height' : 'Expand sheet height'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-[#575752] hover:text-[#111111] cursor-pointer"
                >
                  {expanded ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={`Close ${title}`}
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-md text-[#575752] hover:text-[#111111] cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function FilterButtonGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer border active:scale-[0.98] ${
              active
                ? 'bg-[#0A0A09] text-[#F4F1EA] border-[#0A0A09]'
                : 'bg-white text-[#52504A] border-[#D8D3C8] hover:border-[#0A0A09] hover:text-[#0A0A09]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function SkeletonBlock({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-sm bg-[#E4E0D6] ${className}`} aria-hidden="true" />;
}

export function ShopGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-label="Loading stores…">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="bg-white border border-[#D8D3C8] rounded-sm overflow-hidden">
          <SkeletonBlock className="aspect-[4/5] w-full rounded-none" />
          <div className="p-4 space-y-3">
            <SkeletonBlock className="h-3 w-1/2" />
            <SkeletonBlock className="h-5 w-3/4" />
            <SkeletonBlock className="h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-sm border border-[#D8D3C8] bg-white px-6 py-14 text-center">
      <h3 className="font-display text-xl font-bold tracking-tight text-[#0E0E0D]">{title}</h3>
      <p className="mt-2 max-w-md mx-auto text-sm text-[#52504A] leading-relaxed">{description}</p>
      {actionLabel && onAction ? (
        <div className="mt-5">
          <Button variant="secondary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className="rounded-lg border border-[#F5C6C0] bg-[#FEF6F5] px-6 py-8 text-center"
    >
      <h3 className="font-display text-base font-semibold text-[#991B1B]">{title}</h3>
      <p className="mt-1.5 max-w-md mx-auto text-sm text-[#7F1D1D]">{message}</p>
      {onRetry ? (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  priority = false,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EAEAE4] text-[#575752] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-display text-sm font-semibold text-[#111111]">
          {fallbackTitle ?? 'LOCALFIT Saigon'}
        </span>
        <span className="mt-1 text-xs text-[#575752]">Storefront photography</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
