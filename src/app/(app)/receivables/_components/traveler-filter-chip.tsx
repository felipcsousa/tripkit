import Link from "next/link"
import { X } from "lucide-react"

interface TravelerFilterChipProps {
  /** Full name as it should appear in the chip label. */
  travelerName: string | null
  /** Safe, non-identifying label used when the name lookup returns no value. */
  fallbackLabel?: string
  /**
   * Destination of the Limpar link. The page passes either
   * `/receivables` (no other params) or `/receivables?period=...`
   * to preserve the user's active period preset.
   */
  clearHref: string
}

/**
 * Renders the active "Filtrando por {name} · Limpar" pill above the
 * receivables hero when `?traveler=<uuid>` is honored. Server-rendered;
 * the Limpar action is a plain link (no client state) so the chip
 * plays nicely with deep-links and back/forward navigation.
 */
export function TravelerFilterChip({
  travelerName,
  fallbackLabel = "Cliente não encontrado",
  clearHref,
}: TravelerFilterChipProps) {
  const name = travelerName?.trim() || fallbackLabel.trim()
  if (!name) return null

  return (
    <div
      data-testid="traveler-filter-chip"
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-hairline bg-surface-secondary px-3 text-sm text-foreground md:min-h-9"
      aria-label={`Filtro ativo: ${name}`}
    >
      <span>
        Filtrando por <span className="font-semibold">{name}</span>
      </span>
      <Link
        href={clearHref}
        aria-label={`Limpar filtro de ${name}`}
        className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30 md:min-h-9"
      >
        <X className="size-3.5" aria-hidden />
        Limpar
      </Link>
    </div>
  )
}
