"use client"

import { useState, useRef, useTransition } from "react"
import { ImagePlus, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  uploadAgencyLogoAction,
  removeAgencyLogoAction,
} from "@/domains/agencies/actions"
import type { Logo } from "@/domains/agencies"
import { extractDominantColor } from "./extract-logo-color"

type LogoUploaderProps = {
  value: Logo | null
  onChange: (logo: Logo | null) => void
  onDetectedColor?: (hex: string | null) => void
  disabled?: boolean
}

export function LogoUploader({
  value,
  onChange,
  onDetectedColor,
  disabled,
}: LogoUploaderProps) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    void handleFile(file)
  }

  const handleFile = (file: File) => {
    setError(null)
    const formData = new FormData()
    formData.append("file", file)

    startTransition(async () => {
      const result = await uploadAgencyLogoAction(formData)
      if ("error" in result) {
        setError(result.error)
        return
      }
      onChange({ value: result.url, storagePath: result.storagePath })
      if (onDetectedColor) {
        try {
          const hex = await extractDominantColor(result.url)
          onDetectedColor(hex)
        } catch {
          onDetectedColor(null)
        }
      }
    })
  }

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault()
    if (disabled) return
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const handleRemove = () => {
    if (!value?.storagePath) {
      onChange(null)
      onDetectedColor?.(null)
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await removeAgencyLogoAction({
        storagePath: value.storagePath!,
      })
      if ("error" in result) {
        setError(result.error)
        return
      }
      onChange(null)
      onDetectedColor?.(null)
    })
  }

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp"
      className="sr-only"
      onChange={handleFileChange}
      disabled={disabled}
      aria-label="Selecionar arquivo de logo"
      tabIndex={-1}
    />
  )

  if (value) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value.value}
            alt="Logo de agência"
            className="size-20 rounded-md object-cover border border-border"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={disabled || pending}
            onClick={() => fileInputRef.current?.click()}
            data-testid="logo-replace"
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Trocar
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={disabled || pending}
            onClick={handleRemove}
            data-testid="logo-remove"
          >
            Remover
          </Button>
        </div>
        {fileInput}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        disabled={disabled}
        className="flex w-full sm:w-40 aspect-square sm:aspect-auto sm:h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-secondary p-5 text-center transition-colors hover:bg-muted disabled:opacity-60 disabled:cursor-not-allowed"
        data-testid="logo-drop-zone"
      >
        {pending ? (
          <Loader2 className="size-9 animate-spin text-muted-foreground" aria-hidden="true" />
        ) : (
          <ImagePlus className="size-9 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="text-sm font-medium">Enviar logo</span>
        <span className="text-xs text-muted-foreground">
          Arraste um arquivo ou clique para selecionar
        </span>
        <span className="text-xs text-muted-foreground">
          PNG, JPG ou WEBP até 500 KB
        </span>
      </button>
      {fileInput}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
