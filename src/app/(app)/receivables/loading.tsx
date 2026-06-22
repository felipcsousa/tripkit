import { ReceivablesSkeleton } from "./_components/receivables-skeleton"

export default function ReceivablesLoading() {
  return (
    <div className="space-y-6 md:space-y-7">
      <div className="space-y-2">
        <div className="h-7 w-40 rounded-md bg-muted" />
        <div className="h-4 w-72 rounded-md bg-muted" />
      </div>
      <ReceivablesSkeleton />
    </div>
  )
}
