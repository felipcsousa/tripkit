"use client"

import { useMemo, useState } from "react"
import {
  TextCursor, AlignLeft, CircleDot, CheckSquare, Hash, Calendar, Mail, Phone, Search, Plus,
} from "lucide-react"
import { useDraggable } from "@dnd-kit/core"
import { Button } from "@/components/ui/button"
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
    <Button
      ref={setNodeRef}
      variant="ghost"
      data-testid="field-type-button"
      data-dragging={isDragging || undefined}
      data-draggable-id={`sidebar:${type}`}
      aria-label={`Adicionar campo ${label}`}
      {...attributes}
      {...listeners}
      onClick={() => onAdd(type)}
      className={cn(
        "group w-full min-h-11 justify-start gap-2.5 rounded-md px-2 py-1.5 text-foreground focus-visible:bg-muted md:min-h-0",
        isDragging && "opacity-50 cursor-grabbing"
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      <span className="truncate">{label}</span>
      <Plus className="ml-auto size-3.5 shrink-0 text-transparent transition-colors group-hover:text-muted-foreground" strokeWidth={1.75} />
    </Button>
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
    <aside className="hidden w-full md:sticky md:top-16 md:z-20 md:max-h-[100dvh] md:self-start md:block md:w-[300px] md:shrink-0 md:overflow-y-auto md:border-l md:border-border-hairline md:bg-background" data-testid="form-builder-sidebar">
      <div className="hidden md:block space-y-1.5 border-b border-border p-4 pb-4">
        <p className="text-sm font-semibold">Adicionar campo</p>
        <p className="text-xs text-muted-foreground">Toque ou arraste para o canvas.</p>
      </div>
      <div className="space-y-1 px-2 py-3">
        <div className="hidden md:block relative px-2 pb-2 md:px-0 md:pb-0 md:pt-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar"
            aria-label="Buscar tipo de campo"
            className="h-10 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-8 md:text-xs"
          />
        </div>
        {filtered.map((cat, i) => (
          <div key={cat.label} className={cn(i > 0 && "pt-3 mt-3 border-t border-border")}>
            <p className="px-2 pb-1.5 text-xs font-medium text-muted-foreground">{cat.label}</p>
            <div className="grid grid-cols-1 gap-0.5">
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
