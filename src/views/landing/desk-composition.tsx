import { cn } from "@/lib/utils"

/**
 * Layered "papers on a desk" — marketing hero artifact.
 * Motion classes in landing.css (scroll-driven when supported).
 * Always fully visible; animation only settles layers.
 */
export function DeskComposition({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "landing-desk relative mx-auto w-full max-w-[28rem] select-none pb-8 md:max-w-none md:pb-6",
        className,
      )}
    >
      {/* Back sheets */}
      <div
        className="desk-layer-back absolute -right-1 top-5 hidden h-[90%] w-[94%] rounded-xl border border-border bg-muted md:block"
        aria-hidden
      />
      <div
        className="desk-layer-mid absolute -right-0.5 top-2.5 hidden h-[94%] w-[97%] rounded-xl border border-border bg-card md:block"
        aria-hidden
      />

      {/* Front sheet */}
      <div className="desk-front relative rounded-xl border border-border bg-card">
        <div
          className="absolute bottom-4 left-0 top-4 w-px bg-border-hairline md:left-5"
          aria-hidden
        />

        <div className="space-y-0 p-4 pl-4 md:p-5 md:pl-10">
          <div className="flex items-baseline justify-between gap-3 border-b border-border-hairline pb-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Viagem · Maragogi
              </p>
              <p className="mt-1 font-display text-lg font-normal tracking-tight text-foreground">
                14–18 ago · grupo fechado
              </p>
            </div>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              #MK-204
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 border-b border-border-hairline py-4">
            {[
              { label: "Interessados", value: "48" },
              { label: "Negociação", value: "12" },
              { label: "Ganhos", value: "5" },
            ].map((kpi) => (
              <div key={kpi.label}>
                <p className="text-[11px] text-muted-foreground">{kpi.label}</p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums tracking-tight text-foreground">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-3 border-b border-border-hairline py-4">
            {[
              {
                initial: "M",
                name: "Maria Silva",
                meta: "2 pessoas · WhatsApp",
                status: "Em negociação",
              },
              {
                initial: "J",
                name: "João Pereira",
                meta: "Parcela 2 de 3",
                status: "Vence amanhã",
              },
            ].map((row) => (
              <div key={row.name} className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-xs font-medium text-foreground">
                  {row.initial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.meta}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground">
                  {row.status}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] text-muted-foreground">Ocupação</p>
                <p className="mt-0.5 font-display text-base font-normal italic text-muted-foreground">
                  quase lotado
                </p>
              </div>
              <p className="font-mono text-2xl font-medium tabular-nums text-foreground">
                14<span className="text-muted-foreground">/</span>20
              </p>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-foreground"
                style={{ width: "70%" }}
              />
            </div>
            <p className="mt-3 font-mono text-[11px] tabular-nums text-muted-foreground">
              a receber · R$ 18.400
            </p>
          </div>
        </div>
      </div>

      {/* Floating next-action slip */}
      <div className="desk-slip absolute -bottom-1 left-4 right-6 rounded-lg border border-border bg-muted px-4 py-3 md:-left-3 md:right-auto md:w-56">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Próximo passo
        </p>
        <p className="mt-1 text-sm font-medium leading-snug text-foreground">
          Cobrar Ana · parcela vencida
        </p>
        <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
          R$ 800 · Maragogi
        </p>
      </div>
    </div>
  )
}
