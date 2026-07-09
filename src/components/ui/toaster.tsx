"use client"

import { Toaster as SonnerToaster } from "sonner"

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      expand={false}
      closeButton={false}
      toastOptions={{
        style: {
          fontFamily: "var(--font-manrope), Manrope, sans-serif",
        },
        classNames: {
          success:
            "bg-[var(--success-container)] border-[var(--success)] text-[var(--success)]",
          error: "bg-[var(--destructive)] text-[var(--destructive-foreground)]",
          warning:
            "bg-[var(--warning-container)] border-[var(--warning)] text-[var(--warning)]",
          info: "bg-[var(--info-container)] border-[var(--info)] text-[var(--info)]",
        },
      }}
    />
  )
}
