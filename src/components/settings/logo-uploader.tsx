"use client"

import { useState, useRef } from "react"
import { ImagePlus, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

const MAX_FILE_SIZE = 524288 // 500 KB
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"])

type LogoUploaderProps = {
  /** Currently displayed logo URL (published or blob preview). */
  displayUrl: string | null
  onFileSelected: (file: File) => void
  onRemove: () => void
  disabled?: boolean
  pending?: boolean
}

function validateClientFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return "Tipo de arquivo não permitido."
  }
  if (file.size > MAX_FILE_SIZE) {
    return "Arquivo excede 500 KB."
  }
  return null
}

export function LogoUploader({
  displayUrl,
  onFileSelected,
  onRemove,
  disabled,
  pending,
}: LogoUploaderProps) {
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Allow re-selecting the same file later
    e.target.value = ""
    if (!file) return
    handleFile(file)
  }

  const handleFile = (file: File) => {
    const validationError = validateClientFile(file)
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    onFileSelected(file)
  }

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault()
    if (disabled || pending) return
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const handleRemove = () => {
    setError(null)
    onRemove()
  }

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp"
      className="sr-only"
      onChange={handleFileChange}
      disabled={disabled || pending}
      aria-label="Selecionar arquivo de logo"
      tabIndex={-1}
    />
  )

  if (displayUrl) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displayUrl}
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
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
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
        disabled={disabled || pending}
        className="flex w-full sm:w-40 aspect-square sm:aspect-auto sm:h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-secondary p-5 text-center transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60 disabled:cursor-not-allowed"
        data-testid="logo-drop-zone"
      >
        {pending ? (
          <Loader2
            className="size-9 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ) : (
          <ImagePlus className="size-9 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="text-sm font-medium">Enviar logo</span>
        <span className="text-xs text-muted-foreground">
          Arraste ou clique para selecionar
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
