"use client"

import { Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"

interface CustomerSearchInputProps {
  value: string
  onChange: (next: string) => void
  placeholder?: string
  className?: string
}

export function CustomerSearchInput({
  value,
  onChange,
  placeholder = "Buscar por nome, e-mail ou telefone",
  className,
}: CustomerSearchInputProps) {
  const hasValue = value.length > 0
  return (
    <div className={className ?? "relative w-full md:max-w-sm"}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        role="searchbox"
        aria-label="Buscar clientes"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        // Mobile right padding (`pr-12` = 48px) reserves space for the
        // 44px clear button's mobile hit area (`min-h-11 min-w-11`)
        // plus its `right-1` (4px) offset, so typed text never slides
        // under the chip. Desktop shrinks to `md:pr-10` (40px) since
        // the clear button there is only 28px wide (`md:size-7`).
        className="min-h-11 pl-9 pr-12 md:min-h-9 md:pr-10"
      />
      {hasValue && (
        <button
          type="button"
          aria-label="Limpar busca"
          data-testid="customer-search-clear"
          onClick={() => onChange("")}
          // AGENTS.md: 44x44 touch target on mobile. `min-h-11
          // min-w-11` raises the rendered hit area to 44px on mobile
          // while the visible icon stays at 16px. Desktop shrinks to
          // `md:min-h-0 md:min-w-0 md:size-7` (28px) so it fits the
          // h-9 search field without dominating the bar.
          className="absolute right-1 top-1/2 inline-flex size-9 min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:right-2 md:min-h-0 md:min-w-0 md:size-7"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
