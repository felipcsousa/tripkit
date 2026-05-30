"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/integrations/supabase/server"
import { getAuthErrorMessage } from "@/lib/auth-errors"
import { generateSlug } from "@/lib/slug"

type ActionState = { error?: string } | null

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  })

  if (error) {
    return { error: getAuthErrorMessage(error) }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function signup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient()

  const email = formData.get("email") as string
  const password = formData.get("password") as string
  const fullName = formData.get("fullName") as string
  const agencyName = formData.get("agencyName") as string

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  })

  if (error) {
    return { error: getAuthErrorMessage(error) }
  }

  if (data.user) {
    const slug = generateSlug(agencyName)

    const { data: agency } = await supabase
      .from("agencies")
      .insert({ name: agencyName, slug })
      .select("id")
      .single()

    if (agency) {
      await supabase.from("agency_members").insert({
        agency_id: agency.id,
        user_id: data.user.id,
        role: "owner",
      })
    }

    await supabase.from("profiles").insert({
      id: data.user.id,
      full_name: fullName,
    })
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}
