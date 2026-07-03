import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import { InsightCallout } from "@/components/ui/insight-callout"
import { CopyLinkButton } from "@/components/trips/copy-link-button"
import { formatBRLFromCents } from "@/lib/format"
import { cn } from "@/lib/utils"

export type DistributionRow = {
  label: string
  count: number
  revenueCents?: number
  motivo?: string
}

export type TripStatus =
  | "draft" | "capturing" | "negotiating" | "attention" | "confirmed" | "closed"

const NEXT_STEPS_COPY: Record<TripStatus, string> = {
  draft: "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto.",
  capturing: "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse.",
  negotiating: "Você tem interessados em negociação. Programe follow-ups para converter em vendas.",
  attention: "Esta viagem precisa de atenção. Revise os interessados e tome uma ação.",
  confirmed: "Viagem confirmada! Gerencie os viajantes e acompanhe os pagamentos.",
  closed: "Esta viagem está encerrada. O histórico fica disponível para consulta.",
}

const SHOW_SHARE_LINK: Set<TripStatus> = new Set(["capturing", "negotiating", "attention", "confirmed"])

export type TripSummaryTabProps = {
  tripName: string
  destination: string
  statusLabel: string
  status: TripStatus
  totalSpots: number
  slotsFilled: number
  pricePerPersonCents: number
  projectedRevenueCents: number
  closedRevenueCents: number
  perdidosCount: number
  perdidosMotivoLabel: string | null
  distribution: DistributionRow[]
  publicHref: string
}

