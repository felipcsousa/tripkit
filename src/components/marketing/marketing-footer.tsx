import Link from "next/link"
import { BrandMark } from "./brand-mark"

type MarketingFooterProps = {
  tagline?: string
}

export function MarketingFooter({
  tagline = "Form, pipeline e cobrança. Para agências de grupo.",
}: MarketingFooterProps) {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-border-hairline">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex flex-col gap-3">
          <BrandMark />
          <p className="max-w-[40ch] text-sm text-muted-foreground">{tagline}</p>
        </div>

        <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-6">
          <nav className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Rodapé">
            <Link
              href="/"
              className="min-h-11 inline-flex items-center hover:text-foreground md:min-h-0"
            >
              Início
            </Link>
            <Link
              href="/blog"
              className="min-h-11 inline-flex items-center hover:text-foreground md:min-h-0"
            >
              Blog
            </Link>
            <Link
              href="/login?mode=login"
              className="min-h-11 inline-flex items-center hover:text-foreground md:min-h-0"
            >
              Entrar
            </Link>
          </nav>
          <p className="text-xs">© {year} TripKit</p>
        </div>
      </div>
    </footer>
  )
}
