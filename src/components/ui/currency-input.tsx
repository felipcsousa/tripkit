"use client"

import { useId, useState } from "react"
import { fmtBRL } from "@/lib/brl"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface Props {
  id?: string
  name: string
  value: number
  onChange: (cents: number) => void
  prefix?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  inputClassName?: string
  wrapperClassName?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  variant?: "default" | "editorial"
}

export function CurrencyInput({
  id,
  name,
  value,
  onChange,
  prefix = "R$",
  placeholder = "0,00",
  required,
  disabled,
  inputClassName,
  wrapperClassName,
  "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid,
  variant = "default",
}: Props) {
  const autoId = useId()
  const inputId = id ?? autoId
  const isEditorial = variant === "editorial"

  // rawText is the literal text the user is editing. null means "no
  // in-flight edit; use the formatted value derived from `value`".
  //
  // Why a local mirror of the input text instead of `value={fmtBRL(...)}`:
  // re-rendering from a re-formatted cents value on every keystroke is
  // what causes the "cursor jumps to the end" and "backspace does not
  // delete" UX bugs — the formatter undoes the user's edit. Letting the
  // input own its text during focus and only syncing cents on blur keeps
  // the caret position natural, lets the user type commas/dots freely,
  // and makes backspace and mid-string edits behave the way the browser
  // intends.
  const [rawText, setRawText] = useState<string | null>(null)

  const display = rawText !== null
    ? rawText
    : value > 0
      ? fmtBRL(value)
      : ""

  return (
    <div className={cn("relative", wrapperClassName)}>
      {prefix ? (
        <span
          className={cn(
            "pointer-events-none absolute top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-mono",
            isEditorial ? "left-0" : "left-3"
          )}
        >
          {prefix}
        </span>
      ) : null}
      <Input
        id={inputId}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        value={display}
        variant={variant}
        aria-describedby={ariaDescribedby}
        aria-invalid={ariaInvalid}
        onChange={(e) => {
          const next = e.target.value
          setRawText(next)
          // Propagate cents in real time so the parent can validate,
          // disable submit, etc. The final canonical cents are set
          // again on blur.
          onChange(parseRawToCents(next))
        }}
        onBlur={() => {
          // Normalize: re-parse, propagate, and drop rawText so the
          // next focus re-initializes from the canonical cents value.
          const cents = parseRawToCents(rawText ?? "")
          onChange(cents)
          setRawText(null)
        }}
        // Currency fields need left padding for the "R$" prefix overlay.
        // Editorial: prefix sits at left-0 (borderless input), default: left-3 (boxed).
        className={cn(isEditorial ? "pl-8" : "pl-10", inputClassName)}
      />
    </div>
  )
}

/**
 * Parse whatever the user typed or pasted into cents.
 *
 * Three interpretations are supported so the same field accepts both
 * keystroke-by-keystroke entry and pt-BR / US-style formatted pastes:
 *  - Contains "," → pt-BR (dots are thousands separators, comma is decimal)
 *  - Contains "." only → US-style (single dot is decimal)
 *  - Digits only (or "R$ 2300" with no decimal) → raw digits are REAIS,
 *    matching the contract of brlToCents() and the original dogfood fix
 *    for bug #8 ("2300" must become R$ 2.300,00, not R$ 23,00)
 */
export function parseRawToCents(raw: string): number {
  if (raw.includes(",")) {
    const stripped = raw.replace(/[^\d.,]/g, "")
    const normalized = stripped.replace(/\./g, "").replace(",", ".")
    const n = Number(normalized)
    return Number.isFinite(n) ? Math.round(n * 100) : 0
  }
  if (raw.includes(".") && /^[\d.]+$/.test(raw)) {
    const n = Number(raw)
    return Number.isFinite(n) ? Math.round(n * 100) : 0
  }
  const digits = raw.replace(/\D/g, "")
  const reais = digits ? parseInt(digits, 10) : 0
  return Number.isFinite(reais) ? Math.round(reais * 100) : 0
}