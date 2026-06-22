"use client"

import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
    <section
      role="alert"
      className="rounded-md border border-warning bg-warning-container text-warning-foreground p-4 space-y-3"
    >
      <header className="flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden />
        <p className="text-sm font-medium">
          Encontramos um traveler com este {matchedByEmail ? "email" : "telefone"}
        </p>
      </header>

      <Table>
        <caption className="sr-only">Comparação entre traveler existente e dados digitados</caption>
        <TableHeader>
          <TableRow>
            <TableHead>Campo</TableHead>
            <TableHead>Cadastrado</TableHead>
            <TableHead>Novo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <Row label="Nome" oldValue={candidate.full_name} newValue={draft.full_name} diff={nameDiff} />
          <Row label="Email" oldValue={candidate.email} newValue={draft.email} diff={emailDiff} />
          <Row label="Telefone" oldValue={candidate.phone} newValue={draft.phone} diff={phoneDiff} />
        </TableBody>
      </Table>

      <p className="text-sm">
        {hasDiff ? "Há diferenças acima — escolha como prosseguir." : (
          <>
            <span aria-hidden>✓ </span>
            <span>Sem diferenças.</span>
          </>
        )}
      </p>

      <p className="text-sm text-muted-foreground">
        {candidate.submission_count} {candidate.submission_count === 1 ? "lead anterior" : "leads anteriores"}{" "}
        <Link href={`/leads?traveler=${candidate.id}`} className="underline">ver leads →</Link>
      </p>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="button" variant="default" onClick={onReuse}>
          Reutilizar (manter dados cadastrais)
        </Button>
        {hasDiff && (
          <Button type="button" variant="secondary" onClick={onReuseAndSync}>
            Reutilizar e atualizar dados cadastrais
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onEdit}>
          Editar dados
        </Button>
      </div>
    </section>
  )
}

function Row({ label, oldValue, newValue, diff }: { label: string; oldValue: string; newValue: string; diff: boolean }) {
  return (
    <TableRow className={diff ? "bg-warning-container text-warning" : undefined}>
      <TableCell className="font-medium">{label}</TableCell>
      <TableCell>{oldValue}</TableCell>
      <TableCell>{newValue}</TableCell>
    </TableRow>
  )
}
