export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <div className="h-8 w-2/3 animate-pulse rounded-md bg-muted" />
      <div className="h-4 w-full animate-pulse rounded-md bg-muted" />
      <div className="h-4 w-5/6 animate-pulse rounded-md bg-muted" />
      <div className="mt-6 space-y-3">
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-10 w-full animate-pulse rounded-md bg-muted" />)}
      </div>
    </div>
  )
}
