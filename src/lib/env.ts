import { z } from "zod"

/**
 * Typed view of the public Supabase environment.
 *
 * The values are read at the first access (typically at module load)
 * and cached for the lifetime of the process. A bad configuration
 * throws IMMEDIATELY so the server boot / build fails with a clear
 * message instead of letting `undefined` flow into the Supabase
 * client and surface later as a confusing network error.
 *
 * The error message names the failing field(s) and points at
 * `.env.example`, so a fresh checkout knows what to do.
 *
 * No secrets are read here — only `NEXT_PUBLIC_*` variables that are
 * safe to ship to the browser.
 */

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string({ error: "NEXT_PUBLIC_SUPABASE_URL is required and must be a valid URL." })
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL.")
    .max(2048, "NEXT_PUBLIC_SUPABASE_URL is too long."),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string({
      error: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required.",
    })
    .min(10, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a non-empty publishable key.")
    .max(4096, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is too long."),
})

export type SupabaseEnv = z.infer<typeof envSchema>

function parse(): SupabaseEnv {
  const result = envSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  })
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n")
    throw new Error(
      `[env] Invalid public Supabase configuration.\n${issues}\n` +
        `Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local ` +
        `(see .env.example for the expected format).`
    )
  }
  return Object.freeze(result.data) as SupabaseEnv
}

let cache: SupabaseEnv | null = null

function read(): SupabaseEnv {
  if (!cache) cache = parse()
  return cache
}

/**
 * Internal: test-only affordance to force re-validation. Production
 * code should never need to call this — the cache lives for the
 * lifetime of the process, which is the correct semantics for a
 * boot-time config check.
 */
export function _resetEnvCacheForTests(): void {
  cache = null
}

/**
 * Public typed env. Use `env.NEXT_PUBLIC_SUPABASE_URL` and
 * `env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` instead of touching
 * `process.env` directly. The first read parses + validates; every
 * subsequent read returns the cached value.
 */
export const env: Readonly<SupabaseEnv> = {
  get NEXT_PUBLIC_SUPABASE_URL(): string {
    return read().NEXT_PUBLIC_SUPABASE_URL
  },
  get NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY(): string {
    return read().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  },
}
