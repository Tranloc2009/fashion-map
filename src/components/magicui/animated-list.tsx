/**
 * Magic UI — Animated List (@magicui/animated-list)
 * Source: https://magicui.design/r/animated-list.json
 * License: MIT (Copyright (c) Magic UI)
 * LOCALFIT adaptations: renders full feed immediately without scale pop-in or timer churn
 * when prefers-reduced-motion / MotionConfig reducedMotion is active.
 */
import React, {
  useEffect,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
} from "react"
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type MotionProps,
} from "motion/react"

import { cn } from "@/src/lib/utils"

export function AnimatedListItem({ children }: { children: React.ReactNode }) {
  const prefersReducedMotion = useReducedMotion()

  if (prefersReducedMotion) {
    return <div className="mx-auto w-full">{children}</div>
  }

  const animations: MotionProps = {
    initial: { scale: 0.94, opacity: 0, y: -8 },
    animate: { scale: 1, opacity: 1, y: 0, originY: 0 },
    exit: { scale: 0.94, opacity: 0 },
    transition: { type: "spring", stiffness: 340, damping: 36 },
  }

  return (
    <motion.div {...animations} layout className="mx-auto w-full">
      {children}
    </motion.div>
  )
}

export interface AnimatedListProps extends ComponentPropsWithoutRef<"div"> {
  children: React.ReactNode
  delay?: number
}

export const AnimatedList = React.memo(
  ({ children, className, delay = 1000, ...props }: AnimatedListProps) => {
    const prefersReducedMotion = useReducedMotion()
    const [index, setIndex] = useState(0)
    const childrenArray = useMemo(
      () => React.Children.toArray(children),
      [children]
    )

    useEffect(() => {
      if (prefersReducedMotion) return
      let timeout: ReturnType<typeof setTimeout> | null = null

      if (index < childrenArray.length - 1) {
        timeout = setTimeout(() => {
          setIndex((prevIndex) => Math.min(prevIndex + 1, childrenArray.length - 1))
        }, delay)
      }

      return () => {
        if (timeout !== null) {
          clearTimeout(timeout)
        }
      }
    }, [index, delay, childrenArray.length, prefersReducedMotion])

    const itemsToShow = useMemo(() => {
      if (prefersReducedMotion) {
        return childrenArray.slice().reverse()
      }
      const clampedIndex = Math.min(index, Math.max(childrenArray.length - 1, 0))
      return childrenArray.slice(0, clampedIndex + 1).reverse()
    }, [index, childrenArray, prefersReducedMotion])

    return (
      <div
        className={cn("flex flex-col items-center gap-3", className)}
        {...props}
      >
        <AnimatePresence initial={!prefersReducedMotion}>
          {itemsToShow.map((item) => (
            <AnimatedListItem key={(item as React.ReactElement).key}>
              {item}
            </AnimatedListItem>
          ))}
        </AnimatePresence>
      </div>
    )
  }
)

AnimatedList.displayName = "AnimatedList"