export function TripSummaryTab({
  tripName,
  destination,
  statusLabel,
  status,
  totalSpots,
  slotsFilled,
  pricePerPersonCents,
  projectedRevenueCents,
  closedRevenueCents,
  perdidosCount,
  perdidosMotivoLabel,
  distribution,
  publicHref,
}: TripSummaryTabProps) {
  const ocupacaoPct =
    totalSpots > 0 ? Math.round((slotsFilled / totalSpots) * 100) : 0
  const maxCount = Math.max(...distribution.map((d) => d.count), 1)
  const totalInteressados = distribution.reduce((sum, d) => sum + d.count, 0)
  const ganhoCount = distribution.find((d) => d.label === "Ganho")?.count ?? 0
  const vagasRestantes = Math.max(0, totalSpots - slotsFilled)
  const canShareLink = SHOW_SHARE_LINK.has(status)
  const nextStepsDescription = NEXT_STEPS_COPY[status]

  return (
    <>
      {/* Hero + Insight */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.3fr_1fr] md:gap-12 md:py-10">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Ocupação
          </div>
          <div className="mt-2.5 flex items-baseline gap-4">
            <div className="font-mono text-8xl font-medium leading-[0.95] tracking-[-0.04em]">
              {slotsFilled}
              <span className="text-muted-foreground">/{totalSpots}</span>
            </div>
            <div className="font-display text-xl italic text-muted-foreground">
              vagas preenchidas · <span className="font-mono not-italic">{ocupacaoPct}%</span>
            </div>
          </div>
          <div className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
            Receita prevista de{" "}
            <b className="font-mono text-sm text-foreground">
              {formatBRLFromCents(projectedRevenueCents)}
            </b>{" "}
            a <span className="font-mono">{totalSpots}</span> vagas ×{" "}
            <span className="font-mono">{formatBRLFromCents(pricePerPersonCents)}</span>.
            {vagasRestantes > 0 && (
              <> Faltam <span className="font-mono">{vagasRestantes}</span> vagas pra ocupar.</>
            )}
          </div>
        </div>
        {perdidosCount > 0 && (
          <InsightCallout
            label="Atenção · perdidos"
            headline={
              <>
                <span className="font-mono not-italic">{perdidosCount}</span> interessados perdidos
                {perdidosMotivoLabel && (
                  <> · 100% por {perdidosMotivoLabel}.</>
                )}
              </>
            }
            action={
              <Button variant="dark" size="sm" render={<Link href={`${publicHref}#perdas`} />}>
                Ver análise de perdas →
              </Button>
            }
          >
            {perdidosMotivoLabel
              ? `Todos citaram ${perdidosMotivoLabel} como motivo. Considerar ajustar parcelamento ou valor da vacância.`
              : "Considerar ajustar parcelamento ou valor da vacância."}
          </InsightCallout>
        )}
      </section>

      {/* Distribuição por status */}
      <section className="border-t border-border-hairline py-8 md:py-10">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-normal">Distribuição por status</h2>
          <span className="text-xs text-muted-foreground">
            <span className="font-mono">{totalInteressados}</span> interessados ·{" "}
            <span className="font-mono">{ganhoCount}</span> ativos
          </span>
        </div>
        <div>
          {distribution.map((row) => {
            const fillPct = (row.count / maxCount) * 100
            const isGanho = row.label === "Ganho"
            const isPerdido = row.label === "Perdido"
            return (
              <div
                key={row.label}
                className="grid grid-cols-[140px_1fr_50px] items-center gap-4 border-t border-border-hairline py-3"
              >
                <div className="text-sm">
                  {row.label}
                  {isGanho && row.revenueCents !== undefined && row.revenueCents > 0 && (
                    <span className="font-mono ml-1.5 text-xs text-muted-foreground">
                      · {formatBRLFromCents(row.revenueCents)}
                    </span>
                  )}
                  {isPerdido && row.motivo && (
                    <span className="font-mono ml-1.5 text-xs text-accent-terracota">
                      · {row.motivo}
                    </span>
                  )}
                </div>
                <div className="h-1.5 bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all",
                      isGanho && "bg-foreground",
                      isPerdido && "bg-accent-terracota",
                      !isGanho && !isPerdido && "bg-muted-foreground/40"
                    )}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
                <div
                  className={cn(
                    "font-mono text-right text-sm",
                    isPerdido
                      ? "text-accent-terracota"
                      : isGanho
                        ? "font-semibold"
                        : "text-muted-foreground"
                  )}
                >
                  {row.count}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Próximos passos + Status da viagem */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1fr_320px] md:gap-12 md:py-10">
        <div>
          <h2 className="font-display mb-4 text-2xl font-normal">Próximos passos</h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            <span className="font-display text-base text-foreground">{tripName}</span>{" "}
            {nextStepsDescription}
            {ganhoCount > 0 && (
              <>
                {" "}
                Você tem <b className="font-mono">{ganhoCount}</b>{" "}
                {ganhoCount === 1 ? "ganho confirmado" : "ganhos confirmados"} — considere
                criar planos de pagamento pra acelerar a receita.
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {status === "draft" && (
              <Button render={<Link href={`${publicHref}/../../settings`} />}>
                Publicar viagem
              </Button>
            )}
            {canShareLink && (
              <Button render={<Link href={publicHref} />}>
                Compartilhar link público
              </Button>
            )}
            {status !== "draft" && (
              <Button
                variant="outline"
                render={
                  <a href={publicHref} target="_blank" rel="noopener noreferrer" />
                }
              >
                Ver formulário
              </Button>
            )}
          </div>
        </div>

        {/* Status da viagem — the one place Panel is allowed on this screen */}
        <Panel title="Status da viagem" className="md:sticky md:top-20 md:self-start">
          <div className="space-y-5">
            <div>
              <span className="font-display text-xl font-normal">{statusLabel}</span>
              {destination && (
                <span className="text-muted-foreground"> · {destination}</span>
              )}
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Ocupação
              </p>
              <div className="font-mono mt-1 text-2xl">{ocupacaoPct}%</div>
              <div className="mt-1.5 h-1 bg-muted">
                <div
                  className="h-full bg-foreground transition-all"
                  style={{ width: `${ocupacaoPct}%` }}
                />
              </div>
              <p className="font-mono mt-1 text-xs text-muted-foreground">
                {slotsFilled}/{totalSpots} vagas
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Receita prevista
              </p>
              <p className="font-mono mt-1 text-xl">
                {formatBRLFromCents(projectedRevenueCents)}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                {totalSpots} vagas × {formatBRLFromCents(pricePerPersonCents)}
              </p>
            </div>

            {closedRevenueCents > 0 && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Receita confirmada
                </p>
                <p className="font-mono mt-1 text-xl">
                  {formatBRLFromCents(closedRevenueCents)}
                </p>
              </div>
            )}

            <div className="border-t border-border-subtle pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Link público
              </p>
              {status === "draft" ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Disponível após publicar.
                </p>
              ) : status === "closed" ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Link desativado (viagem encerrada).
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="font-mono truncate text-xs text-muted-foreground">
                    {publicHref}
                  </p>
                  <CopyLinkButton href={publicHref} className="w-full" size="sm" />
                </div>
              )}
            </div>
          </div>
        </Panel>
      </section>
    </>
  )
}
