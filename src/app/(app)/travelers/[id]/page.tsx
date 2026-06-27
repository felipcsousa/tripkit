import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { loadCustomerFullDetail } from "@/domains/travelers/server"
import { CustomerDetailView } from "@/components/customers/customer-detail-view"
import { toCustomerDetailViewModel } from "@/components/customers/customer-detail-adapters"

interface PageProps {
  params: Promise<{ id: string }>
}

export const metadata: Metadata = {
  title: "Cliente · TripKit",
}

export default async function TravelerDetailPage({ params }: PageProps) {
  const { id } = await params
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) notFound()

  const detail = await loadCustomerFullDetail(agencyId, id)
  if (!detail) notFound()

  const viewModel = toCustomerDetailViewModel({ detail })

  return <CustomerDetailView model={viewModel} />
}
