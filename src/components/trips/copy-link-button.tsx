"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"

interface CopyLinkButtonProps {
  /** The path (relative) or absolute URL to copy. Origin is prepended for relative paths. */
  href: string
  /** Button label override for the idle state. */
  idleLabel?: string
  className?: string
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
}

/**
 * Copy-to-clipboard button with a Copy → Check icon crossfade and label swap.
 * Reused in the trip header and the trip overview status rail.
 *
 * Under `prefers-reduced-motion`, the icon/text swaps instantly (no crossfade).
 */
export function CopyLinkButton({
  href,
  idleLabel = "Copiar link",
  className,
  variant = "outline",
  size = "sm",
}: CopyLinkButtonProps) {
  const reduce = useReducedMotion()
  const [copied, setCopied] = useState(false)
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Always clear any pending reset on unmount to avoid setState-after-unmount.
  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current)
    }
  }, [])

  async function handleCopy() {
    const absolute = href.startsWith("http")
      ? href
      : `${window.location.origin}${href}`
    try {
      await navigator.clipboard.writeText(absolute)
    } catch {
      // Clipboard may be unavailable (permissions, non-secure context); fail silently.
      return
    }
    setCopied(true)
    if (resetTimer.current) clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setCopied(false), 2000)
  }

  const label = copied ? "Copiado" : idleLabel

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      onClick={handleCopy}
    >
      {/* Label stays plain text so the accessible name updates synchronously
          with state; only the icon crossfades (visual feedback). */}
      <span aria-hidden="true">
        {reduce ? (
          copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={copied ? "copied" : "idle"}
              className="inline-flex"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            </motion.span>
          </AnimatePresence>
        )}
      </span>
      {/* Live region announces the label swap to screen readers. */}
      <span className="sr-only" aria-live="polite">
        {label}
      </span>
      <span aria-hidden="true">{label}</span>
    </Button>
  )
}