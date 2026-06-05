import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { CreateTripForm } from "@/views/trips/new/CreateTripForm"
import { createTripGroupAction } from "@/domains/trips/actions"

export default function NewTripPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/trips" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        Voltar para Viagens
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Criar viagem</h1>
        <p className="text-sm text-muted-foreground">Comece com o essencial. Você poderá refinar tudo na próxima tela.</p>
      </div>
      <CreateTripForm action={createTripGroupAction} />
    </div>
  )
}
