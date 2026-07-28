"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createHash } from "node:crypto"
import { z } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { getAuthErrorMessage } from "@/lib/auth-errors"
import { generateSlug } from "@/lib/slug"
import { checkRateLimit } from "@/domains/_shared/rate-limit"

type AuthValues = { email?: string; fullName?: string; agencyName?: string }
type ActionState = { error?: string; values?: AuthValues } | null

const loginSchema = z.object({
  email: z.string().max(255).email(),
  password: z.string().max(255),
})

const signupSchema = z.object({
  email: z.string().max(255).email(),
  password: z.string().min(6).max(255),
  fullName: z.string().max(200).min(1),
  agencyName: z.string().max(200).min(1),
})

function safeFormValue(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v : ""
}

/**
 * Stable short hash of an email for log correlation. Keeps the same
 * identity across log lines (so you can grep a single user's session)
 * without leaking the raw PII into log aggregators.
 */
function emailFingerprint(email: string): string {
  return createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 12)
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = safeFormValue(formData.get("email"))
  const values: AuthValues = { email }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  })

  if (!parsed.success) {
    return { error: "Email ou senha inválidos.", values }
  }

  // H8 fail-closed rate limit. Buckets by lowercased email so a
  // credential-stuffing burst against one account gets cut off
  // without affecting other tenants.
  const loginRl = await checkRateLimit({
    preset: "auth_login",
    key: parsed.data.email.toLowerCase(),
  })
  if (!loginRl.allowed) {
    return {
      error: getAuthErrorMessage({ code: "over_request_rate_limit" }),
      values,
    }
  }

  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { error: getAuthErrorMessage(error), values }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function signup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = safeFormValue(formData.get("email"))
  const fullName = safeFormValue(formData.get("fullName"))
  const agencyName = safeFormValue(formData.get("agencyName"))
  const values: AuthValues = { email, fullName, agencyName }

  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    agencyName: formData.get("agencyName"),
  })

  if (!parsed.success) {
    return { error: "Dados inválidos. Verifique os campos e tente novamente.", values }
  }

  // H8 fail-closed rate limit. Buckets by lowercased email so an
  // attacker cannot mass-create accounts from one source. Distinct
  // preset from login so a stolen-credential attempt and a fresh
  // signup flood do not share a counter.
  const signupRl = await checkRateLimit({
    preset: "auth_signup",
    key: parsed.data.email.toLowerCase(),
  })
  if (!signupRl.allowed) {
    return {
      error: getAuthErrorMessage({ code: "over_request_rate_limit" }),
      values,
    }
  }

  const supabase = await createClient()

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { error: getAuthErrorMessage(error), values }
  }

  const fingerprint = emailFingerprint(parsed.data.email)

  if (data.user) {
    const slug = generateSlug(parsed.data.agencyName)

    const { error: rpcError } = await supabase.rpc("create_agency_for_user", {
      p_agency_name: parsed.data.agencyName,
      p_agency_slug: slug,
      p_full_name: parsed.data.fullName,
    })

    if (rpcError) {
      console.error("create_agency_for_user failed", {
        emailFp: fingerprint,
        code: rpcError.code,
      })
      return { error: "Não foi possível criar a agência. Tente novamente.", values }
    }
  } else {
    console.error("signUp returned no user (auto-confirm expected to be ON)", {
      emailFp: fingerprint,
    })
    return {
      error: "Conta criada, mas houve um problema. Faça login e tente novamente.",
      values,
    }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}
