import * as React from "react"
import { cn } from "@/lib/utils"

type MonoAs = "span" | "p" | "div" | "dd" | "time"

type MonoTextProps<T extends MonoAs = "span"> = {
  as?: T
  className?: string
  children?: React.ReactNode
} & Omit<React.ComponentPropsWithoutRef<T>, "as" | "className" | "children">

/**
 * Numeric/data text in Geist Mono — design.md Mono Rule.
 * Prefer this over sprinkling `font-mono tabular-nums` so consumers
 * share one contract and tests can target a single primitive.
 *
 * Polymorphic: `as="time"` accepts `dateTime`, `as="dd"` accepts dd props, etc.
 */
export function MonoText<T extends MonoAs = "span">({
  className,
  children,
  as,
  ...props
}: MonoTextProps<T>) {
  const Comp = (as ?? "span") as React.ElementType
  return (
    <Comp className={cn("font-mono tabular-nums", className)} {...props}>
      {children}
    </Comp>
  )
}
