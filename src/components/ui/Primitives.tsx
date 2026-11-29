import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export function Card({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`bg-white border border-[#E3E3DD] rounded-lg ${className}`}>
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
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white border border-[#E3E3DD] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3E3DD]">
          <h2 className="font-display text-lg font-semibold text-[#111111]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-md text-[#575752] hover:text-[#111111] hover:bg-[#EFEFEB] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </div>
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
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[80vh] rounded-t-2xl bg-white border-t border-[#E3E3DD] shadow-2xl flex flex-col overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-2.5 pb-1 flex justify-center">
          <span className="h-1.5 w-10 rounded-full bg-[#D1D1CA]" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between px-5 py-2.5 border-b border-[#E3E3DD]">
          <h3 className="font-display text-base font-semibold text-[#111111] truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-md text-[#575752] hover:text-[#111111]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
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
    <div role="group" aria-label={label} className="flex items-center gap-1.5 overflow-x-auto pb-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer border ${
              active
                ? 'bg-[#111111] text-[#F7F7F5] border-[#111111]'
                : 'bg-white text-[#575752] border-[#E3E3DD] hover:border-[#111111] hover:text-[#111111]'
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
  return <div className={`animate-pulse rounded bg-[#E8E8E2] ${className}`} aria-hidden="true" />;
}

export function ShopGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-label="Loading shops">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="bg-white border border-[#E3E3DD] rounded-lg overflow-hidden">
          <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
          <div className="p-5 space-y-3">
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
    <div className="rounded-lg border border-[#E3E3DD] bg-white px-6 py-12 text-center">
      <h3 className="font-display text-lg font-semibold text-[#111111]">{title}</h3>
      <p className="mt-2 max-w-md mx-auto text-sm text-[#575752] leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="secondary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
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
      className="rounded-lg border border-[#F5C6C0] bg-[#FEF6F5] px-6 py-8 text-center"
    >
      <h3 className="font-display text-base font-semibold text-[#991B1B]">{title}</h3>
      <p className="mt-1.5 max-w-md mx-auto text-sm text-[#7F1D1D]">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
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
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
