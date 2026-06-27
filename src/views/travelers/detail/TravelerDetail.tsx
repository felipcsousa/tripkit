import { PageHeader } from "@/components/layouts/page-header"
import { CustomerIdentity } from "@/components/customers/customer-identity"
import type { CustomerDetailView } from "@/domains/travelers"

interface TravelerDetailProps {
  detail: CustomerDetailView
}

export function TravelerDetail({ detail }: TravelerDetailProps) {
  const { customer } = detail
  return (
    <div className="space-y-6">
      <PageHeader
        title={customer.fullName}
        description={`${customer.email}${customer.phone ? ` · ${customer.phone}` : ""}`}
      />
      <CustomerIdentity customer={customer} />
    </div>
  )
}
