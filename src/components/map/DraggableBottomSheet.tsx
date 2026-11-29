import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

export type BottomSheetSnap = 'peek' | 'half' | 'full';

interface DraggableBottomSheetProps {
  snap: BottomSheetSnap;
  onSnapChange: (snap: BottomSheetSnap) => void;
  title: string;
  subtitle?: string;
  onCloseSelection?: () => void;
  children: React.ReactNode;
}

const SNAP_HEIGHT_CLASS: Record<BottomSheetSnap, string> = {
  peek: 'h-[78px]',
  half: 'h-[54dvh]',
  full: 'h-[78dvh]',
};

/**
 * Mobile draggable bottom sheet positioned cleanly above the 60px mobile bottom tab bar.
 * Supports pointer drag gestures (composited translateY during drag) plus accessible tap controls.
 */
export function DraggableBottomSheet({
  snap,
  onSnapChange,
  title,
  subtitle,
  onCloseSelection,
  children,
}: DraggableBottomSheetProps) {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startYRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const cycleSnap = () => {
    if (snap === 'peek') {
      onSnapChange('half');
    } else if (snap === 'half') {
      onSnapChange('full');
    } else {
      onSnapChange('peek');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    startYRef.current = e.clientY;
    pointerIdRef.current = e.pointerId;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startYRef.current === null) return;
    const delta = e.clientY - startYRef.current;
    const clamped = Math.max(-160, Math.min(180, delta));
    setDragOffsetY(clamped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startYRef.current === null) return;
    const delta = e.clientY - startYRef.current;
    if (pointerIdRef.current !== null) {
      try {
        e.currentTarget.releasePointerCapture(pointerIdRef.current);
      } catch {
        // Ignore if capture was already released
      }
    }
    startYRef.current = null;
    pointerIdRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);

    if (delta < -42) {
      if (snap === 'peek') onSnapChange('half');
      else if (snap === 'half') onSnapChange('full');
    } else if (delta > 42) {
      if (snap === 'full') onSnapChange('half');
      else if (snap === 'half') onSnapChange('peek');
    }
  };

  return (
    <section
      aria-label={title}
      data-testid="mobile-map-bottom-sheet"
      data-snap={snap}
      style={{
        transform: dragOffsetY !== 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
      }}
      className={`lg:hidden fixed left-0 right-0 bottom-[60px] z-30 bg-[#F4F1EA] border-t-2 border-[#0A0A09] rounded-t-xl shadow-[0_-12px_32px_rgba(10,10,9,0.28)] flex flex-col overflow-hidden ${
        SNAP_HEIGHT_CLASS[snap]
      } ${isDragging ? '' : 'transition-[height,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'}`}
    >
      {/* Draggable Handle Header */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className="shrink-0 select-none touch-none border-b border-[#D8D3C8] bg-[#F4F1EA] px-4 pt-2 pb-2.5 cursor-grab active:cursor-grabbing"
      >
        <div className="flex justify-center pb-1.5">
          <span className="h-1 w-10 rounded-full bg-[#0A0A09]/35" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={cycleSnap}
            aria-expanded={snap !== 'peek'}
            aria-label={
              snap === 'peek'
                ? `Expand ${title} drawer`
                : snap === 'half'
                  ? `Expand ${title} to full view`
                  : `Collapse ${title} drawer`
            }
            className="flex-1 min-h-[44px] -my-2 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold tracking-[-0.02em] text-[#0E0E0D] truncate">
                {title}
              </p>
              {subtitle ? (
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#52504A] truncate">
                  {subtitle}
                </p>
              ) : null}
            </div>
            <span className="h-8 w-8 rounded-sm bg-[#0A0A09] text-[#F4F1EA] flex items-center justify-center shrink-0">
              {snap === 'full' ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {onCloseSelection ? (
            <button
              type="button"
              onClick={onCloseSelection}
              aria-label="Close selected shop preview"
              className="min-h-[44px] min-w-[44px] -my-2 -mr-1.5 flex items-center justify-center rounded-sm text-[#52504A] hover:text-[#0E0E0D] hover:bg-[#EAE6DC] cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Scrollable Sheet Body */}
      {snap !== 'peek' ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white px-4 py-3.5">
          {children}
        </div>
      ) : null}
    </section>
  );
}
