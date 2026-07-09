import { Skeleton } from "@/components/ui/skeleton"
import { Panel } from "@/components/ui/panel"

export default function Loading() {
  // The authenticated `app/(app)/layout.tsx` already wraps every
  // route child in `mx-auto max-w-[1280px] px-4 pb-6 pt-14
  // md:px-8 md:py-8`, so this loading state MUST NOT add a second
  // `px-4 py-8 md:py-12 pb-24` page-padding wrapper around its
  // content. Page-level spacing is owned by the layout.
  return (
    <div className="mx-auto max-w-5xl space-y-6 md:space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Panel title="Identidade visual">
            <div className="space-y-6">
              <div className="space-y-2">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-32 w-full sm:w-40 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-10 w-40 rounded-lg" />
              </div>
            </div>
          </Panel>

          <Panel title="Mensagens da página pública">
            <div className="space-y-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-64" />
                  <Skeleton className="h-24 w-full rounded-lg" />
                  <Skeleton className="h-3 w-12 ml-auto" />
                </div>
              ))}
            </div>
          </Panel>

          <div className="flex justify-end pt-2">
            <Skeleton className="h-11 w-40 rounded-lg" />
          </div>
        </div>

        <div className="space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
    </div>
  )
}
