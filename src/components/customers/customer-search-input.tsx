"use client"

import { Search } from "lucide-react"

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
  return (
    <div className={className ?? "relative w-full md:max-w-sm"}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        role="searchbox"
        aria-label="Buscar clientes"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-11 md:min-h-9 w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  )
}
