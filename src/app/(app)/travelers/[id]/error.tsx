"use client"

import Link from "next/link"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"

export default function ClientesDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Next.js already reports route errors server-side. This hook is
    // reserved for a future analytics integration (e.g. forwarding
    // error.digest to Sentry) — intentionally a no-op until then.
  }, [error])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Não foi possível carregar o cliente.</h1>
      <p className="text-sm text-muted-foreground">Tente novamente em alguns instantes.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={reset}>
          Tentar novamente
        </Button>
        <Button variant="outline" render={<Link href="/travelers" />}>
          Voltar para clientes
        </Button>
      </div>
    </div>
  )
}
