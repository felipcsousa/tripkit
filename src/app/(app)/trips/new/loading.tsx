import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

export default function NewTripLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/trips"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-9"
      >
        <ChevronLeft className="size-4" />
        Voltar para Viagens
      </Link>
      <div className="space-y-2">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="space-y-8" data-testid="form-skeleton">
        {/* required copy line */}
        <Skeleton className="h-4 w-72" />
        {/* Identidade */}
        <div className="space-y-5">
          <Skeleton className="h-4 w-20" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        </div>
        {/* Datas */}
        <div className="space-y-5">
          <Skeleton className="h-4 w-16" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          </div>
        </div>
        {/* Comercial */}
        <div className="space-y-5">
          <Skeleton className="h-4 w-24" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          </div>
        </div>
        <div className="mt-8 flex justify-end">
          <Skeleton className="h-11 w-36 rounded-lg" />
        </div>
      </div>
    </div>
  )
}
