"use client"

import { Search } from "lucide-react"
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
        className="min-h-11 pl-9 md:min-h-9"
      />
    </div>
  )
}
