"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { getAuthErrorMessage } from "@/lib/auth-errors"
import { generateSlug } from "@/lib/slug"

type ActionState = { error?: string } | null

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

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  })

  if (!parsed.success) {
    return { error: "Email ou senha invalidos." }
  }

  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { error: getAuthErrorMessage(error) }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function signup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    agencyName: formData.get("agencyName"),
  })

  if (!parsed.success) {
    return { error: "Dados invalidos. Verifique os campos e tente novamente." }
  }

  const supabase = await createClient()

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { error: getAuthErrorMessage(error) }
  }

  if (data.user) {
    const slug = generateSlug(parsed.data.agencyName)

    const { error: rpcError } = await supabase.rpc("create_agency_for_user", {
      p_agency_name: parsed.data.agencyName,
      p_agency_slug: slug,
      p_full_name: parsed.data.fullName,
    })

    if (rpcError) {
      return { error: "Nao foi possivel criar a agencia. Tente novamente." }
    }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}
