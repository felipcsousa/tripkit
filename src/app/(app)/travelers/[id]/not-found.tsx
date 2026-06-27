import { UserX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import Link from "next/link"

export default function ClientesDetailNotFound() {
  return (
    <>
      <h1 className="sr-only">Cliente não encontrado</h1>
      <EmptyState
        icon={<UserX className="size-4" aria-hidden="true" />}
        title="Cliente não encontrado."
        description="Esse cliente pode ter sido removido ou nunca existiu."
        action={
          <Button variant="outline" render={<Link href="/travelers" />}>
            Voltar para clientes
          </Button>
        }
      />
    </>
  )
}
