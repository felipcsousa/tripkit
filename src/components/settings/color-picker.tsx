"use client"

import { useId, useState } from "react"
import { HexColorPicker } from "react-colorful"
import { Popover } from "@base-ui/react/popover"
import { hexColorSchema } from "@/domains/agencies"

type ColorPickerProps = {
  id?: string
  value: string | null
  onChange: (hex: string) => void
  disabled?: boolean
}

/**
 * Curated palette aligned with the TripKit design system. `#16A34A` has
 * WCAG luma 0.27 — the foreground contrast algorithm returns white text
 * (ratio 3.28, fails AA small-text). It stays in the palette for brand
 * recognition but is rendered `aria-disabled` so users get a tooltip
 * warning before clicking. See docs/dogfood/agency-personalization.md.
 */
const CURATED_SWATCHES: ReadonlyArray<{
  hex: `#${string}`
  name: string
  ariaDisabled?: boolean
}> = [
  { hex: "#FFCC24", name: "Amarelo TripKit" },
  { hex: "#F5B800", name: "Amarelo profundo" },
  { hex: "#16A34A", name: "Verde (contraste baixo)", ariaDisabled: true },
  { hex: "#B54708", name: "Rust" },
  { hex: "#D92D20", name: "Vermelho" },
  { hex: "#2563EB", name: "Azul" },
  { hex: "#111111", name: "Preto" },
  { hex: "#FCFAF4", name: "Off-white" },
]

export function ColorPicker({ id, value, onChange, disabled }: ColorPickerProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const helperId = `${inputId}-helper`
  const errorId = `${inputId}-error`

  // Display value is derived from the parent prop. We track a local
  // override only while the user is mid-typing an invalid string.
  const [draft, setDraft] = useState<string | null>(null)
  const isInvalid = draft !== null && !hexColorSchema.safeParse(draft).success
  const inputValue = draft ?? value ?? ""

  const handlePickerChange = (hex: string) => {
    setDraft(null)
    onChange(hex.toUpperCase())
  }

  const handleSwatchClick = (hex: `#${string}`) => {
    handlePickerChange(hex)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setDraft(next)
    const parsed = hexColorSchema.safeParse(next)
    if (parsed.success) {
      onChange(next.toUpperCase())
      setDraft(null)
    }
  }

  const handleBlur = () => {
    // Discard invalid drafts on blur so the input reverts to the parent value.
    setDraft(null)
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-stretch gap-2">
        <Popover.Root>
          <Popover.Trigger
            disabled={disabled}
            aria-label={`Cor atual ${value ?? "não definida"}. Abrir seletor de cor.`}
            className="size-10 rounded-l-lg border border-border"
            style={{ backgroundColor: value ?? "#FFCC24" }}
          />
          <Popover.Portal>
            <Popover.Positioner sideOffset={6} align="start">
              <Popover.Popup className="z-50 rounded-lg bg-popover p-3 shadow-md ring-1 ring-foreground/10 outline-none w-[252px]">
                <div className="mb-3">
                  <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                    Sugestões
                  </p>
                  <div className="grid grid-cols-8 gap-1.5">
                    {CURATED_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        disabled={swatch.ariaDisabled || disabled}
                        aria-disabled={swatch.ariaDisabled || undefined}
                        aria-label={`Cor ${swatch.hex}${swatch.ariaDisabled ? " (contraste baixo, clique no HSL para escolher)" : ""}`}
                        title={
                          swatch.ariaDisabled
                            ? "Contraste baixo (texto branco sobre este verde fica ilegível). Use o HSL abaixo para escolher um verde similar."
                            : swatch.name
                        }
                        data-active={value === swatch.hex || undefined}
                        onClick={() => handleSwatchClick(swatch.hex)}
                        className="grid place-items-center min-h-11 min-w-11 rounded-md transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover disabled:cursor-not-allowed disabled:hover:scale-100 data-[active]:ring-2 data-[active]:ring-ring"
                      >
                        <span
                          aria-hidden="true"
                          className="size-6 rounded-md border border-border block"
                          style={{ backgroundColor: swatch.hex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                    Personalizada
                  </p>
                  <HexColorPicker
                    color={value ?? "#FFCC24"}
                    onChange={handlePickerChange}
                    style={{ width: 220, height: 160 }}
                  />
                </div>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <input
          id={inputId}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onBlur={handleBlur}
          disabled={disabled}
          maxLength={7}
          placeholder="#FFCC24"
          aria-describedby={isInvalid ? errorId : helperId}
          aria-invalid={isInvalid}
          className="w-24 bg-background px-3 font-mono text-sm outline-none rounded-r-lg border border-l-0 border-border min-h-11 md:min-h-10"
        />
      </div>
      {!isInvalid && (
        <p id={helperId} className="text-xs text-muted-foreground">
          Escolha uma cor para destacar a marca no cabeçalho da página.
        </p>
      )}
      {isInvalid && (
        <p id={errorId} className="text-xs text-destructive">
          Formato inválido. Use #RRGGBB (ex: #FFCC24).
        </p>
      )}
    </div>
  )
}
