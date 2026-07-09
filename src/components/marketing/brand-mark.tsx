import Link from "next/link"
import { cn } from "@/lib/utils"

type BrandMarkProps = {
  className?: string
  href?: string
  /** On ink/dark surfaces (auth panel, close bands). */
  onDark?: boolean
}

/**
 * Shared TripKit mark for logged-out marketing surfaces.
 * Yellow tile is the sole permanent brand mark exception to the
 * Passport Yellow create-only rule (logo lockup, not a second CTA).
 */
export function BrandMark({
  className,
  href = "/",
  onDark = false,
}: BrandMarkProps) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2.5", className)}
      aria-label="TripKit — página inicial"
    >
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <span className="text-[13px] font-bold leading-none">T</span>
      </span>
      <span
        className={cn(
          "text-[15px] font-semibold tracking-tight",
          onDark ? "text-background" : "text-foreground",
        )}
      >
        TripKit
      </span>
    </Link>
  )
}
