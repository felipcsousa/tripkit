import Link from "next/link"
import { Mail, MessageCircle, Phone } from "lucide-react"
import type { CustomerView } from "@/domains/travelers"

interface CustomerIdentityProps {
  customer: CustomerView
}

export function CustomerIdentity({ customer }: CustomerIdentityProps) {
  const firstName = customer.fullName.split(" ")[0] ?? customer.fullName
  const avatarInitial = firstName.charAt(0).toUpperCase()
  const waText = encodeURIComponent(
    `Olá ${firstName}, aqui é da agência.`,
  )

  return (
    <section
      aria-labelledby="customer-identity-title"
      className="rounded-2xl bg-card p-5"
    >
      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground"
        >
          {avatarInitial}
        </div>
        <div className="min-w-0">
          <h2
            id="customer-identity-title"
            className="text-base font-semibold text-foreground"
          >
            {customer.fullName}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{customer.email}</p>
          {customer.phone && (
            <p className="mt-0.5 text-sm text-muted-foreground">{customer.phone}</p>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`mailto:${customer.email}`}
          aria-label="Enviar e-mail"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted md:min-h-9"
        >
          <Mail className="size-3.5" /> E-mail
        </Link>
        {customer.phone && (
          <Link
            href={`tel:${customer.phone.replace(/\s/g, "")}`}
            aria-label="Ligar"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted md:min-h-9"
          >
            <Phone className="size-3.5" /> Ligar
          </Link>
        )}
        {customer.phone && (
          <Link
            href={`https://wa.me/${customer.phone.replace(/\D/g, "")}?text=${waText}`}
            aria-label="Abrir conversa no WhatsApp"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted md:min-h-9"
          >
            <MessageCircle className="size-3.5" /> WhatsApp
          </Link>
        )}
      </div>
    </section>
  )
}
