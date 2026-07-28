import "server-only"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { env } from "@/lib/env"
import type { Database } from "./types"

let client: SupabaseClient<Database> | null = null

function getClient(): SupabaseClient<Database> {
  if (!client) {
    const url = env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) {
      throw new Error("Supabase service-role configuration is missing.")
    }
    client = createClient<Database>(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }
  return client
}

const lazyClient = new Proxy({} as SupabaseClient<Database>, {
  get(_target, property) {
    const value = Reflect.get(getClient(), property)
    return typeof value === "function" ? value.bind(getClient()) : value
  },
})

export function createServiceRoleClient(): SupabaseClient<Database> {
  return lazyClient
}
