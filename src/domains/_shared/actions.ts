"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/integrations/supabase/server"

export async function logout(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}

export async function logoutWithReason(reason: "no_agency"): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect(`/login?reason=${reason}`)
}
