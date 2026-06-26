import { Mail, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { CustomerView } from "@/domains/travelers"
import {
  buildMailHref,
  buildTelHref,
} from "./customer-contact-links"

interface CustomerActionClusterProps {
  customer: CustomerView
  /** Button primitive size: `sm` for inline identity card, `md` for sticky CTA. */
  size?: "sm" | "md"
}

/**
 * Secondary contact-action cluster: E-mail + Call.
 *
 * Per `docs/design.md` (single primary rule), this cluster MUST NOT render
 * a yellow WhatsApp button. WhatsApp belongs in exactly ONE canonical slot
 * per breakpoint — the PageHeader primary action on desktop, the mobile
 * sticky CTA on phones — never two side-by-side in the same context.
 * The identity card uses this cluster for E-mail + Call only.
 */
export function CustomerActionCluster({ customer, size = "md" }: CustomerActionClusterProps) {
  const mailHref = buildMailHref(customer)
  const telHref = buildTelHref(customer)

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size={size === "sm" ? "sm" : "default"}
        render={<a href={mailHref} aria-label="Enviar e-mail" />}
      >
        <Mail className="size-3.5" /> E-mail
      </Button>
      {telHref && (
        <Button
          variant="outline"
          size={size === "sm" ? "sm" : "default"}
          render={<a href={telHref} aria-label="Ligar" />}
        >
          <Phone className="size-3.5" /> Ligar
        </Button>
      )}
    </div>
  )
}