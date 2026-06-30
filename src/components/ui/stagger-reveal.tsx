"use client"

import { type ReactNode } from "react"
import { motion, useReducedMotion, type Variants } from "motion/react"

const EASE = [0.16, 1, 0.3, 1] as const

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, ease: EASE },
  },
}

/**
 * Stagger reveal container. Children must be `<StaggerRevealItem>` to
 * participate in the stagger.
 *
 * Respects `prefers-reduced-motion`: when set, renders a plain div with no
 * transform/opacity animation.
 */
export function StaggerReveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const reduce = useReducedMotion()

  if (reduce) {
    return <div className={className}>{children}</div>
  }

  const variants: Variants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.05, delayChildren: delay } },
  }

  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={variants}
    >
      {children}
    </motion.div>
  )
}

/**
 * Item that participates in a parent `<StaggerReveal>` stagger. Renders a
 * fade + 8px y-rise. Under reduced motion, renders a plain div (no animation).
 */
export function StaggerRevealItem({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const reduce = useReducedMotion()

  if (reduce) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  )
}