"use client"

import { useMemo, useState } from "react"
import {
  TextCursor, AlignLeft, CircleDot, CheckSquare, Hash, Calendar, Mail, Phone, Search,
} from "lucide-react"
import { useDraggable } from "@dnd-kit/core"
import { cn } from "@/lib/utils"
import type { FormFieldType } from "@/domains/trips"

const CATEGORIES: { label: string; items: { type: FormFieldType; label: string; Icon: typeof TextCursor }[] }[] = [
  { label: "Texto", items: [
    { type: "short_text", label: "Resposta curta", Icon: TextCursor },
    { type: "long_text", label: "Parágrafo", Icon: AlignLeft },
  ]},
  { label: "Escolha", items: [
    { type: "single_choice", label: "Escolha única", Icon: CircleDot },
    { type: "multi_choice", label: "Múltipla escolha", Icon: CheckSquare },
  ]},
  { label: "Dados", items: [
    { type: "number", label: "Número", Icon: Hash },
    { type: "date", label: "Data", Icon: Calendar },
  ]},
  { label: "Contato", items: [
    { type: "email", label: "Email", Icon: Mail },
    { type: "phone", label: "Telefone", Icon: Phone },
  ]},
]

function SidebarButton({
  type,
  label,
  Icon,
  onAdd,
}: {
  type: FormFieldType
  label: string
  Icon: typeof TextCursor
  onAdd: (type: FormFieldType) => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `sidebar:${type}` })

  return (
    <button
      ref={setNodeRef}
      type="button"
      data-testid="field-type-button"
      data-dragging={isDragging || undefined}
      data-draggable-id={`sidebar:${type}`}
      aria-label={`Adicionar campo ${label}`}
      {...attributes}
      {...listeners}
      onClick={() => onAdd(type)}
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 py-4 text-xs font-medium transition-colors",
        "hover:border-primary/40 hover:bg-primary/5",
        isDragging && "opacity-50 cursor-grabbing"
      )}
    >
      <Icon className="size-5 text-muted-foreground" />
      <span className="text-center leading-tight">{label}</span>
    </button>
  )
}

export function FormBuilderSidebar({ onAdd }: { onAdd: (type: FormFieldType) => void }) {
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return CATEGORIES
    return CATEGORIES
      .map((c) => ({ ...c, items: c.items.filter((i) => i.label.toLowerCase().includes(q) || i.type.includes(q)) }))
      .filter((c) => c.items.length > 0)
  }, [query])

  return (
    <aside className="w-full md:w-[320px] md:shrink-0 md:border-l md:border-border md:bg-card" data-testid="form-builder-sidebar">
      <div className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tipo de campo"
            aria-label="Buscar tipo de campo"
            className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>
      <div className="space-y-5 px-4 pb-6">
        {filtered.map((cat) => (
          <div key={cat.label}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{cat.label}</p>
            <div className="grid grid-cols-2 gap-2">
              {cat.items.map(({ type, label, Icon }) => (
                <SidebarButton key={type} type={type} label={label} Icon={Icon} onAdd={onAdd} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
