/**
 * Magic UI — Rainbow Button (@magicui/rainbow-button)
 * Source: https://magicui.design/r/rainbow-button.json
 * License: MIT (Copyright (c) Magic UI)
 * LOCALFIT adaptations: optional showcase-only CTA with 44px minimum touch targets,
 * high-contrast ink tokens, and reduced-motion animation freeze.
 */
import React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { useReducedMotion } from "motion/react"

import { cn } from "@/src/lib/utils"

const rainbowButtonVariants = cva(
  cn(
    "relative cursor-pointer group transition-all",
    "inline-flex items-center justify-center gap-2 shrink-0",
    "rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#111111]",
    "text-sm font-medium whitespace-nowrap",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0"
  ),
  {
    variants: {
      variant: {
        default:
          "border-0 bg-[linear-gradient(#111111,#111111),linear-gradient(#111111_50%,rgba(17,17,17,0.65)_80%,rgba(17,17,17,0)),linear-gradient(90deg,var(--color-1),var(--color-5),var(--color-3),var(--color-4),var(--color-2))] bg-[length:200%] text-[#F7F7F5] [background-clip:padding-box,border-box,border-box] [background-origin:border-box] [border:calc(0.125rem)_solid_transparent] before:absolute before:bottom-[-20%] before:left-1/2 before:-z-10 before:h-1/5 before:w-3/5 before:-translate-x-1/2 before:bg-[linear-gradient(90deg,var(--color-1),var(--color-5),var(--color-3),var(--color-4),var(--color-2))] before:bg-[length:200%] before:[filter:blur(0.75rem)]",
        outline:
          "border border-[#D8D8D1] border-b-transparent bg-[linear-gradient(#ffffff,#ffffff),linear-gradient(#ffffff_50%,rgba(17,17,17,0.45)_80%,rgba(17,17,17,0)),linear-gradient(90deg,var(--color-1),var(--color-5),var(--color-3),var(--color-4),var(--color-2))] bg-[length:200%] text-[#111111] [background-clip:padding-box,border-box,border-box] [background-origin:border-box] before:absolute before:bottom-[-20%] before:left-1/2 before:-z-10 before:h-1/5 before:w-3/5 before:-translate-x-1/2 before:bg-[linear-gradient(90deg,var(--color-1),var(--color-5),var(--color-3),var(--color-4),var(--color-2))] before:bg-[length:200%] before:[filter:blur(0.75rem)]",
      },
      size: {
        default: "min-h-[44px] px-5 py-2.5",
        sm: "min-h-[38px] rounded-md px-3.5 text-xs",
        lg: "min-h-[48px] rounded-lg px-8",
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
