"use client"

import { useEffect, useRef, useState } from "react"
import { animate, useReducedMotion } from "motion/react"

interface AnimatedNumberProps {
  /** Target numeric value. */
  value: number
  /** Formats the current number into a display string (e.g. BRL, percent). */
  format: (n: number) => string
  /** Animation duration in seconds. Default 0.9s. */
  duration?: number
  className?: string
}

/**
 * Counts from the previously rendered value to `value`, formatting each
 * frame via `format`. Re-runs whenever `value` changes; under
 * `prefers-reduced-motion`, renders the final formatted value immediately.
 */
export function AnimatedNumber({
  value,
  format,
  duration = 0.9,
  className,
}: AnimatedNumberProps) {
  const reduce = useReducedMotion()
  const [display, setDisplay] = useState(value)
  const previous = useRef(value)

  useEffect(() => {
    if (reduce) return
    if (previous.current === value) return

    // Capture the displayed value at the moment the effect runs (not just
    // the prop `value`) so a mid-flight prop change animates from whatever
    // was on screen, not from the previous target.
    const from = display
    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(v),
    })
    previous.current = value
    return () => controls.stop()
  }, [value, duration, reduce, display])

  return (
    <span className={className}>{format(reduce ? value : display)}</span>
  )
}