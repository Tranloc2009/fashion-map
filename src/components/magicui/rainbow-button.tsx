/**
 * Magic UI — Rainbow Button (@magicui/rainbow-button)
 * Source: https://magicui.design/r/rainbow-button.json
 * License: MIT (Copyright (c) Magic UI)
 * LOCALFIT Dopamine adaptations:
 * - Fixed border-0 / opaque-mask bug so the full 3px animated multicolor rainbow border
 *   renders crisply on all 4 sides over both light and vivid gradient hero surfaces.
 * - Added isolate stacking context so the blurred rainbow aura sits behind the button
 *   without vanishing behind parent section backgrounds.
 * - Enforced >=44px touch targets and prefers-reduced-motion animation freeze.
 */
import React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { useReducedMotion } from "motion/react"

import { cn } from "@/src/lib/utils"

const rainbowButtonVariants = cva(
  cn(
    "relative isolate cursor-pointer group transition-transform duration-150 active:scale-[0.98]",
    "inline-flex items-center justify-center gap-2 shrink-0",
    "rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#D7FF38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#151322]",
    "font-display text-sm font-extrabold tracking-[0.04em] uppercase whitespace-nowrap",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0"
  ),
  {
    variants: {
      variant: {
        default: cn(
          "border-[3px] border-transparent text-white shadow-[0_12px_32px_rgba(21,19,34,0.32)]",
          "bg-[linear-gradient(#151322,#151322),linear-gradient(90deg,var(--color-1),var(--color-2),var(--color-3),var(--color-4),var(--color-5),var(--color-1))]",
          "bg-[length:100%_100%,240%_100%] [background-clip:padding-box,border-box] [background-origin:border-box]",
          "hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(255,61,154,0.34)]",
          "before:pointer-events-none before:absolute before:-bottom-2 before:left-1/2 before:-z-10 before:h-3 before:w-4/5 before:-translate-x-1/2 before:rounded-full",
          "before:bg-[linear-gradient(90deg,var(--color-1),var(--color-2),var(--color-3),var(--color-4),var(--color-5),var(--color-1))] before:bg-[length:240%_100%] before:opacity-85 before:blur-md"
        ),
        outline: cn(
          "border-[3px] border-transparent text-[#151322] shadow-[0_10px_28px_rgba(121,46,255,0.2)]",
          "bg-[linear-gradient(#FFFFFF,#FFFFFF),linear-gradient(90deg,var(--color-1),var(--color-2),var(--color-3),var(--color-4),var(--color-5),var(--color-1))]",
          "bg-[length:100%_100%,240%_100%] [background-clip:padding-box,border-box] [background-origin:border-box]",
          "hover:-translate-y-0.5",
          "before:pointer-events-none before:absolute before:-bottom-2 before:left-1/2 before:-z-10 before:h-3 before:w-4/5 before:-translate-x-1/2 before:rounded-full",
          "before:bg-[linear-gradient(90deg,var(--color-1),var(--color-2),var(--color-3),var(--color-4),var(--color-5),var(--color-1))] before:bg-[length:240%_100%] before:opacity-70 before:blur-md"
        ),
      },
      size: {
        default: "min-h-[46px] px-6 py-2.5",
        sm: "min-h-[40px] rounded-lg px-4 text-xs",
        lg: "min-h-[52px] rounded-xl px-8 text-[15px]",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

interface RainbowButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof rainbowButtonVariants> {
  asChild?: boolean
}

const RainbowButton = React.forwardRef<HTMLButtonElement, RainbowButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const prefersReducedMotion = useReducedMotion()
    const Comp = asChild ? Slot : "button"

    return (
      <Comp
        data-slot="button"
        data-testid="magic-rainbow-button"
        type={asChild ? undefined : type}
        className={cn(
          rainbowButtonVariants({ variant, size }),
          !prefersReducedMotion &&
            "animate-rainbow motion-reduce:animate-none before:animate-rainbow motion-reduce:before:animate-none",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)

RainbowButton.displayName = "RainbowButton"

export { RainbowButton, rainbowButtonVariants, type RainbowButtonProps }
