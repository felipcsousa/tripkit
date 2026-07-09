import Link from "next/link"
import { ArrowDown, ArrowRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import {
  MarketingHeader,
  MarketingFooter,
} from "@/components/marketing"
import { DeskComposition } from "@/views/landing/desk-composition"
import { cn } from "@/lib/utils"
import "./landing.css"

/** Primary CTA: outcome-led (X: "Comece grátis" is weak; name the next win). */
function SignupCta({
  className,
  size = "lg",
  children = "Montar meu formulário grátis",
}: {
  className?: string
  size?: "default" | "lg" | "sm"
  children?: React.ReactNode
}) {
  return (
    <Link
      href="/login?mode=signup"
      className={cn(buttonVariants({ size }), "min-h-12", className)}
    >
      {children}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  )
}

/**
 * Caderno vivo — overdrive direction A.
 * Hero settle → sticky ink manifesto → Maragogi proof covers it → three acts → close.
 */
export function AnonymousHome() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <MarketingHeader active="home" />

      <main>
        {/* ─── HERO ───────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden border-b border-border-hairline">
          <div
            className="pointer-events-none absolute bottom-0 left-[max(0px,calc(50%-36rem))] top-0 hidden w-px bg-border-hairline lg:block"
            aria-hidden
          />

          <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-10 md:gap-16 md:px-8 md:pb-28 md:pt-14 lg:grid-cols-12 lg:items-center lg:gap-8 lg:pb-32 lg:pt-16">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Para agências de viagens em grupo
              </p>

              <h1 className="landing-hero-title mt-5 max-w-[16ch] font-display text-[clamp(2.5rem,6.5vw,4.75rem)] font-normal leading-[0.95] tracking-[-0.03em] text-foreground text-balance">
                Pare de fechar
                <br />
                grupo na planilha.
              </h1>

              <p className="landing-hero-italic mt-3 max-w-[22ch] font-display text-[clamp(1.5rem,3.5vw,2.35rem)] font-normal italic leading-[1.15] tracking-[-0.02em] text-muted-foreground">
                Form, pipeline e cobrança no mesmo lugar.
              </p>

              <div className="landing-hero-cta mt-7 flex flex-wrap items-center gap-3">
                <SignupCta />
                <Link
                  href="#prova"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "min-h-12 gap-2",
                  )}
                >
                  Ver o exemplo Maragogi
                  <ArrowDown className="size-4" aria-hidden />
                </Link>
              </div>

              <p className="mt-5 max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">
                  Sem cartão.
                </span>{" "}
                Primeiro formulário no ar em cerca de 10 minutos. Feito para
                agência de grupo no Brasil.
              </p>

              <p className="mt-6 max-w-[40ch] text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
                Cada interessado cai no pipeline. Cada parcela tem vencimento.
                Você sabe, em segundos, quem está quente e o que falta receber.
              </p>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5 lg:pb-2" aria-hidden>
              <DeskComposition />
            </div>
          </div>
        </section>

        {/* ─── STICKY INK → PROOF COVERS IT ───────────────────────────────── */}
        <div className="landing-ink-stack">
          <section className="landing-ink-sticky" aria-label="Manifesto">
            <div className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8 md:py-24">
              <div className="grid gap-10 md:grid-cols-12 md:gap-8">
                <p className="font-display text-sm italic text-background/50 md:col-span-3">
                  A dor
                </p>
                <blockquote className="md:col-span-9">
                  <p className="font-display text-[clamp(1.75rem,4.2vw,3.15rem)] font-normal leading-[1.12] tracking-[-0.02em] text-balance">
                    Interessado some no WhatsApp.
                    <span className="text-background/55">
                      {" "}
                      Parcela some na planilha. Domingo à noite vira caça ao
                      número.
                    </span>
                  </p>
                  <p className="mt-8 max-w-[48ch] text-base leading-relaxed text-background/65 text-pretty">
                    TripKit junta formulário, pipeline e cobrança para você
                    ver, em menos de 10 segundos, qual grupo pede ação e o que
                    fazer agora.
                  </p>
                </blockquote>
              </div>
            </div>
          </section>

          <section
            id="prova"
            className="landing-ink-overlay scroll-mt-20"
            aria-label="Prova em uma viagem"
          >
            <div className="mx-auto max-w-6xl px-4 py-20 md:px-8 md:py-28">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-muted-foreground">
                  Exemplo de operação
                </p>
                <h2 className="mt-4 font-display text-[clamp(2rem,4.5vw,3.25rem)] font-normal leading-[1.05] tracking-[-0.02em] text-foreground text-balance">
                  Maragogi,{" "}
                  <span className="italic text-muted-foreground">agosto.</span>
                  <br />
                  20 vagas. Zero planilha aberta.
                </h2>
                <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-muted-foreground text-pretty">
                  Assim fica a mesa quando o form, o pipeline e o recebível
                  falam a mesma língua.
                </p>
                <div className="landing-figure-rule mt-8 h-px w-full max-w-md bg-border-hairline" />
              </div>

              <dl className="mt-16 grid gap-10 border-t border-border-hairline pt-12 sm:grid-cols-3 sm:gap-0">
                {[
                  {
                    value: "48",
                    unit: "interessados",
                    line: "entraram pelo link público. Nenhum nome copiado do WhatsApp.",
                  },
                  {
                    value: "14/20",
                    unit: "vagas",
                    line: "ocupadas na tela: quem pagou, quem deve, quem esfriou.",
                  },
                  {
                    value: "R$ 18,4k",
                    unit: "a receber",
                    line: "parcelas do mês com vencido em destaque. Sem aba escondida.",
                  },
                ].map((stat, i) => (
                  <div
                    key={stat.unit}
                    className={cn(
                      "sm:px-8",
                      i > 0 && "sm:border-l sm:border-border-hairline",
                      i === 0 && "sm:pl-0",
                    )}
                  >
                    <dt className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      {stat.unit}
                    </dt>
                    <dd className="mt-3 font-mono text-[clamp(2.5rem,5vw,3.5rem)] font-medium leading-none tracking-tight text-foreground">
                      {stat.value}
                    </dd>
                    <p className="mt-4 max-w-[28ch] text-sm leading-relaxed text-muted-foreground text-pretty">
                      {stat.line}
                    </p>
                  </div>
                ))}
              </dl>

              <div className="mt-14 flex flex-wrap items-center gap-3 border-t border-border-hairline pt-10">
                <SignupCta />
                <p className="text-sm text-muted-foreground">
                  O primeiro valor na LP:{" "}
                  <span className="font-medium text-foreground">
                    publicar o form e ver o lead no pipeline
                  </span>
                  . Cadastro sem cartão.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* ─── CONTINUAÇÃO MARAGOGI (não brochure 01-03) ──────────────────── */}
        <section className="border-b border-border-hairline">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 md:grid-cols-2 md:gap-16 md:px-8 md:py-28">
            <div className="order-2 md:order-1">
              <FormCanvas />
            </div>
            <div className="order-1 md:order-2">
              <h2 className="font-display text-[clamp(1.85rem,3.5vw,2.75rem)] font-normal leading-[1.1] tracking-[-0.02em] text-foreground text-balance">
                Publique o link. Cada resposta vira lead.
              </h2>
              <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-muted-foreground text-pretty">
                Formulário com a cor e o logo da sua agência. Os{" "}
                <span className="font-mono tabular-nums text-foreground">
                  48
                </span>{" "}
                de Maragogi caíram no pipeline com nome, telefone e respostas.
                Sem copiar chat. Sem Excel.
              </p>
            </div>
          </div>
        </section>

        <section className="border-b border-border-hairline bg-muted/50">
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-8 md:py-28">
            <div className="grid gap-12 md:grid-cols-12 md:gap-10">
              <div className="md:col-span-5">
                <h2 className="font-display text-[clamp(1.85rem,3.5vw,2.75rem)] font-normal leading-[1.1] tracking-[-0.02em] text-foreground text-balance">
                  Saiba quem está quente{" "}
                  <span className="italic text-muted-foreground">
                    antes do fim do dia.
                  </span>
                </h2>
                <p className="mt-5 max-w-[40ch] text-base leading-relaxed text-muted-foreground text-pretty">
                  Maria em negociação. João com parcela em aberto. Ana para
                  cobrar. Abra o WhatsApp em um toque. Mude o status. Siga em
                  frente. Sem caçar conversa no celular.
                </p>
              </div>
              <div className="md:col-span-7">
                <MondayLedger />
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-border-hairline">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 md:grid-cols-2 md:gap-16 md:px-8 md:py-28">
            <div>
              <h2 className="font-display text-[clamp(1.85rem,3.5vw,2.75rem)] font-normal leading-[1.1] tracking-[-0.02em] text-foreground text-balance">
                Veja o que venceu{" "}
                <span className="italic text-muted-foreground">
                  antes de virar problema.
                </span>
              </h2>
              <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-muted-foreground text-pretty">
                Ana deve{" "}
                <span className="font-mono tabular-nums text-foreground">
                  R$ 800
                </span>
                . Você marca pago com data e método. O que entra no mês, o que
                venceu e o que já entrou ficam na mesma tela. Sem aba paralela.
              </p>
            </div>
            <ReceivablesSheet />
          </div>
        </section>

        {/* ─── TRUST STRIP ────────────────────────────────────────────────── */}
        <section className="border-b border-border-hairline">
          <div className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-14">
            <ul className="grid gap-8 sm:grid-cols-3 sm:gap-0">
              {[
                {
                  k: "Sem cartão para começar",
                  v: "Crie a conta, monte o form e publique o link. Você decide depois se sobe de plano.",
                },
                {
                  k: "Primeiro form em ~10 min",
                  v: "Do cadastro ao link público no mesmo expediente. Sem implantação de 3 meses.",
                },
                {
                  k: "Feito para grupo no Brasil",
                  v: "Vagas limitadas, parcelas, WhatsApp e PT-BR de verdade. Não é CRM genérico.",
                },
              ].map((item, i) => (
                <li
                  key={item.k}
                  className={cn(
                    "sm:px-8",
                    i > 0 && "sm:border-l sm:border-border-hairline",
                    i === 0 && "sm:pl-0",
                  )}
                >
                  <p className="font-display text-lg font-normal tracking-tight text-foreground">
                    {item.k}
                  </p>
                  <p className="mt-2 max-w-[28ch] text-sm leading-relaxed text-muted-foreground text-pretty">
                    {item.v}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          className="border-b border-border-hairline"
          aria-labelledby="faq-heading"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-8 md:py-24">
            <div className="max-w-2xl">
              <h2
                id="faq-heading"
                className="font-display text-[clamp(1.85rem,3.5vw,2.75rem)] font-normal leading-[1.1] tracking-[-0.02em] text-foreground text-balance"
              >
                Antes de criar a conta
              </h2>
              <p className="mt-3 text-base text-muted-foreground">
                As dúvidas que costumam travar o dono de agência na hora de
                testar.
              </p>
            </div>
            <dl className="mt-12 divide-y divide-border-hairline border-t border-border-hairline">
              {[
                {
                  q: "Preciso de cartão de crédito para começar?",
                  a: "Não. Você cria a conta, monta o formulário e publica o link sem cartão. Cobrança só se (e quando) fizer sentido para a agência.",
                },
                {
                  q: "Serve se eu só opero um ou dois grupos por vez?",
                  a: "Sim. O TripKit é para agência de grupo com vagas limitadas, não para volume de milhares de leads soltos. Um grupo de Maragogi com 20 vagas já justifica a mesa.",
                },
                {
                  q: "Substitui o WhatsApp?",
                  a: "Não. O WhatsApp continua sendo a conversa. O que muda é o controle: cada interessado e cada parcela ficam no pipeline, e o wa.me abre em um toque quando for a hora de falar.",
                },
                {
                  q: "Quanto tempo até o formulário no ar?",
                  a: "No mesmo expediente. O primeiro valor que a LP promete é esse: publicar o form com a marca da agência e ver o interessado cair no pipeline, sem copiar chat para planilha.",
                },
                {
                  q: "E se eu já uso planilha e Trello?",
                  a: "Você troca o caos de abas por uma mesa só. Form público, pipeline e recebíveis no mesmo lugar. A planilha deixa de ser o sistema e volta a ser, no máximo, export opcional.",
                },
              ].map((item) => (
                <div key={item.q} className="grid gap-3 py-8 md:grid-cols-12 md:gap-8">
                  <dt className="font-display text-lg font-normal tracking-tight text-foreground md:col-span-5">
                    {item.q}
                  </dt>
                  <dd className="text-base leading-relaxed text-muted-foreground text-pretty md:col-span-7">
                    {item.a}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <SignupCta />
              <p className="text-sm text-muted-foreground">
                Ainda com dúvida? Monte o form grátis e teste com o próximo
                grupo.
              </p>
            </div>
          </div>
        </section>

        {/* ─── CLOSE ──────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden bg-foreground text-background">
          <div className="mx-auto max-w-6xl px-4 py-24 md:px-8 md:py-32">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="font-display text-[clamp(2.1rem,4.8vw,3.5rem)] font-normal leading-[1.05] tracking-[-0.03em] text-balance">
                Monte o formulário hoje.
                <br />
                <span className="italic text-background/55">
                  Cobre a parcela amanhã.
                </span>
              </h2>
              <p className="mx-auto mt-6 max-w-[40ch] text-base leading-relaxed text-background/65 text-pretty">
                Crie a conta sem cartão. Publique o form com a marca da agência.
                Veja o primeiro interessado cair no pipeline.
              </p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <SignupCta />
                <Link
                  href="/blog"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "min-h-12 border-background/20 bg-transparent text-background hover:bg-background/10 hover:text-background",
                  )}
                >
                  Ler notas de operação
                </Link>
              </div>
              <p className="mx-auto mt-6 text-sm text-background/45">
                Sem cartão · ~10 min até o link público · PT-BR
              </p>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  )
}

function FormCanvas() {
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 md:p-6"
      aria-hidden
    >
      <div className="flex items-center justify-between border-b border-border-hairline pb-3">
        <p className="text-xs font-medium text-muted-foreground">
          Formulário · Maragogi
        </p>
        <p className="font-mono text-[10px] tabular-nums text-muted-foreground">
          ao vivo
        </p>
      </div>
      <div className="mt-5 space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-medium text-foreground">
            Nome completo
          </p>
          <div className="h-10 rounded-lg border border-border bg-background" />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-foreground">Telefone</p>
          <div className="h-10 rounded-lg border border-border bg-background" />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-foreground">
            Quantas pessoas?
          </p>
          <div className="flex gap-2">
            {["1", "2", "3+"].map((n) => (
              <div
                key={n}
                className="flex h-10 flex-1 items-center justify-center rounded-lg border border-border bg-background font-mono text-sm text-muted-foreground"
              >
                {n}
              </div>
            ))}
          </div>
        </div>
        <div className="pt-2">
          <div className="flex h-11 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
            Quero participar
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            cor e logo da sua agência
          </p>
        </div>
      </div>
    </div>
  )
}

/** Same names as the hero desk — Monday ledger, not CRM stage chips. */
function MondayLedger() {
  const rows = [
    {
      name: "Maria Silva",
      note: "Maragogi · 2 pessoas",
      status: "Em negociação",
      accent: true,
    },
    {
      name: "João Pereira",
      note: "Parcela 2 de 3",
      status: "Vence amanhã",
      accent: false,
    },
    {
      name: "Ana Costa",
      note: "R$ 800 · vencido",
      status: "Cobrar",
      accent: false,
    },
  ]
  return (
    <div className="rounded-xl border border-border bg-card p-5" aria-hidden>
      <div className="mb-4 flex items-baseline justify-between border-b border-border-hairline pb-3">
        <p className="font-display text-base font-normal text-foreground">
          Pipeline · Maragogi
        </p>
        <p className="font-mono text-xs tabular-nums text-muted-foreground">
          12 ativos
        </p>
      </div>
      <ul className="divide-y divide-border-hairline">
        {rows.map((r) => (
          <li
            key={r.name}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {r.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">{r.note}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium",
                r.accent
                  ? "bg-foreground text-background"
                  : "bg-muted text-foreground",
              )}
            >
              {r.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReceivablesSheet() {
  const rows = [
    {
      name: "João Pereira",
      trip: "Jalapão",
      value: "R$ 1.500",
      status: "Pendente",
      tone: "muted" as const,
    },
    {
      name: "Ana Costa",
      trip: "Maragogi",
      value: "R$ 800",
      status: "Vencido",
      tone: "danger" as const,
    },
    {
      name: "Carlos Lima",
      trip: "Noronha",
      value: "R$ 2.000",
      status: "Pago",
      tone: "ok" as const,
    },
  ]
  const toneClass = {
    muted: "bg-muted text-muted-foreground",
    danger: "bg-destructive/10 text-destructive",
    ok: "bg-success/10 text-success",
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5" aria-hidden>
      <div className="mb-4 flex items-end justify-between gap-3 border-b border-border-hairline pb-3">
        <div>
          <p className="font-display text-lg font-normal text-foreground">
            Recebíveis · Maragogi
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            O que ainda está no ar
          </p>
        </div>
        <p className="font-mono text-sm tabular-nums text-muted-foreground">
          3 abertos
        </p>
      </div>
      <ul className="divide-y divide-border-hairline">
        {rows.map((r) => (
          <li
            key={r.name}
            className="grid grid-cols-[1fr_auto] items-center gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {r.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">{r.trip}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-medium tabular-nums">
                {r.value}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium",
                  toneClass[r.tone],
                )}
              >
                {r.status}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
