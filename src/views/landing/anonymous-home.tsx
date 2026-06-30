import Link from "next/link"
import {
  ArrowRight,
  FormInput,
  Users,
  Wallet,
  Check,
  Plus,
  ChevronRight,
} from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import {
  StaggerReveal,
  StaggerRevealItem,
} from "@/components/ui/stagger-reveal"
import { cn } from "@/lib/utils"

/* -------------------------------------------------------------------------- */
/*  Product peeks — honest stylized mocks using real TripKit tokens.           */
/*  These are not fake screenshots; they are CSS compositions that show the    */
/*  actual visual language of the product (status chips, occupancy, KPIs).     */
/* -------------------------------------------------------------------------- */

/**
 * Shared tone → pill class map. Used by every status chip on the landing
 * (pipeline stages, receivables rows). Single source of truth so the
 * "muted/accent/success/destructive" vocabulary maps to one set of tokens.
 */
const toneClass: Record<string, string> = {
  muted: "bg-muted text-muted-foreground",
  accent: "bg-primary/15 text-foreground",
  success: "bg-success/10 text-success",
  destructive: "bg-destructive/10 text-destructive",
}

function PeekCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04),0_8px_24px_-12px_rgba(17,17,17,0.08)]",
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Hero peek: a compact composition of the operational dashboard. */
function HeroPeek() {
  return (
    <div className="relative">
      {/* KPI row */}
      <PeekCard className="mb-3">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Interessados", value: "48" },
            { label: "Em negociação", value: "12" },
            { label: "Ganhos", value: "5" },
          ].map((kpi) => (
            <div key={kpi.label}>
              <p className="text-[11px] text-muted-foreground">{kpi.label}</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums tracking-tight">
                {kpi.value}
              </p>
            </div>
          ))}
        </div>
      </PeekCard>

      {/* Lead row with status + WhatsApp */}
      <PeekCard className="mb-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-[13px] font-semibold text-foreground">
            M
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">Maria Silva</p>
            <p className="truncate text-xs text-muted-foreground">
              Maragogi · 2 pessoas
            </p>
          </div>
          <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
            Em negociação
          </span>
        </div>
      </PeekCard>

      {/* Occupancy bar */}
      <PeekCard>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Ocupação</span>
          <span className="font-semibold tabular-nums">14 / 20 vagas</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: "70%" }} />
        </div>
      </PeekCard>
    </div>
  )
}

/** Spotlight 1 visual: form builder + branded public form side by side. */
function FormBuilderPeek() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {/* Builder sidebar */}
      <PeekCard>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Adicionar campo
        </p>
        <ul className="space-y-1.5">
          {[
            "Texto curto",
            "Múltipla escolha",
            "Data",
            "Telefone",
          ].map((t) => (
            <li
              key={t}
              className="flex items-center gap-2 rounded-lg border border-border-subtle bg-background px-2.5 py-1.5 text-xs"
            >
              <Plus className="size-3 text-muted-foreground" />
              {t}
            </li>
          ))}
        </ul>
      </PeekCard>

      {/* Public form with agency accent */}
      <PeekCard>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Formulário público
        </p>
        <div className="space-y-2">
          <div className="rounded-lg border border-border-subtle bg-background px-2.5 py-1.5 text-xs text-muted-foreground">
            Nome completo
          </div>
          <div className="rounded-lg border border-border-subtle bg-background px-2.5 py-1.5 text-xs text-muted-foreground">
            Telefone
          </div>
          <button
            type="button"
            className="w-full rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            Quero participar
          </button>
          <p className="text-center text-[10px] text-muted-foreground">
            com a cor da sua agência
          </p>
        </div>
      </PeekCard>
    </div>
  )
}

/** Spotlight 3 visual: receivables table fragment. */
function ReceivablesPeek() {
  const rows = [
    { name: "João Pereira", trip: "Jalapão", value: "R$ 1.500", status: "Pendente", tone: "muted" as const },
    { name: "Ana Costa", trip: "Maragogi", value: "R$ 800", status: "Vencido", tone: "destructive" as const },
    { name: "Carlos Lima", trip: "Noronha", value: "R$ 2.000", status: "Pago", tone: "success" as const },
  ]
  return (
    <PeekCard>
      <div className="mb-2 grid grid-cols-[1fr_auto] gap-x-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <span>Cliente</span>
        <span>Valor</span>
      </div>
      <ul className="divide-y divide-border-subtle">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{r.name}</p>
              <p className="truncate text-xs text-muted-foreground">{r.trip}</p>
            </div>
            <div className="flex items-center gap-2 text-right">
              <span className="text-sm font-semibold tabular-nums">{r.value}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", toneClass[r.tone])}>
                {r.status}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </PeekCard>
  )
}

/* -------------------------------------------------------------------------- */
/*  Small shared bits                                                          */
/* -------------------------------------------------------------------------- */

function BrandMark({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <span className="text-[13px] font-bold leading-none">T</span>
      </span>
      <span className="text-[15px] font-semibold tracking-tight">TripKit</span>
    </Link>
  )
}

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
      {children}
    </p>
  )
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                        */
/* -------------------------------------------------------------------------- */

