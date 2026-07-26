import Link from "next/link"
import { Compass, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"

export function DashboardEmptyState() {
  return (
    <EmptyState
      icon={<Compass className="size-4" />}
      title="Sua operação começa com uma viagem"
      description="Crie sua primeira viagem para captar interessados, organizar pagamentos e acompanhar o pipeline em um só lugar."
      action={
        <Button render={<Link href="/trips/new" />}>
          <Plus aria-hidden="true" />
          Criar viagem
        </Button>
      }
    />
  )
}