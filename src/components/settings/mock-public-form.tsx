import { PublicFormHeader } from "@/components/trips/public-form-header"
import { resolveMessage, type PublicBranding } from "@/domains/agencies"
import type { PreviewMode } from "@/components/settings/preview-mode"

type MockPublicFormProps = {
  agencyName: string
  branding: PublicBranding | null
  tripName: string
  tripDestination: string
  tripDate: string
  coverImageUrl?: string | null
  previewMode?: PreviewMode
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
 * Read-only mock of the public form for the agency settings preview.
 * Reuses `PublicFormHeader` for the branded header. Supports preview modes
 * so operators can verify success / closed / deadline copy without leaving
 * the settings page.
 */
export function MockPublicForm({
  agencyName,
  branding,
  tripName,
  tripDestination,
  tripDate,
  coverImageUrl,
  previewMode = "form",
}: MockPublicFormProps) {
  const hasAccent = Boolean(branding?.accent)
  const copy = branding?.copy

  const buttonClass = hasAccent
    ? "inline-flex h-9 w-full items-center justify-center rounded-md px-3 text-[13px] font-medium transition-colors bg-[var(--agency-accent)] text-[var(--agency-accent-fg)]"
    : "inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground"

  if (previewMode !== "form") {
    const message = resolveMessage(copy, previewMode, agencyName)
    const title =
      previewMode === "success"
        ? "Interesse enviado"
        : previewMode === "closed"
          ? "Inscrições encerradas"
          : "Prazo expirado"

    return (
      <div className="flex h-full flex-col bg-background">
        <PublicFormHeader agency={{ name: agencyName, branding }} />
        <div className="flex flex-1 flex-col items-start justify-center gap-3 px-5 py-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {title}
          </p>
          <p className="text-sm leading-relaxed text-foreground text-pretty">{message}</p>
        </div>
      </div>
    )
  }

  // Decorative preview only — not interactive (no real inputs; whole surface inert).
  return (
    <div className="flex h-full flex-col bg-background" inert aria-hidden="true">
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
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">
                Nome completo
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] flex items-center text-foreground">
                Maria Silva
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-muted-foreground">
                Email
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] flex items-center text-foreground">
                maria@exemplo.com
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-muted-foreground">
                Telefone
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] flex items-center text-foreground">
                (11) 99999-9999
              </div>
            </div>

            <button type="button" tabIndex={-1} className={buttonClass} aria-hidden="true">
              Enviar interesse
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
