import type { Metadata } from "next"
import { PageHeader } from "@/components/layouts/page-header"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { loadCustomersDirectory } from "@/domains/travelers/server"
import { TravelersList } from "@/views/travelers/list/TravelersList"

export const metadata: Metadata = {
  title: "Clientes · TripKit",
}

export default async function ClientesPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return (
      <div className="space-y-6">
        <PageHeader
          editorial
          title="Clientes"
          description="Nenhuma agência ativa para esta conta."
        />
      </div>
    )
  }

  const initialPage = await loadCustomersDirectory({ agencyId })

  return (
    <div className="space-y-6 md:space-y-7">
      <PageHeader
        editorial
        title="Clientes"
        description={
          initialPage.totalCount > 0 ? (
            <>
              <span className="font-mono tabular-nums">
                {initialPage.totalCount}{" "}
                {initialPage.totalCount === 1 ? "pessoa" : "pessoas"}
              </span>{" "}
              · Histórico e pendências por pessoa. Cobrança do dia em Recebíveis. Vendas em andamento ficam em Interessados, na viagem.
            </>
          ) : (
            "Seus clientes e leads aparecem aqui."
          )
        }
        hidePrimaryAction
      />
      <TravelersList initialPage={initialPage} />
    </div>
  )
}
