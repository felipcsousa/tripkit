import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"
import { env } from "@/lib/env"

/**
 * Conservative Content-Security-Policy that works for Next.js 16,
 * Tailwind 4, shadcn/ui, and Supabase (HTTPS + WSS) without breaking
 * the public form route or local dev mode.
 *
 * Notes:
 * - `unsafe-inline` on script-src is required by Next.js for SSR
 *   hydration and by the dev server's HMR runtime. The CSP is
 *   intentionally less strict than the spec's "no inline" ideal
 *   because we have no nonce wiring; the goal here is defense in
 *   depth, not a hard lock.
 * - `unsafe-eval` is required for Next dev HMR. We accept the
 *   trade-off; the same CSP is shipped to production (no
 *   environment branching) so the surface is predictable.
 * - `frame-ancestors 'none'` supersedes the legacy `X-Frame-Options`
 *   header for modern browsers - we ship both for compatibility.
 * - `connect-src` includes BOTH the configured `NEXT_PUBLIC_SUPABASE_URL`
 *   origin AND its `ws(s)://` equivalent, so a local dev Supabase
 *   (`http://127.0.0.1:54321`) or a self-hosted Supabase on a
 *   custom domain still works. The `*.supabase.co` wildcard stays
 *   as a safety net for the hosted case and Supabase CDN assets.
 */

interface SupabaseOrigins {
  httpOrigin: string
  wsOrigin: string
}

let cachedOrigins: SupabaseOrigins | null = null

function supabaseOrigins(): SupabaseOrigins {
  if (cachedOrigins) return cachedOrigins
  // `env` already validated that NEXT_PUBLIC_SUPABASE_URL is a URL,
  // so this parse cannot fail in production.
  const u = new URL(env.NEXT_PUBLIC_SUPABASE_URL)
  const wsScheme = u.protocol === "https:" ? "wss:" : "ws:"
  const httpScheme = u.protocol === "https:" ? "https:" : "http:"
  // Reconstruct to keep any non-default port (`http://host:54321`).
  cachedOrigins = {
    httpOrigin: `${httpScheme}//${u.host}`,
    wsOrigin: `${wsScheme}//${u.host}`,
  }
  return cachedOrigins
}

function buildCsp(): string {
  const { httpOrigin, wsOrigin } = supabaseOrigins()
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://use.typekit.net",
    "img-src 'self' data: https:",
    "font-src 'self' data: https://use.typekit.net",
    // Configured origin (works for local dev + self-hosted) PLUS the
    // hosted Supabase wildcard (covers the hosted project + storage
    // CDN if the configured origin is the same). Order matters only
    // for readability; the browser matches any token.
    `connect-src 'self' ${httpOrigin} ${wsOrigin} https://*.supabase.co wss://*.supabase.co`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ")
}

function withSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("Content-Security-Policy", buildCsp())
  response.headers.set("X-Frame-Options", "DENY")
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  )
  return response
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const { pathname } = request.nextUrl
  if (pathname.startsWith("/f/")) {
    return withSecurityHeaders(supabaseResponse)
  }

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          )
        },
      },
    }
  )

  const { data } = await supabase.auth.getClaims()

  const isAuthRoute = pathname.startsWith("/login")

  if (!data?.claims && !isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return withSecurityHeaders(NextResponse.redirect(url))
  }

  if (data?.claims && isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    return withSecurityHeaders(NextResponse.redirect(url))
  }

  return withSecurityHeaders(supabaseResponse)
}
