import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { CreateTripForm } from "@/views/trips/new/CreateTripForm"
import { createTripGroupAction } from "@/domains/trips/actions"
import { PageHeader } from "@/components/layouts/page-header"

export default function NewTripPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/trips"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-9"
      >
        <ChevronLeft className="size-4" />
        Voltar para Viagens
      </Link>
      {/* R3: PageHeader is the canonical surface for an authenticated
          sub-page title + description. The /trips/new flow is a sub-page
          (it lives below the trip list), so we use the default chrome
          (not the editorial Fraunces H1) — the editorial weight belongs
          to the screen that owns the journey, not the form underneath it. */}
      <PageHeader
        title="Criar viagem"
        description="Comece com o essencial. Você poderá refinar tudo na próxima tela."
      />
      <CreateTripForm action={createTripGroupAction} />
    </div>
  )
}
