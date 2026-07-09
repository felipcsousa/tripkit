"use client"

import { Suspense, useState, useActionState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  MarketingHeader,
  MarketingFooter,
  BrandMark,
} from "@/components/marketing"
import { login, signup } from "./actions"
import { cn } from "@/lib/utils"

type Mode = "login" | "signup"
type AuthValues = { email?: string; fullName?: string; agencyName?: string }
type ActionState = { error?: string; values?: AuthValues } | null

const inputClassName =
  "flex min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

function AuthForm({ mode }: { mode: Mode }) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    mode === "login" ? login : signup,
    null,
  )
  const v = state?.values

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
      {mode === "signup" && (
        <div className="space-y-2">
          <label htmlFor="fullName" className="text-sm font-medium">
            Nome completo
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            defaultValue={v?.fullName ?? ""}
            placeholder="Seu nome"
            className={inputClassName}
            autoComplete="name"
          />
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          defaultValue={v?.email ?? ""}
          placeholder="seu@email.com"
          className={inputClassName}
          autoComplete="email"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          placeholder="Sua senha"
          minLength={6}
          className={inputClassName}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
      </div>
      {mode === "signup" && (
        <div className="space-y-2">
          <label htmlFor="agencyName" className="text-sm font-medium">
            Nome da agência
          </label>
          <input
            id="agencyName"
            name="agencyName"
            type="text"
            required
            defaultValue={v?.agencyName ?? ""}
            placeholder="Ex: Viagens Brasil"
            className={inputClassName}
            autoComplete="organization"
          />
        </div>
      )}
      <Button type="submit" className="min-h-11 w-full" disabled={isPending}>
        {isPending
          ? "Carregando…"
          : mode === "login"
            ? "Entrar"
            : "Criar conta e montar o form"}
      </Button>
    </form>
  )
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <MarketingHeader active="auth" />
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Brand panel — desk continuity from marketing */}
        <aside className="relative hidden overflow-hidden bg-foreground text-background lg:flex lg:w-[42%] lg:flex-col lg:justify-between lg:px-10 lg:py-12 xl:px-14">
          <BrandMark onDark />
          <div className="max-w-md">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-background/45">
              TripKit
            </p>
            <p className="mt-5 font-display text-[clamp(2rem,3.5vw,2.75rem)] font-normal leading-[1.1] tracking-[-0.02em] text-balance">
              Monte o form hoje.
              <br />
              <span className="italic text-background/55">
                Cobre a parcela amanhã.
              </span>
            </p>
            <p className="mt-6 max-w-[36ch] text-sm leading-relaxed text-background/60 text-pretty">
              Cada interessado no pipeline. Cada real com vencimento. Sem
              planilha no meio.
            </p>
          </div>
          <p className="font-mono text-[11px] tabular-nums text-background/40">
            Sem cartão para começar · PT-BR
          </p>
        </aside>

        <div className="flex flex-1 flex-col justify-center px-4 py-10 md:px-8 md:py-12">
          {/* Mobile brand continuity (desktop uses ink aside) */}
          <div className="mx-auto mb-8 w-full max-w-md border-b border-border-hairline pb-6 lg:hidden">
            <p className="font-display text-xl font-normal leading-snug tracking-tight text-foreground">
              Monte o form hoje.{" "}
              <span className="italic text-muted-foreground">
                Cobre a parcela amanhã.
              </span>
            </p>
          </div>
          <div className="flex justify-center">
            <Suspense
              fallback={
                <div
                  className="h-80 w-full max-w-md animate-pulse rounded-xl border border-border-hairline bg-muted/40"
                  aria-hidden
                />
              }
            >
              <LoginCard />
            </Suspense>
          </div>
        </div>
      </div>
      <div className="lg:hidden">
        <MarketingFooter />
      </div>
    </div>
  )
}

function LoginCard() {
  const searchParams = useSearchParams()
  const reason = searchParams.get("reason")
  const modeParam = searchParams.get("mode")
  const initialMode: Mode = modeParam === "signup" ? "signup" : "login"
  const [mode, setMode] = useState<Mode>(initialMode)

  return (
    <div className="w-full max-w-md">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground md:text-[2rem]">
          {mode === "login" ? "Entrar no TripKit" : "Criar conta"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
          {mode === "login"
            ? "Acesse a mesa da sua agência: pipeline, vagas e recebíveis."
            : "Sem cartão. Em cerca de 10 minutos você publica o link com a marca da agência."}
        </p>
      </header>

      <div className="space-y-5 rounded-xl border border-border-hairline bg-card px-6 py-8 md:px-8">
        {reason === "no_agency" && (
          <div
            data-testid="login-reason-banner"
            role="status"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            Sua conta não está vinculada a nenhuma agência. Entre em contato com
            o suporte.
          </div>
        )}
        <AuthForm key={mode} mode={mode} />
        <p className="text-center text-sm text-muted-foreground">
          {mode === "login" ? (
            <>
              Não tem conta?{" "}
              <button
                type="button"
                onClick={() => setMode("signup")}
                className="rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Criar conta
              </button>
            </>
          ) : (
            <>
              Já tem conta?{" "}
              <button
                type="button"
                onClick={() => setMode("login")}
                className="rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Entrar
              </button>
            </>
          )}
        </p>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Link
          href="/"
          className={cn("underline-offset-4 hover:underline hover:text-foreground")}
        >
          Voltar ao início
        </Link>
      </p>
    </div>
  )
}
