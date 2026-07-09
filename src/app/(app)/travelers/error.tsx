"use client"

import { useEffect } from "react"
import { AlertTriangle } from "lucide-react"
import { showError } from "@/lib/feedback"

/**
 * Segment error boundary for /travelers so a list-only crash does not leave
 * an empty main under the authenticated shell (dogfood BUG-001).
 */
export default function TravelersError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      console.error("[travelers/error] digest:", error.digest ?? "(no digest)")
    } else {
      console.error("[travelers/error]", error)
    }
    showError("Não foi possível carregar a lista de clientes.")
  }, [error])

  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6">
      <div className="max-w-md rounded-lg border border-destructive/30 bg-card p-6 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10">
          <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">Erro ao carregar clientes</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A lista não pôde ser montada. Tente novamente; se o problema continuar,
          recarregue a página.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  )
}
