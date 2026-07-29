import "server-only"
import { headers } from "next/headers"

/**
 * Rate limit (H8).
 *
 * Shared production backend = **Cloudflare free** at the edge
 * (WAF / Rate limiting rules on /login*, /f/*, Server Action POSTs).
 * No Redis/Upstash.
 *
 * App contract (AGENTS.md fail-closed):
 * - The global proxy gate authenticates production traffic from Cloudflare
 *   with `X-Origin-Verify` before this module runs.
 * - Accepted production requests without `CF-Ray` are still DENIED here:
 *   the shared Cloudflare rate-limit control was bypassed or is misconfigured.
 * - `CF-Ray` / `CF-Connecting-IP` are trusted only after the origin gate,
 *   and receive a second in-process limit (per instance).
 * - Development/test: in-memory only (no Cloudflare required).
 *
 * public_form also buckets by CF-Connecting-IP when CF-Ray is present
 * (bots rotating emails). Never trust raw X-Forwarded-For alone.
 */

export type RateLimitPreset = "public_form" | "auth_login" | "auth_signup"

export type RateLimitDecision = {
  allowed: boolean
  retryAfterMs?: number
  remaining?: number
}

type PresetConfig = {
  max: number
  windowMs: number
}

const PRESETS: Record<RateLimitPreset, PresetConfig> = {
  public_form: { max: 5, windowMs: 60_000 },
  auth_login: { max: 10, windowMs: 60_000 },
  auth_signup: { max: 5, windowMs: 60_000 * 10 },
}

const PUBLIC_FORM_IP: PresetConfig = { max: 30, windowMs: 60_000 }

type Bucket = { count: number; resetAt: number }

export type RateLimitOptions = {
  preset: RateLimitPreset
  key: string
  alsoLimitByIp?: boolean
  now?: () => number
  /** Test-only: force production branch. */
  envOverride?: "production" | "development" | "test"
  /**
   * Test-only request header view. Production reads next/headers.
   * Pass `{ cfRay: null }` to simulate origin bypass.
   * Pass `{ cfRay: "1", cfConnectingIp: "1.2.3.4" }` to simulate CF.
   */
  requestHeaders?: {
    cfRay: string | null
    cfConnectingIp?: string | null
  }
  /** Test-only backend seam. */
  backend?: RateLimitBackend
}

export type RateLimitBackend = {
  hit(args: {
    bucketId: string
    now: number
    windowMs: number
  }):
    | { ok: true; count: number; resetAt: number }
    | { ok: false }
    | Promise<{ ok: true; count: number; resetAt: number } | { ok: false }>
}

const memoryBuckets = new Map<string, Bucket>()

function memoryHit(args: {
  bucketId: string
  now: number
  windowMs: number
}): { ok: true; count: number; resetAt: number } {
  const existing = memoryBuckets.get(args.bucketId)
  if (!existing || existing.resetAt <= args.now) {
    const resetAt = args.now + args.windowMs
    memoryBuckets.set(args.bucketId, { count: 1, resetAt })
    return { ok: true, count: 1, resetAt }
  }
  existing.count += 1
  return { ok: true, count: existing.count, resetAt: existing.resetAt }
}

export function _resetRateLimitStateForTests(): void {
  memoryBuckets.clear()
}

function isProduction(opts: RateLimitOptions): boolean {
  return (opts.envOverride ?? process.env.NODE_ENV) === "production"
}

type CfHeaders = { cfRay: string | null; cfConnectingIp: string | null }

async function readCfHeaders(opts: RateLimitOptions): Promise<CfHeaders> {
  if (opts.requestHeaders) {
    return {
      cfRay: opts.requestHeaders.cfRay,
      cfConnectingIp: opts.requestHeaders.cfConnectingIp ?? null,
    }
  }
  try {
    const h = await headers()
    return {
      cfRay: h.get("cf-ray"),
      cfConnectingIp: h.get("cf-connecting-ip"),
    }
  } catch {
    return { cfRay: null, cfConnectingIp: null }
  }
}

/**
 * Trusted client IP only when Cloudflare stamped the request (CF-Ray).
 * Returns null if not behind CF or IP missing/oversized.
 */
export function trustedIpFromCf(h: CfHeaders): string | null {
  if (!h.cfRay) return null
  const ip = h.cfConnectingIp?.trim()
  if (!ip || ip.length > 64) return null
  return ip
}

function decide(
  result: { count: number; resetAt: number },
  max: number,
  now: number,
): RateLimitDecision {
  if (result.count > max) {
    return { allowed: false, retryAfterMs: Math.max(0, result.resetAt - now) }
  }
  return { allowed: true, remaining: max - result.count }
}

export async function checkRateLimit(
  options: RateLimitOptions,
): Promise<RateLimitDecision> {
  const preset = PRESETS[options.preset]
  const now = (options.now ?? Date.now)()
  const cf = await readCfHeaders(options)

  // The proxy has already authenticated production traffic from Cloudflare.
  // Refuse a request that lacks CF-Ray anyway: it did not traverse the
  // Cloudflare rate-limit control or that control is misconfigured.
  if (isProduction(options) && !options.backend && !cf.cfRay) {
    return { allowed: false, retryAfterMs: preset.windowMs }
  }

  const hit = async (bucketId: string, windowMs: number) => {
    if (options.backend) {
      return options.backend.hit({ bucketId, now, windowMs })
    }
    return memoryHit({ bucketId, now, windowMs })
  }

  const primary = await hit(`${options.preset}:${options.key}`, preset.windowMs)
  if (!primary.ok) {
    return { allowed: false, retryAfterMs: preset.windowMs }
  }
  const primaryDecision = decide(primary, preset.max, now)
  if (!primaryDecision.allowed) return primaryDecision

  const alsoIp = options.alsoLimitByIp ?? options.preset === "public_form"
  if (!alsoIp) return primaryDecision

  const ip = trustedIpFromCf(cf)
  if (!ip) return primaryDecision

  const ipHit = await hit(`public_form_ip:${ip}`, PUBLIC_FORM_IP.windowMs)
  if (!ipHit.ok) {
    return { allowed: false, retryAfterMs: PUBLIC_FORM_IP.windowMs }
  }
  const ipDecision = decide(ipHit, PUBLIC_FORM_IP.max, now)
  if (!ipDecision.allowed) return ipDecision

  return primaryDecision
}
