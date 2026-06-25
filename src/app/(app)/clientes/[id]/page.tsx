import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { loadCustomerDetail } from "@/domains/travelers/server"
import { ClienteDetail } from "@/views/clientes/detail/ClienteDetail"

interface PageProps {
  params: Promise<{ id: string }>
}

export const metadata: Metadata = {
  title: "Cliente · TripKit",
}

export default async function ClienteDetailPage({ params }: PageProps) {
  const { id } = await params
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) notFound()

  const detail = await loadCustomerDetail(id, agencyId)
  if (!detail) notFound()

  return <ClienteDetail detail={detail} />
}
