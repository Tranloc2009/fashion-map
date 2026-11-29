/**
 * Magic UI — Shimmer Button (@magicui/shimmer-button)
 * Source: https://magicui.design/r/shimmer-button.json
 * License: MIT (Copyright (c) Magic UI)
 * LOCALFIT adaptations: Saigon ink (#111111) & chalk (#F7F7F5) defaults, 8px editorial radius,
 * 44px minimum touch target, and reduced-motion pause compliance.
 */
import React, { type ComponentPropsWithoutRef, type CSSProperties } from "react"
import { useReducedMotion } from "motion/react"

import { cn } from "@/src/lib/utils"

export interface ShimmerButtonProps extends ComponentPropsWithoutRef<"button"> {
  shimmerColor?: string
  shimmerSize?: string
  borderRadius?: string
  shimmerDuration?: string
  background?: string
  className?: string
  children?: React.ReactNode
}

export const ShimmerButton = React.forwardRef<
  HTMLButtonElement,
  ShimmerButtonProps
>(
  (
    {
      shimmerColor = "#F7F7F5",
      shimmerSize = "0.06em",
      shimmerDuration = "3.2s",
      borderRadius = "8px",
      background = "#111111",
      className,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const prefersReducedMotion = useReducedMotion()

    return (
      <button
        type={type}
        style={
          {
            "--spread": "90deg",
            "--shimmer-color": shimmerColor,
            "--radius": borderRadius,
            "--speed": shimmerDuration,
            "--cut": shimmerSize,
            "--bg": background,
          } as CSSProperties
        }
        className={cn(
          "group relative z-0 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 overflow-hidden [border-radius:var(--radius)] border border-white/15 px-6 py-2.5 text-sm font-medium whitespace-nowrap text-[#F7F7F5] [background:var(--bg)]",
          "transform-gpu transition-transform duration-300 ease-in-out active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      >
        {/* spark container */}
        {!prefersReducedMotion && (
          <div
            aria-hidden="true"
            className={cn(
              "-z-30 blur-[2px]",
              "@container-[size] absolute inset-0 overflow-visible"
            )}
          >
            {/* spark */}
            <div className="animate-shimmer-slide motion-reduce:animate-none absolute inset-0 aspect-[1] h-[100cqh] rounded-none [mask:none]">
              {/* spark before */}
              <div className="animate-spin-around motion-reduce:animate-none absolute -inset-full w-auto [translate:0_0] rotate-0 [background:conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))]" />
            </div>
          </div>
        )}
        <span className="relative z-10 inline-flex items-center gap-2">
          {children}
        </span>

        {/* Highlight */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 size-full",
            "[border-radius:var(--radius)] shadow-[inset_0_-8px_10px_#ffffff1a]",
            "transform-gpu transition-all duration-300 ease-in-out",
            "group-hover:shadow-[inset_0_-6px_10px_#ffffff33]",
            "group-active:shadow-[inset_0_-10px_10px_#ffffff33]"
          )}
        />

        {/* backdrop */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-(--cut) -z-20 [border-radius:var(--radius)] [background:var(--bg)]"
          )}
        />
      </button>
    )
  }
)

ShimmerButton.displayName = "ShimmerButton"
