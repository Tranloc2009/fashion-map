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
  half: 'h-[56dvh]',
  full: 'h-[80dvh]',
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
      className={`lg:hidden fixed left-0 right-0 bottom-[60px] z-30 bg-white border-t-2 border-x-2 border-[#151322] rounded-t-3xl shadow-[0_-10px_32px_rgba(21,19,34,0.24)] flex flex-col overflow-hidden ${
        SNAP_HEIGHT_CLASS[snap]
      } ${isDragging ? '' : 'transition-[height,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'}`}
    >
      {/* Draggable Handle Header */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className="shrink-0 select-none touch-none border-b border-[#DDD6F6] bg-white px-4 pt-2 pb-2.5 cursor-grab active:cursor-grabbing"
      >
        <div className="flex justify-center pb-1.5">
          <span className="h-1.5 w-12 rounded-full bg-[#792EFF]/45" aria-hidden="true" />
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
              <p className="font-display text-sm font-extrabold text-[#151322] truncate">{title}</p>
              {subtitle ? (
                <p className="text-[11px] font-medium text-[#4A4461] truncate">{subtitle}</p>
              ) : null}
            </div>
            <span className="h-8 w-8 rounded-xl bg-[#F0ECFF] border border-[#151322]/15 text-[#792EFF] flex items-center justify-center shrink-0">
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
              className="min-h-[44px] min-w-[44px] -my-2 -mr-1.5 flex items-center justify-center rounded-xl text-[#4A4461] hover:text-[#FF3D9A] hover:bg-[#FFEAF4] cursor-pointer shrink-0 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Scrollable Sheet Body */}
      {snap !== 'peek' ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}
