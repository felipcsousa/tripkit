"use client"

import { useEffect, useState, useTransition } from "react"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeviceFrameMock } from "@/components/settings/device-frame-mock"
import { ColorPicker } from "@/components/settings/color-picker"
import { LogoUploader } from "@/components/settings/logo-uploader"
import { MessagesEditor } from "@/components/settings/messages-editor"
import {
  AutoSaveIndicator,
  type AutoSaveStatus,
} from "@/components/trips/auto-save-indicator"
import { publishAgencyBrandingAction } from "@/domains/agencies/actions"
import {
  accentStyle,
  computeAccentForeground,
  isLowContrastPair,
  type Messages,
  type PublicBranding,
} from "@/domains/agencies"
import { cn } from "@/lib/utils"
import type { PreviewMode } from "@/components/settings/preview-mode"
import { extractDominantColor } from "@/components/settings/extract-logo-color"
import {
  brandingPayloadForPublish,
  fileFromLogoDraft,
  isRemoveLogoDraft,
  resolvePreviewLogo,
  revokeFileDraft,
  type LogoDraft,
} from "@/components/settings/logo-draft"
import { useSettingsDirtyState } from "@/components/settings/settings-dirty-provider"

type MockTrip = {
  name: string
  destination: string
  date: string
  coverImageUrl?: string | null
}

type AgencyBrandingFormProps = {
  agencyId: string
  agencyName: string
  initialBranding: PublicBranding
  canEdit: boolean
  mockTrip?: MockTrip
}

const DEFAULT_MOCK_TRIP: MockTrip = {
  name: "Chapada Diamantina — 4 dias",
  destination: "Lençóis, BA",
  date: "15 a 18 de novembro",
}
const PREVIEW_MODES: Array<{ id: PreviewMode; label: string; description: string }> = [
  { id: "form", label: "Formulário", description: "Como o viajante vê o formulário antes de enviar." },
  { id: "success", label: "Envio confirmado", description: "O que o viajante vê depois de enviar o formulário." },
  { id: "closed", label: "Inscrições encerradas", description: "Como o viajante vê o link quando as vagas estão preenchidas." },
  { id: "deadline_passed", label: "Prazo expirado", description: "Como o viajante vê o link depois do prazo de manifestação." },
]

const EMPTY_COPY: Messages = { success: null, closed: null, deadline_passed: null }

// Shared copy for both the field-level rejection (setAccent) and the
// save-time guard (onSave). Hoisted to keep the two paths in lockstep
// so the user sees the same wording whether the pick was refused or
// the published accent was blocked.
const ACCENT_AA_REJECTION_MESSAGE =

  "Escolha uma cor que mantenha contraste AA (4,5:1) para textos normais."

