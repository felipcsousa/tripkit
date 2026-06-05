import Link from "next/link"

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4">
          <Link href="/" className="flex items-center gap-2" aria-label="TripKit">
            <div className="flex size-6 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
              <span className="text-[11px] font-bold leading-none">T</span>
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-foreground">TripKit</span>
          </Link>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}
