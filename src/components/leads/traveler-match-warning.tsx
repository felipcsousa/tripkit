"use client"

import Link from "next/link"
import { AlertTriangle, ArrowRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { TravelerMatchCandidate as TravelerCandidate, TravelerDraft } from "@/domains/leads/schemas/traveler"

export type { TravelerCandidate, TravelerDraft }

interface Props {
  candidate: TravelerCandidate
  draft: TravelerDraft
  onReuse: () => void
  onReuseAndSync: () => void
  onEdit: () => void
}

function fieldMatches(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function TravelerMatchWarning({
  candidate,
  draft,
  onReuse,
  onReuseAndSync,
  onEdit,
}: Props) {
  const nameDiff = !fieldMatches(candidate.full_name, draft.full_name)
  const emailDiff = !fieldMatches(candidate.email, draft.email)
  const phoneDiff = !fieldMatches(candidate.phone, draft.phone)
  const hasDiff = nameDiff || emailDiff || phoneDiff
  const matchedByEmail = fieldMatches(candidate.email, draft.email)

  return (
    <section className="space-y-3" role="alert" aria-labelledby="dedup-title">
      <div className="rounded-lg border border-warning/20 bg-warning/5 p-3">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0 space-y-0.5">
            <p id="dedup-title" className="text-sm font-medium text-foreground">
              Já existe um traveler com este {matchedByEmail ? "email" : "telefone"}
            </p>
            <p className="text-xs text-muted-foreground">
              {candidate.submission_count} {candidate.submission_count === 1 ? "lead anterior" : "leads anteriores"} ·{" "}
              <Link href={`/leads?traveler=${candidate.id}`} className="underline underline-offset-2 hover:text-foreground">
                ver histórico
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border overflow-hidden">
        <DiffRow label="Nome" old={candidate.full_name} diff={nameDiff} />
        <DiffRow label="Email" old={candidate.email} diff={emailDiff} />
        <DiffRow label="Telefone" old={candidate.phone} diff={phoneDiff} last />
      </div>

      {hasDiff ? (
        <p className="text-xs text-muted-foreground">
          Os dados acima são do cadastro existente. Confirme como prosseguir.
        </p>
      ) : (
        <p className="flex items-center gap-1 text-xs text-success">
          <Check className="size-3" aria-hidden />
          Os dados conferem.
        </p>
      )}

      <div className="space-y-2">
        {hasDiff && (
          <Button type="button" variant="default" className="w-full justify-center" onClick={onReuseAndSync}>
            Reutilizar e atualizar
          </Button>
        )}
        <Button
          type="button"
          variant={hasDiff ? "outline" : "default"}
          className="w-full justify-center"
          onClick={onReuse}
        >
          Reutilizar sem alterar
        </Button>
        <button
          type="button"
          onClick={onEdit}
          className="flex w-full items-center justify-center gap-1 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Editar dados digitados
          <ArrowRight className="size-3" aria-hidden />
        </button>
      </div>
    </section>
  )
}

function DiffRow({
  label,
  old,
  diff,
  last,
}: {
  label: string
  old: string
  diff: boolean
  last?: boolean
}) {
  return (
    <div className={`flex items-baseline gap-2 px-3 py-2 ${last ? "" : "border-b border-border"}`}>
      <span className="w-16 shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
      <span className={`min-w-0 flex-1 truncate text-sm ${diff ? "font-medium text-warning" : "text-foreground"}`}>
        {old}
      </span>
    </div>
  )
}
