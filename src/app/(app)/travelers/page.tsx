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
        title="Clientes"
        description={
          initialPage.totalCount > 0 ? (
            <>
              <span className="font-mono tabular-nums">
                {initialPage.totalCount} cliente
                {initialPage.totalCount === 1 ? "" : "s"} registrado
                {initialPage.totalCount === 1 ? "" : "s"}
              </span>
              .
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
