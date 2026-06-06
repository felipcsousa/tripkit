import Link from "next/link"
import { Plus } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function TripsEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="mb-3 text-4xl">🌎</div>
      <h2 className="text-lg font-semibold">Nenhuma viagem ainda</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Crie sua primeira viagem para começar a captar interessados.
      </p>
      <Link
        href="/trips/new"
        className={cn(buttonVariants({ size: "default" }), "mt-4")}
      >
        <Plus />
        Criar viagem
      </Link>
    </div>
  )
}
