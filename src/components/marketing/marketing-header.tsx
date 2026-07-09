import Link from "next/link"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { BrandMark } from "./brand-mark"

export type MarketingNavActive = "home" | "blog" | "auth" | "none"

type MarketingHeaderProps = {
  active?: MarketingNavActive
}

/**
 * Sticky chrome for homepage, blog, and auth.
 * Passport Yellow only on the primary create CTA.
 */
export function MarketingHeader({ active = "none" }: MarketingHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border-hairline bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
        <div className="flex min-w-0 items-center gap-8">
          <BrandMark />
          <nav
            className="hidden items-center gap-0.5 sm:flex"
            aria-label="Principal"
          >
            <NavLink href="/" active={active === "home"}>
              Início
            </NavLink>
            <NavLink href="/blog" active={active === "blog"}>
              Blog
            </NavLink>
          </nav>
        </div>

        <nav className="flex shrink-0 items-center gap-2" aria-label="Conta">
          <Link
            href="/login?mode=login"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "min-h-11 min-w-11 md:min-h-10",
              active === "auth" && "bg-muted",
            )}
          >
            Entrar
          </Link>
          <Link
            href="/login?mode=signup"
            className={cn(
              buttonVariants({ size: "default" }),
              "min-h-11 px-4 md:min-h-10",
            )}
          >
            Montar formulário
          </Link>
        </nav>
      </div>
    </header>
  )
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string
  active: boolean
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors md:min-h-9",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  )
}
