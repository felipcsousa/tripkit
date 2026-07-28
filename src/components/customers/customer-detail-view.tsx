import { PageHeader } from "@/components/layouts/page-header"
import { CustomerIdentity } from "@/components/customers/customer-identity"
import { CustomerStatusBadge } from "@/components/customers/customer-status-badge"
import { CustomerNextActionBlock } from "@/components/customers/customer-next-action-block"
import { CustomerTripsPanel } from "@/components/customers/customer-trips-panel"
import { CustomerPaymentsPanel } from "@/components/customers/customer-payments-panel"
import { WhatsAppButton } from "@/components/customers/whatsapp-button"
import { buildWhatsAppHref } from "./customer-contact-links"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

export function CustomerDetailView({ model }: { model: CustomerDetail360ViewModel }) {
  const { customer } = model
  const waHref = buildWhatsAppHref(customer)
  // Spec: WhatsApp is secondary when the next action is collect. Drop
  // the desktop PageHeader primary so the overdue terracota block is the
  // single canonical CTA on the fiche. The sticky mobile WhatsApp stays
  // — operators still need a phone utility in the field.
  const demoteWhatsAppHeader = model.nextAction?.kind === "collect"
  // Spec: when the next action demands a callout (collect), the block
  // owns the page section directly below the header. Nesting it inside
  // PageHeader `description` would put the terracota aside inside the
  // muted `text-sm text-muted-foreground max-w-2xl` wrapper and dim
  // the warning. Soft / null actions stay inline in the header.
  const calloutAction = model.nextAction?.callout === true
  const nextActionBlock = <CustomerNextActionBlock model={model} />

  return (
    <div className="space-y-4 pb-24 md:space-y-6 md:pb-0">
      <PageHeader
        editorial
        title={
          <span className="flex flex-wrap items-baseline gap-2">
            <span>{customer.fullName}</span>
            <CustomerStatusBadge status={customer.status} />
          </span>
        }
        // Pass `undefined` (not `<CustomerNextActionBlock />`) when the
        // callout needs to live in its own full-width section below the
        // header. Forgetting this would render the block twice — once
        // muted in the description and once full-width below.
        description={calloutAction ? undefined : nextActionBlock}
        primaryAction={
          demoteWhatsAppHeader || !waHref ? undefined : (
            <WhatsAppButton customer={customer} className="hidden md:inline-flex" />
          )
        }
      />
      {calloutAction && (
        // Full-width callout below the header (not inside muted description).
        // Div wrapper — InsightCallout already exposes the aside landmark.
        <div
          data-testid="customer-next-action-callout-section"
          className="mt-2"
        >
          {nextActionBlock}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <CustomerIdentity customer={customer} />
        </div>
        <div className="space-y-4 lg:col-span-3">
          <CustomerTripsPanel model={model} />
          <CustomerPaymentsPanel model={model} />
        </div>
      </div>
      {waHref && (
        <div
          data-testid="sticky-mobile-whatsapp"
          className="fixed inset-x-0 bottom-16 z-10 border-t border-border bg-background/95 p-3 backdrop-blur md:hidden"
        >
          <WhatsAppButton customer={customer} variant="sticky-mobile" />
        </div>
      )}
    </div>
  )
}
