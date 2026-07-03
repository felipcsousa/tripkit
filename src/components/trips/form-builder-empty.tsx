import { Plus } from "lucide-react"

export function FormBuilderEmpty() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-surface-secondary px-5 py-6">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-dashed border-border bg-background text-muted-foreground">
        <Plus className="size-4" />
      </span>
      <div>
        <p className="text-sm font-medium">Sem campos personalizados</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Os campos fixos (nome, email, telefone) já cobrem o básico. Use a barra lateral à direita para adicionar perguntas específicas desta viagem.
        </p>
      </div>
    </div>
  )
}
