import { computeInitials } from "@/lib/initials"
import type { PublicBranding } from "@/domains/agencies"

type PublicFormHeaderProps = {
  agency: { name: string; branding: PublicBranding | null }
}

export function PublicFormHeader({ agency }: PublicFormHeaderProps) {
  const { name, branding } = agency
  const initials = computeInitials(name)
  const hasAccent = Boolean(branding?.accent)
  const logo = branding?.logo

  const avatarClass = hasAccent
    ? "flex size-9 items-center justify-center rounded-md bg-[var(--agency-accent)] text-[var(--agency-accent-fg)] overflow-hidden"
    : "flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground overflow-hidden"

  return (
    <header
      aria-label={`Cabeçalho — ${name}`}
      className="border-b border-border bg-card"
    >
      <div
        className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4"
        data-testid="public-form-header"
      >
        <div className={avatarClass}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logo.value}
              alt={`Logo de ${name}`}
              className="size-full object-cover"
            />
          ) : (
            <span
              className="text-[13px] font-bold leading-none"
              aria-hidden="true"
            >
              {initials}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
            Powered by TripKit
          </p>
        </div>
      </div>
    </header>
  )
}
