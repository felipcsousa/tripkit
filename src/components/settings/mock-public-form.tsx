import { PublicFormHeader } from "@/components/trips/public-form-header"
import type { PublicBranding } from "@/domains/agencies"

type MockPublicFormProps = {
  agencyName: string
  branding: PublicBranding | null
  tripName: string
  tripDestination: string
  tripDate: string
  coverImageUrl?: string | null
}

/**
 * Allowlist for URLs that may be used as CSS background-image. Rejects
 * `javascript:`, `data:`, and other unsafe protocols even if the schema
 * upstream already filters them — defense-in-depth for the render layer.
 */
function isSafeImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

/**
 * Read-only mock of the public form, designed to live inside the device frame
 * preview in the agency settings page. It reuses `PublicFormHeader` for the
 * branded header and renders the form fields in a visually consistent way,
 * but is a server component (no state, no submit) so it can be embedded
 * directly inside the settings form without coupling to `PublicInterestForm`.
 */
export function MockPublicForm({
  agencyName,
  branding,
  tripName,
  tripDestination,
  tripDate,
  coverImageUrl,
}: MockPublicFormProps) {
  const hasAccent = Boolean(branding?.accent)

  const buttonClass = hasAccent
    ? "inline-flex h-9 w-full items-center justify-center rounded-md px-3 text-[13px] font-medium transition-colors bg-[var(--agency-accent)] text-[var(--agency-accent-fg)]"
    : "inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground"

  const inputFocusClass = hasAccent
    ? "focus-within:ring-[var(--agency-accent)]"
    : "focus-within:ring-ring"

  return (
    <div className="flex h-full flex-col bg-background">
      <PublicFormHeader agency={{ name: agencyName, branding }} />

      <div className="flex-1 overflow-y-auto">
        {coverImageUrl && isSafeImageUrl(coverImageUrl) ? (
          <div
            className="aspect-[2/1] w-full bg-muted bg-cover bg-center border-b border-border"
            style={{ backgroundImage: `url(${coverImageUrl})` }}
            aria-hidden="true"
          />
        ) : null}

        <div className="space-y-3 px-4 py-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground leading-tight">
              {tripName}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tripDestination} · {tripDate}
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-card p-4">
            <div className={inputFocusClass}>
              <label className="text-[11px] font-medium text-muted-foreground">
                Nome completo
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] flex items-center text-foreground">
                Maria Silva
              </div>
            </div>

            <div className={inputFocusClass}>
              <label className="text-[11px] font-medium text-muted-foreground">
                Email
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] flex items-center text-foreground">
                maria@exemplo.com
              </div>
            </div>

            <div className={`${inputFocusClass} ring-2 ring-offset-2 ring-offset-card rounded-md`}>
              <label className="text-[11px] font-medium text-muted-foreground">
                Telefone
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] flex items-center text-foreground">
                (11) 99999-9999
              </div>
            </div>

            <button type="button" className={buttonClass}>
              Enviar interesse
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