export function AgencyBrandingForm({
  agencyId,
  agencyName,
  initialBranding,
  canEdit,
  mockTrip = DEFAULT_MOCK_TRIP,
}: AgencyBrandingFormProps) {
  const [branding, setBranding] = useState<PublicBranding>(initialBranding)
  const [lastPublished, setLastPublished] = useState(initialBranding)
  const [logoDraft, setLogoDraft] = useState<LogoDraft>({ kind: "unchanged" })
  const [isDirty, setIsDirty] = useState(false)
  const [pending, startTransition] = useTransition()
  const [savedFlash, setSavedFlash] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [contrastError, setContrastError] = useState<string | null>(null)
  const [detectedColor, setDetectedColor] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState<PreviewMode>("form")
  const pristine = !isDirty
  const previewLogo = resolvePreviewLogo(branding, logoDraft)
  const previewBranding: PublicBranding = {
    ...branding,
    logo: previewLogo,
  }

  useSettingsDirtyState("agency-branding", isDirty)

  // Revoke blob URL when the file draft changes or the form unmounts.
  useEffect(() => {
    if (logoDraft.kind !== "file") return
    const url = logoDraft.previewUrl
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [logoDraft])

  const setAccent = (bg: string) => {
    const fg = computeAccentForeground(bg)
    if (isLowContrastPair(fg, bg)) {
      setContrastError(ACCENT_AA_REJECTION_MESSAGE)
      return
    }
    setContrastError(null)
    setIsDirty(true)
    setDetectedColor(null)
    setBranding((b) => ({ ...b, accent: { bg, fg } }))
  }

  const setCopy = (copy: Messages) => {
    setIsDirty(true)
    setBranding((b) => ({ ...b, copy }))
  }

  const handleFileSelected = (file: File) => {
    setIsDirty(true)
    setErrorMsg(null)
    const previewUrl = URL.createObjectURL(file)
    setLogoDraft((prev) => {
      revokeFileDraft(prev)
      return { kind: "file", file, previewUrl }
    })
    void extractDominantColor(previewUrl)
      .then((hex) => setDetectedColor(hex))
      .catch(() => setDetectedColor(null))
  }

  const handleLogoRemove = () => {
    setIsDirty(true)
    setErrorMsg(null)
    setDetectedColor(null)
    setLogoDraft((prev) => {
      revokeFileDraft(prev)
      return { kind: "removed" }
    })
  }

  const handleDiscard = () => {
    setLogoDraft((prev) => {
      revokeFileDraft(prev)
      return { kind: "unchanged" }
    })
    setBranding(lastPublished)
    setIsDirty(false)
    setErrorMsg(null)
    setDetectedColor(null)
    setSavedFlash(false)
  }

  const onSave = () => {
    if (pristine || pending) return
    if (branding.accent && isLowContrastPair(branding.accent.fg, branding.accent.bg)) {
      setContrastError(ACCENT_AA_REJECTION_MESSAGE)
      return
    }
    setErrorMsg(null)
    startTransition(async () => {
      const currentDraft = logoDraft
      const file = fileFromLogoDraft(currentDraft)
      let formData: FormData | undefined
      if (file) {
        formData = new FormData()
        formData.append("file", file)
      }

      const result = await publishAgencyBrandingAction(
        {
          branding: brandingPayloadForPublish(branding, currentDraft),
          removeLogo: isRemoveLogoDraft(currentDraft),
        },
        formData
      )

      if ("error" in result) {
        setErrorMsg(result.error)
        if (result.uploadedLogo) {
          const uploaded = result.uploadedLogo
          setLogoDraft((prev) => {
            revokeFileDraft(prev)
            return { kind: "uploaded-pending-db", logo: uploaded }
          })
          setBranding((b) => ({ ...b, logo: uploaded }))
        }
        return
      }

      setLogoDraft((prev) => {
        revokeFileDraft(prev)
        return { kind: "unchanged" }
      })
      setBranding(result.branding)
      setLastPublished(result.branding)
      setIsDirty(false)
      setSavedFlash(true)
      setTimeout(() => setSavedFlash(false), 2000)
    })
  }

  const autoSaveStatus: AutoSaveStatus = errorMsg
    ? "error"
    : pending
      ? "saving"
      : savedFlash
        ? "saved"
        : "idle"

  return (
    <div className="grid gap-8 md:grid-cols-3 md:gap-10" data-agency-id={agencyId}>
      <div className="md:col-span-2 space-y-0">
        {!canEdit && (
          <div
            role="status"
            className="mb-2 flex items-start gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3"
          >
            <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Você pode visualizar a identidade visual da agência. Apenas o
              responsável e administradores podem editar.
            </p>
          </div>
        )}

        <section className="py-8 md:py-10">
          <h3 className="text-base font-semibold text-foreground mb-5">Identidade visual</h3>
          <div className="space-y-6 max-w-2xl">
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Logo</p>
                <p className="text-xs text-muted-foreground">
                  Use imagem quadrada (recomendado) ou versão centralizada do
                  seu logo. Logos wide aparecem cortados. PNG, JPG ou WEBP,
                  até 500 KB.
                </p>
              </div>
              <LogoUploader
                displayUrl={previewLogo?.value ?? null}
                onFileSelected={handleFileSelected}
                onRemove={handleLogoRemove}
                disabled={!canEdit}
                pending={pending}
              />
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="agency-accent" className="text-sm font-medium">
                  Cor de destaque
                </label>
              </div>
              <ColorPicker
                id="agency-accent"
                value={branding.accent?.bg ?? null}
                onChange={setAccent}
                disabled={!canEdit}
              />
              {(() => {
                const accent = branding.accent ?? null
                // A refused pick (setAccent returned early) must replace
                // the confirmation, not coexist with it.
                if (contrastError) {
                  return (
                    <p
                      role="alert"
                      aria-live="polite"
                      data-testid="agency-accent-verdict"
                      className="text-xs text-destructive"
                    >
                      {contrastError}
                    </p>
                  )
                }
                if (!accent) {
                  return (
                    <p className="text-xs text-muted-foreground">
                      Esta cor tinge o cabeçalho e o botão principal do
                      formulário público. A publicação exige contraste
                      AA (4,5:1) entre a cor e o texto do botão.
                    </p>
                  )
                }
                // Use the stored pair, not a recomputed foreground:
                // recomputing here would let an invalid stored pair pass
                // the verdict (e.g. fg=#FFFFFF on bg=#16A34A is a known
                // AA failure, but computeAccentForeground(#16A34A)
                // returns a darker fg that passes).
                const lowContrast = isLowContrastPair(accent.fg, accent.bg)
                if (lowContrast) {
                  return (
                    <p
                      role="alert"
                      aria-live="polite"
                      data-testid="agency-accent-verdict"
                      className="text-xs text-destructive"
                    >
                      Esta cor não passa contraste AA com o texto do botão
                      público. A publicação será bloqueada.
                    </p>
                  )
                }
                return (
                  <p
                    data-testid="agency-accent-verdict"
                    className="text-xs text-muted-foreground"
                  >
                    Contraste AA confirmado com o texto do botão público.
                  </p>
                )
              })()}
              {detectedColor && detectedColor !== branding.accent?.bg && canEdit && (
                <div className="flex flex-wrap items-center gap-3 border-t border-border-hairline pt-3">
                  <span
                    className="size-6 rounded-md border border-border"
                    style={{ backgroundColor: detectedColor }}
                    aria-hidden="true"
                  />
                  <span className="text-xs text-muted-foreground">
                    Detectamos esta cor no seu logo:{" "}
                    <span className="font-mono text-foreground">{detectedColor}</span>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAccent(detectedColor)}
                    className="ml-auto min-h-11 md:min-h-9"
                  >
                    Usar esta cor
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="border-t border-border-hairline py-8 md:py-10">
          <h3 className="text-base font-semibold text-foreground mb-2">Mensagens ao viajante</h3>
          <p className="text-sm text-muted-foreground mb-5 max-w-2xl">
            Textos de confirmação e bloqueio no link público. Use a prévia à
            direita para ver cada estado.
          </p>
          <div className="max-w-2xl">
            <MessagesEditor
              agencyName={agencyName}
              value={branding.copy ?? EMPTY_COPY}
              onChange={setCopy}
              disabled={!canEdit}
            />
          </div>
        </section>

        {canEdit && (
          <div className="mt-8 flex flex-col gap-3 pb-4 max-w-2xl">
            <p className="text-xs text-muted-foreground">
              Alterações no link público só valem depois de Salvar.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <AutoSaveIndicator status={autoSaveStatus} error={errorMsg} />
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDiscard}
                  disabled={pristine || pending}
                  className="min-h-11 w-full md:min-h-10 sm:w-auto"
                >
                  Descartar
                </Button>
                <Button
                  type="button"
                  variant="dark"
                  onClick={onSave}
                  disabled={pristine || pending}
                  aria-busy={pending}
                  className="min-h-11 w-full md:min-h-10 sm:w-auto"
                >
                  {pending ? "Salvando…" : "Salvar alterações"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <aside className="md:sticky md:top-6 md:self-start space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">Prévia</p>
          <p className="text-xs text-muted-foreground">Exemplo ilustrativo</p>
        </div>
        <p id="agency-preview-description" className="sr-only">
          Cada aba mostra o estado que o viajante vê no link público.
          Use a aba para conferir o texto de cada cenário.
        </p>

        <div
          role="tablist"
          aria-label="Estado da prévia"
          aria-describedby="agency-preview-description"
          className="flex flex-wrap gap-1"
        >
          {PREVIEW_MODES.map((mode) => {
            const selected = previewMode === mode.id
            const panelId = `agency-preview-panel-${mode.id}`
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                id={`agency-preview-tab-${mode.id}`}
                aria-selected={selected}
                aria-controls={panelId}
                title={mode.description}
                onClick={() => setPreviewMode(mode.id)}
                className={cn(
                  "min-h-11 md:min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors",
                  selected
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {mode.label}
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id={`agency-preview-panel-${previewMode}`}
          aria-labelledby={`agency-preview-tab-${previewMode}`}
          style={accentStyle(previewBranding)}
        >
          <DeviceFrameMock
            agencyName={agencyName}
            branding={previewBranding}
            tripName={mockTrip.name}
            tripDestination={mockTrip.destination}
            tripDate={mockTrip.date}
            coverImageUrl={mockTrip.coverImageUrl ?? null}
            previewMode={previewMode}
          />
        </div>
      </aside>
    </div>
  )
}
