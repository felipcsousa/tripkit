import { Sparkles } from "lucide-react"

export function FormBuilderEmpty() {
  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
      <Sparkles className="mx-auto size-5 text-muted-foreground" />
      <p className="mt-3 text-sm font-medium">Nenhum campo personalizado ainda</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Adicione um campo na barra lateral à direita para coletar mais informações dos viajantes.
      </p>
    </div>
  )
}
