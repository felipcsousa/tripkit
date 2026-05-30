"use client"

import { useState, useActionState } from "react"
import { Briefcase } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { login, signup } from "./actions"

type Mode = "login" | "signup"
type ActionState = { error?: string } | null

const inputClassName =
  "flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

function AuthForm({ mode }: { mode: Mode }) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    mode === "login" ? login : signup,
    null
  )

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
  const [mode, setMode] = useState<Mode>("login")

  return (
    <div className="flex min-h-full flex-1 items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="flex items-center gap-2">
            <Briefcase className="size-5" />
            <CardTitle>TripKit</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <AuthForm mode={mode} />
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {mode === "login"
              ? "Nao tem conta? Criar conta"
              : "Ja tem conta? Entrar"}
          </button>
        </CardContent>
      </Card>
    </div>
  )
}
