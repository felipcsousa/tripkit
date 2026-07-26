import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { buildWhatsAppHref } from "@/components/customers/customer-contact-links"
import type { CustomerView } from "@/domains/travelers"

interface WhatsAppButtonProps {
  customer: CustomerView
  variant?: "default" | "sticky-mobile"
  className?: string
}

/**
 * WhatsApp CTA button. Renders nothing if the customer has no usable
 * phone (so callers don't need to guard before mounting). Two variants:
 *
 *   - `default` (page-header primary action): inline button.
 *   - `sticky-mobile` (fixed bottom bar on mobile): full-width.
 *
 * Wraps the existing Button primitive with `<a>` via its `render` prop
 * so the anchor keeps target="_blank" + rel="noopener noreferrer".
 */
export function WhatsAppButton({
  customer,
  variant = "default",
  className,
}: WhatsAppButtonProps) {
  const href = buildWhatsAppHref(customer)
  if (!href) return null

  const resolvedClassName = variant === "sticky-mobile" ? (className ?? "w-full") : className

  return (
    <Button
      variant="dark"
      className={resolvedClassName}
      render={
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Conversar no WhatsApp"
        />
      }
    >
      <MessageCircle className="size-4" aria-hidden="true" />
      WhatsApp
    </Button>
  )
}