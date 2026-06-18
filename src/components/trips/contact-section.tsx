import { Mail, Phone } from "lucide-react"
import { Panel } from "@/components/ui/panel"
import { CopyButton } from "@/components/ui/copy-button"
import { formatPhone } from "@/lib/format"

interface Props {
  email: string
  phone: string
  flush?: boolean
}

export function ContactSection({ email, phone, flush }: Props) {
  return (
    <Panel title="Contato" flush={flush}>
      <div>
        <ContactRow
          icon={<Mail className="size-[18px]" />}
          value={email}
          href={`mailto:${email}`}
          copyLabel="Copiar e-mail"
        />
        <ContactRow
          icon={<Phone className="size-[18px]" />}
          value={formatPhone(phone)}
          href={`tel:+55${phone.replace(/\D/g, "")}`}
          copyLabel="Copiar telefone"
        />
      </div>
    </Panel>
  )
}

function ContactRow({
  icon,
  value,
  href,
  copyLabel,
}: {
  icon: React.ReactNode
  value: string
  href?: string
  copyLabel?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="text-muted-foreground shrink-0" aria-hidden="true">{icon}</span>
        {href ? (
          <a
            href={href}
            className="text-sm font-medium text-foreground hover:underline truncate"
          >
            {value}
          </a>
        ) : (
          <p className="text-sm font-medium text-foreground truncate">{value}</p>
        )}
      </div>
      {copyLabel && <CopyButton value={value} label={copyLabel} />}
    </div>
  )
}
