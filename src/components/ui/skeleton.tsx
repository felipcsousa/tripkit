import { cn } from "@/lib/utils"

type SkeletonProps = React.ComponentProps<"div"> & {
  /**
   * Semantic role for the skeleton block. Defaults to `"block"` so every
   * `Skeleton` rendered inside a `loading.tsx` is enumerable for the
   * block-count contract tests. Callers override only when a skeleton
   * has a distinct semantic role (e.g. `"callout"` for an
   * `InsightCallout`-shaped block).
   */
  "data-skeleton"?: string
}

function Skeleton({
  className,
  "data-skeleton": dataSkeleton = "block",
  ...props
}: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      data-skeleton={dataSkeleton}
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