export function AnonymousHome() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
          <BrandMark />
          <nav className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "hidden sm:inline-flex",
              )}
            >
              Entrar
            </Link>
            <Link
              href="/login"
              className={buttonVariants({ size: "sm" })}
            >
              Criar conta grátis
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero — split screen, asymmetric */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-16 md:grid-cols-2 md:gap-12 md:px-8 md:pb-24 md:pt-24">
        <StaggerReveal className="order-2 md:order-1">
          <StaggerRevealItem>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tighter md:text-5xl lg:text-6xl">
              Da captação ao recebimento.
              <br />
              <span className="text-muted-foreground">Sem planilha.</span>
            </h1>
          </StaggerRevealItem>
          <StaggerRevealItem>
            <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-muted-foreground">
              Formulário público com a sua marca, pipeline de interessados e
              controle de recebíveis — onde a sua agência opera.
            </p>
          </StaggerRevealItem>
          <StaggerRevealItem>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
              >
                Criar conta grátis
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-12",
                )}
              >
                Entrar
              </Link>
            </div>
          </StaggerRevealItem>
        </StaggerReveal>

        <div className="order-1 md:order-2">
          <HeroPeek />
        </div>
      </section>

      {/* How it works — horizontal 3-step flow (not 3 equal cards) */}
      <section className="border-y border-border-subtle bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-14 md:px-8 md:py-16">
          <h2 className="text-center text-sm font-medium text-muted-foreground">
            Em três passos
          </h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Monte o formulário",
                body: "Arraste campos, escolha a cor de destaque e publique com a sua marca.",
              },
              {
                step: "02",
                title: "Compartilhe o link",
                body: "Cada interessado cai direto no pipeline, com nome, contato e respostas.",
              },
              {
                step: "03",
                title: "Feche e receba",
                body: "Acompanhe negociação, confirmação e vencimentos sem mudar de tela.",
              },
            ].map((s, i) => (
              <li
                key={s.step}
                className="relative rounded-xl border border-border-subtle bg-card p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold tabular-nums text-primary">
                    {s.step}
                  </span>
                  <h3 className="text-base font-semibold tracking-tight">
                    {s.title}
                  </h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {s.body}
                </p>
                {i < 2 && (
                  <ChevronRight
                    className="absolute -right-3 top-1/2 hidden size-4 -translate-y-1/2 text-border md:block"
                    aria-hidden
                  />
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Spotlight 1 — Formulário (split, visual LEFT) */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:gap-12 md:px-8 md:py-24">
        <div className="order-2 md:order-1">
          <FormBuilderPeek />
        </div>
        <div className="order-1 md:order-2">
          <SectionEyebrow>Captação</SectionEyebrow>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
            Um formulário com a cara da sua agência.
          </h2>
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground">
            Monte com drag-and-drop entre oito tipos de campo. A cor de destaque,
            o logo e as mensagens de sucesso são aplicados no formulário público
            automaticamente.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              "Auto-save a cada alteração",
              "Cor do botão e foco seguem o branding da agência",
              "Mensagens customizadas para sucesso, encerrado e prazo expirado",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Spotlight 2 — Pipeline + Customer 360 (full-width band) */}
      <section className="border-y border-border-subtle bg-card/60">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Cada interessado, no lugar certo.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Do primeiro contato ao fechamento, o pipeline mostra quem está
              quente e quem esfriou. O perfil de cada viajante reúne viagens,
              interesses, pagamentos e um status automático.
            </p>
          </div>

          {/* Pipeline status flow */}
          <div className="mt-8 flex flex-wrap items-center gap-2">
            {[
              { label: "Novo", tone: "muted" },
              { label: "Contactado", tone: "muted" },
              { label: "Em negociação", tone: "accent" },
              { label: "Ganho", tone: "success" },
              { label: "Perdido", tone: "destructive" },
            ].map((stage, i) => (
              <div key={stage.label} className="flex items-center gap-2">
                <span className={cn("rounded-full px-3 py-1 text-xs font-medium", toneClass[stage.tone])}>
                  {stage.label}
                </span>
                {i < 4 && (
                  <ChevronRight className="size-3 text-border" aria-hidden />
                )}
              </div>
            ))}
          </div>

          {/* Customer 360 lifecycle badges */}
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, title: "Perfil 360°", body: "Viagens, interesses e pagamentos em um só lugar." },
              { icon: FormInput, title: "Status automático", body: "Novo, recorrente, em viagem ou VIP — derivado do histórico." },
              { icon: Wallet, title: "WhatsApp em 1 toque", body: "Abre a conversa com o interessado direto pelo wa.me." },
              { icon: Check, title: "Linha do tempo", body: "Cada mudança de estágio fica registrada com data e motivo." },
            ].map((c) => (
              <div
                key={c.title}
                className="rounded-xl border border-border-subtle bg-background p-4"
              >
                <c.icon className="size-4 text-muted-foreground" aria-hidden />
                <h3 className="mt-2 text-sm font-semibold">{c.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {c.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Spotlight 3 — Recebíveis (split, visual RIGHT) */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:gap-12 md:px-8 md:py-24">
        <div>
          <SectionEyebrow>Recebíveis</SectionEyebrow>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
            Vencimentos sem surpresa.
          </h2>
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground">
            Veja o que entra no mês, o que está vencido e o que já foi recebido.
            Confirme pagamentos por parcela com data, valor e método — sem
            planilha separada.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              "KPIs de a receber, vencido e recebido no mês",
              "Parcelas com posição (2ª de 3) e vencimento",
              "Filtro por status e busca por cliente ou viagem",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <ReceivablesPeek />
        </div>
      </section>

      {/* Final CTA — centered (allowed exception for closing manifesto) */}
      <section className="border-t border-border-subtle bg-card/60">
        <div className="mx-auto max-w-3xl px-4 py-20 text-center md:px-8 md:py-28">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Comece em minutos.
          </h2>
          <p className="mx-auto mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground">
            Crie sua conta, monte o primeiro formulário e publique com a marca
            da sua agência ainda hoje.
          </p>
          <div className="mt-7 flex justify-center">
            <Link
              href="/login"
              className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
            >
              Criar conta grátis
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-subtle">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground md:flex-row md:px-8">
          <BrandMark />
          <p>TripKit · Operação de viagens em grupo para agências.</p>
        </div>
      </footer>
    </main>
  )
}