"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import { DeviceFrameMock } from "@/components/settings/device-frame-mock"
import { ColorPicker } from "@/components/settings/color-picker"
import { LogoUploader } from "@/components/settings/logo-uploader"
import { MessagesEditor } from "@/components/settings/messages-editor"
import { updateAgencyBrandingAction } from "@/domains/agencies/actions"
import {
  accentStyle,
  computeAccentForeground,
  type Logo,
  type Messages,
  type PublicBranding,
} from "@/domains/agencies"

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

const EMPTY_COPY: Messages = { success: null, closed: null, deadline_passed: null }

function isEqual(a: PublicBranding, b: PublicBranding): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function AgencyBrandingForm({
  agencyId,
  agencyName,
  initialBranding,
  canEdit,
  mockTrip = DEFAULT_MOCK_TRIP,
}: AgencyBrandingFormProps) {
  const [baseline, setBaseline] = useState<PublicBranding>(initialBranding)
  const [branding, setBranding] = useState<PublicBranding>(initialBranding)
  const [pending, startTransition] = useTransition()
  const [savedFlash, setSavedFlash] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [detectedColor, setDetectedColor] = useState<string | null>(null)
  const wasDirty = useRef(false)

  const pristine = isEqual(branding, baseline)

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (wasDirty.current) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [])

  const setLogo = (logo: Logo | null) => {
    wasDirty.current = true
    setBranding((b) => ({ ...b, logo }))
  }

  const setAccent = (bg: string | null) => {
    wasDirty.current = true
    setBranding((b) => ({
      ...b,
      accent: bg
        ? { bg, fg: computeAccentForeground(bg as `#${string}`) }
        : null,
    }))
  }

  const handleAccentChange = (bg: string | null) => {
    setDetectedColor(null)
    setAccent(bg)
  }

  const setCopy = (copy: Messages) => {
    wasDirty.current = true
    setBranding((b) => ({ ...b, copy }))
  }

  const onSave = () => {
    if (pristine || pending) return
    setErrorMsg(null)
    startTransition(async () => {
      const result = await updateAgencyBrandingAction(branding)
      if (!result.ok) {
        setErrorMsg(result.error)
        return
      }
      setBaseline(branding)
      wasDirty.current = false
      setSavedFlash(true)
      setTimeout(() => setSavedFlash(false), 2000)
    })
  }

  return (
    <div className="grid gap-6 md:grid-cols-3" data-agency-id={agencyId}>
      <div className="md:col-span-2 space-y-6">
        {!canEdit && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-lg border border-border bg-surface-secondary p-4"
          >
            <Lock className="mt-0.5 size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Você pode visualizar a identidade visual da agência. Apenas owners e admins podem editar.
            </p>
          </div>
        )}

        <Panel title="Identidade visual">
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Logo</p>
                <p className="text-xs text-muted-foreground">
                  Use uma imagem quadrada (PNG, JPG ou WEBP até 500 KB).
                </p>
              </div>
              <LogoUploader
                value={branding.logo ?? null}
                onChange={setLogo}
                onDetectedColor={setDetectedColor}
                disabled={!canEdit}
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
                onChange={handleAccentChange}
                disabled={!canEdit}
              />
              {detectedColor && detectedColor !== branding.accent?.bg && canEdit && (
                <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-secondary px-3 py-2">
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
                    onClick={() => handleAccentChange(detectedColor)}
                    className="ml-auto"
                  >
                    Usar esta cor
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Mensagens da página pública">
          <MessagesEditor
            value={branding.copy ?? EMPTY_COPY}
            onChange={setCopy}
            disabled={!canEdit}
          />
        </Panel>

        {canEdit && (
          <div className="flex flex-col-reverse md:flex-row md:items-center md:justify-end gap-3 pt-2">
            {errorMsg && (
              <p role="alert" className="text-sm text-destructive md:mr-auto">
                {errorMsg}
              </p>
            )}
            {savedFlash && !errorMsg && (
              <p role="status" className="text-sm text-success md:mr-auto">
                Salvo
              </p>
            )}
            <Button
              type="button"
              onClick={onSave}
              disabled={pristine || pending}
              aria-busy={pending}
              className="md:min-h-10 min-h-11 w-full md:w-auto"
            >
              {pending ? "Salvando…" : savedFlash ? "Salvo ✓" : "Salvar alterações"}
            </Button>
          </div>
        )}
      </div>

      <aside className="md:sticky md:top-6 md:self-start space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="text-xs text-muted-foreground">Prévia ao vivo</p>
          <p className="text-[10px] text-muted-foreground/70">dados de exemplo</p>
        </div>
        <div style={accentStyle(branding)}>
          <DeviceFrameMock
            agencyName={agencyName}
            branding={branding}
            tripName={mockTrip.name}
            tripDestination={mockTrip.destination}
            tripDate={mockTrip.date}
            coverImageUrl={mockTrip.coverImageUrl ?? null}
          />
        </div>
      </aside>

    </div>
  )
}
