"use client"

import { useState } from "react"
import { Mail, Phone, Pencil, Loader2 } from "lucide-react"
import { CopyButton } from "@/components/ui/copy-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatPhone, telHref } from "@/lib/format"
import { showSuccess, showError } from "@/lib/feedback"
import { updateLeadContactAction } from "@/domains/leads/actions"

interface Props {
  email: string
  phone: string
  fullName: string
  submissionId: string
  onMutate: () => void
}

type EditingField = "email" | "phone" | null

export function ContactSection({ email, phone, fullName, submissionId, onMutate }: Props) {
  const [editing, setEditing] = useState<EditingField>(null)
  const [draft, setDraft] = useState("")
  const [saving, setSaving] = useState(false)

  function startEdit(field: Exclude<EditingField, null>) {
    // Guard: if the other row is already being edited, ignore the click.
    // Silently discarding the in-progress draft by switching fields is
    // surprising; the operator must finish or cancel the current edit first.
    if (editing && editing !== field) return
    setEditing(field)
    setDraft(field === "email" ? email : phone)
  }

  async function handleSave() {
    if (!editing || saving) return
    const trimmed = draft.trim()
    if (!trimmed) return
    setSaving(true)
    const res = await updateLeadContactAction({
      submissionId,
      fullName,
      email: editing === "email" ? trimmed : email,
      phone: editing === "phone" ? trimmed : phone,
    })
    setSaving(false)
    if (!res.ok) {
      showError(res.error)
      return
    }
    setEditing(null)
    showSuccess("Contato atualizado.")
    onMutate()
  }

  return (
    <section className="border-t border-border-hairline pt-4">
      <h3 className="mb-3 text-sm font-medium text-muted-foreground">
        Contato
      </h3>
      <div>
        <ContactRow
          icon={<Mail className="size-[18px]" />}
          editing={editing === "email"}
          displayValue={email}
          draftValue={draft}
          field="email"
          href={`mailto:${email}`}
          copyLabel="Copiar e-mail"
          onStartEdit={() => startEdit("email")}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
          onDraftChange={setDraft}
          saving={saving}
        />
        <ContactRow
          icon={<Phone className="size-[18px]" />}
          editing={editing === "phone"}
          displayValue={formatPhone(phone)}
          draftValue={draft}
          field="phone"
          href={telHref(phone)}
          copyLabel="Copiar telefone"
          onStartEdit={() => startEdit("phone")}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
          onDraftChange={setDraft}
          saving={saving}
        />
      </div>
    </section>
  )
}

function ContactRow({
  icon,
  editing,
  displayValue,
  draftValue,
  field,
  href,
  copyLabel,
  onStartEdit,
  onCancel,
  onSave,
  onDraftChange,
  saving,
}: {
  icon: React.ReactNode
  editing: boolean
  displayValue: string
  draftValue: string
  field: "email" | "phone"
  href: string
  copyLabel: string
  onStartEdit: () => void
  onCancel: () => void
  onSave: () => void
  onDraftChange: (value: string) => void
  saving: boolean
}) {
  if (editing) {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="text-muted-foreground shrink-0" aria-hidden="true">
            {icon}
          </span>
          <Input
            aria-label={field === "email" ? "E-mail" : "Telefone"}
            value={draftValue}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                onSave()
              }
              if (e.key === "Escape") {
                e.stopPropagation()
                e.preventDefault()
                onCancel()
              }
            }}
            disabled={saving}
            autoFocus
            className="min-h-11 px-2 font-medium md:min-h-9"
          />
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="dark"
            size="sm"
            onClick={onSave}
            disabled={saving}
          >
            {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" aria-hidden="true" />}
            Salvar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="text-muted-foreground shrink-0" aria-hidden="true">
          {icon}
        </span>
        <a
          href={href}
          className="text-sm font-medium text-foreground hover:underline truncate min-h-11 md:min-h-9 inline-flex items-center"
        >
          {displayValue}
        </a>
      </div>
      <div className="flex items-center gap-1">
        <CopyButton value={displayValue} label={copyLabel} />
        <button
          type="button"
          aria-label={`Editar ${field === "email" ? "e-mail" : "telefone"}`}
          onClick={onStartEdit}
          disabled={saving}
          className="min-h-11 min-w-11 md:min-h-9 md:min-w-9 inline-flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          <Pencil className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
