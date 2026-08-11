import { PublicFormHeader } from "@/components/trips/public-form-header"
import { resolveMessage, type PublicBranding } from "@/domains/agencies"
import type { PreviewMode } from "@/components/settings/preview-mode"
import { isSafeImageUrl } from "@/lib/safe-image-url"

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
    ? "inline-flex h-9 w-full items-center justify-center rounded-md px-3 text-sm font-medium transition-colors bg-[var(--agency-accent)] text-[var(--agency-accent-fg)]"
    : "inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"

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
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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

          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Exemplo ilustrativo
          </p>
          <div className="space-y-2 rounded-lg border border-border bg-card p-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Nome completo
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm flex items-center text-muted-foreground">
                Maria da Silva
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Email
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm flex items-center text-muted-foreground">
                maria.silva@exemplo.com
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Telefone
              </label>
              <div className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm flex items-center text-muted-foreground">
                (11) 90000-0000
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
