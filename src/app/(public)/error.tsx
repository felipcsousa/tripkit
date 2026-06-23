"use client"

import { useEffect } from "react"
import { AlertTriangle } from "lucide-react"
import { showError } from "@/lib/feedback"

export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      console.error("[public/error] digest:", error.digest ?? "(no digest)")
    } else {
      console.error("[public/error]", error)
    }
    showError("Algo deu errado. Tente novamente.")
  }, [error])

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="max-w-md rounded-lg border border-destructive/30 bg-card p-6 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10">
          <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">Não conseguimos carregar essa página</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ocorreu um erro inesperado. Tente novamente em alguns instantes.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  )
}
