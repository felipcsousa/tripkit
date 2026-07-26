"use client"

import { Copy } from "lucide-react"
import { showQuickSuccess } from "@/lib/feedback"

import { Button } from "./button"

interface CopyButtonProps {
  value: string
  label: string
}

export function CopyButton({ value, label }: CopyButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          showQuickSuccess("Copiado")
        } catch {
          // clipboard API unavailable — silent fallback
        }
      }}
    >
      <Copy className="size-3.5" aria-hidden="true" />
    </Button>
  )
}
