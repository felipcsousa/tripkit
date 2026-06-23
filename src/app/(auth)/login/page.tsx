"use client"

import { Suspense, useState, useActionState } from "react"
import { useSearchParams } from "next/navigation"
import { Briefcase } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { login, signup } from "./actions"

type Mode = "login" | "signup"
type AuthValues = { email?: string; fullName?: string; agencyName?: string }
type ActionState = { error?: string; values?: AuthValues } | null

const inputClassName =
  "flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

function AuthForm({ mode }: { mode: Mode }) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    mode === "login" ? login : signup,
    null
  )
  const v = state?.values

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <p className="text-sm text-destructive">{state.error}</p>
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
        />
      </div>
      {mode === "signup" && (
        <div className="space-y-2">
          <label htmlFor="agencyName" className="text-sm font-medium">
            Nome da agencia
          </label>
          <input
            id="agencyName"
            name="agencyName"
            type="text"
            required
            defaultValue={v?.agencyName ?? ""}
            placeholder="Ex: Viagens Brasil"
            className={inputClassName}
          />
        </div>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Carregando..." : mode === "login" ? "Entrar" : "Criar conta"}
      </Button>
    </form>
  )
}

export default function LoginPage() {
  return (
    <div className="flex min-h-full flex-1 items-center justify-center">
      <Suspense fallback={null}>
        <LoginCard />
      </Suspense>
    </div>
  )
}

function LoginCard() {
  const [mode, setMode] = useState<Mode>("login")
  const searchParams = useSearchParams()
  const reason = searchParams.get("reason")

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <div className="flex items-center gap-2">
          <Briefcase className="size-5" />
          <CardTitle>TripKit</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {reason === "no_agency" && (
          <div
            data-testid="login-reason-banner"
            role="status"
            className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            Sua conta não está vinculada a nenhuma agência. Entre em contato com o suporte.
          </div>
        )}
        <AuthForm mode={mode} />
        <button
          type="button"
          onClick={() => setMode(mode === "login" ? "signup" : "login")}
          className="text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm"
        >
          {mode === "login"
            ? "Não tem conta? Criar conta"
            : "Já tem conta? Entrar"}
        </button>
      </CardContent>
    </Card>
  )
}
