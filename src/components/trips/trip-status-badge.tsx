"use client"

import { motion, useReducedMotion } from "motion/react"
import { Badge } from "@/components/ui/badge"
import { tripGroupStatusLabel, type TripGroupStatus } from "@/domains/trips"

const variants: Record<TripGroupStatus, "default" | "secondary" | "outline" | "destructive" | "success"> = {
  draft: "outline",
  capturing: "default",
  negotiating: "secondary",
  attention: "destructive",
  // DESIGN.md §2 Passport Yellow Rule: Passport Yellow (the `default`
  // variant) is reserved for the single primary CTA on a screen.
  // `capturing` keeps it because the pulse-animated yellow IS the
  // canonical "active recruitment" state. `confirmed` is a terminal
  // success state, not a creation CTA, so it uses the green `success`
  // treatment — keeping yellow scarce.
  confirmed: "success",
  closed: "secondary",
}

/**
 * Trip status badge. When the trip is `capturing`, the badge plays a single
 * 280ms scale pulse via motion key-remount: changing `key` forces a fresh
 * mount, so `initial → animate` runs again with no local state, ref, or
 * effect to coordinate.
 *
 * Status changes that don't land on `capturing` render the plain Badge
 * directly — no motion wrapper, no remount cost.
 *
 * Under `prefers-reduced-motion`, renders the badge plain (no animation).
 */
export function TripStatusBadge({ status }: { status: TripGroupStatus | null }) {
  const reduce = useReducedMotion()

  if (status === null) {
    return (
      <Badge variant="outline" aria-label="Status indisponível">
        —
      </Badge>
    )
  }

  const badge = <Badge variant={variants[status]}>{tripGroupStatusLabel(status)}</Badge>

  // Skip the motion wrapper entirely for statuses that don't animate.
  if (reduce || status !== "capturing") return badge

  return (
    <motion.span
      key={status}
      className="inline-flex"
      initial={{ scale: 1 }}
      animate={{ scale: [1, 1.08, 1] }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      {badge}
    </motion.span>
  )
}