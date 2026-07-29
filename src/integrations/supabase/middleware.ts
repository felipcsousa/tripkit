import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { env } from "@/lib/env"

const CF_ORIGIN_SECRET = process.env.CF_ORIGIN_SECRET
const IS_PRODUCTION = process.env.NODE_ENV === "production"
const CF_ORIGIN_SECRET_HEADER = "x-origin-verify"

function constantTimeEqual(actual: string, expected: string): boolean {
  const maxLength = Math.max(actual.length, expected.length)
  let difference = actual.length ^ expected.length

  for (let index = 0; index < maxLength; index += 1) {
    const actualCode = index < actual.length ? actual.charCodeAt(index) : 0
    const expectedCode = index < expected.length ? expected.charCodeAt(index) : 0
    difference |= actualCode ^ expectedCode
  }

  return difference === 0
}

function hasTrustedOrigin(request: NextRequest): boolean {
  if (!IS_PRODUCTION) return true
  if (!CF_ORIGIN_SECRET) return false

  const providedSecret = request.headers.get(CF_ORIGIN_SECRET_HEADER)
  return providedSecret !== null && constantTimeEqual(providedSecret, CF_ORIGIN_SECRET)
}

export function rejectUntrustedOrigin(request: NextRequest): NextResponse | null {
  if (hasTrustedOrigin(request)) return null
  return withSecurityHeaders(new NextResponse(null, { status: 403 }))
}

/**
 * Centralized security headers. Ordered, documented, and resolved at
 * request time so per-request env (e.g. CSP_EXTRA_ORIGINS) works without
 * a redeploy. Adding a new header is one entry in `SECURITY_HEADERS`.
 *
 * AGENTS.md: "Security headers assembled by hand instead of a typed
 * map + ordered loop."
 */
interface SecurityHeader {
  readonly name: string
  readonly value: string
  readonly docs: string
}

function csp(): string {
  const u = new URL(env.NEXT_PUBLIC_SUPABASE_URL)
  const wsScheme = u.protocol === "https:" ? "wss:" : "ws:"
  const httpScheme = u.protocol === "https:" ? "https:" : "http:"
  const httpOrigin = `${httpScheme}//${u.host}`
  const wsOrigin = `${wsScheme}//${u.host}`

  const extraOrigins = (process.env.CSP_EXTRA_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const extraStyleFonts = extraOrigins.length > 0 ? ` ${extraOrigins.join(" ")}` : ""

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    `style-src 'self' 'unsafe-inline' https://use.typekit.net${extraStyleFonts}`,
    "img-src 'self' data: https:",
    `font-src 'self' data: https://use.typekit.net${extraStyleFonts}`,
    `connect-src 'self' ${httpOrigin} ${wsOrigin} https://*.supabase.co wss://*.supabase.co`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ")
}

const SECURITY_HEADERS: ReadonlyArray<SecurityHeader> = [
  { name: "Content-Security-Policy", value: csp(), docs: "CSP — see csp() for details" },
  { name: "X-Frame-Options", value: "DENY", docs: "Legacy clickjacking guard, superseded by CSP frame-ancestors" },
  { name: "X-Content-Type-Options", value: "nosniff", docs: "Block MIME-type sniffing" },
  { name: "Referrer-Policy", value: "strict-origin-when-cross-origin", docs: "Limit referer leakage on cross-origin navigation" },
  { name: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()", docs: "Disable sensor APIs by default" },
  { name: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload", docs: "Force HTTPS for 2 years" },
]

export function withSecurityHeaders(response: NextResponse): NextResponse {
  for (const header of SECURITY_HEADERS) {
    response.headers.set(header.name, header.value)
  }
  return response
}

/**
 * Routes the middleware explicitly leaves unprotected. New public routes
 * (e.g. marketing pages) must be added here so the auth-guard short-circuits
 * before any Supabase round-trip.
 *
 *   `/`         — marketing landing; `app/page.tsx` redirects authenticated
 *                 users to `/dashboard` so the gate still works for them.
 *   `/f/[a]/[t]` — public trip interest form (consumed by travelers, no auth).
 *   `/blog`     — public blog index (SEO content, no auth required).
 *   `/blog/*`   — public blog post pages (covered by the `/blog/` prefix).
 *
 * Note: `/login` is NOT in this list. The auth guard owns `/login` so
 * authenticated visitors are bounced to `/dashboard` rather than seeing
 * the login form again.
 */
const PUBLIC_PREFIXES = ["/f/", "/blog/"] as const

function isPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/blog") return true
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

interface RefreshedSession {
  supabaseResponse: NextResponse
  claims: { sub?: string } | null
}

export async function refreshSession(request: NextRequest): Promise<RefreshedSession> {
  let supabaseResponse = NextResponse.next({ request })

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
  return { supabaseResponse, claims: data?.claims ?? null }
}

/**
 * Build a redirect response that preserves any Set-Cookie / sliding-
 * session headers from the refreshed supabaseResponse. Without this
 * merge, an authenticated user hitting /login (or any other redirect
 * path) would lose their refreshed session cookies on the redirect
 * response — silently shortening the session lifetime.
 */
function redirectPreservingCookies(
  supabaseResponse: NextResponse,
  request: NextRequest,
  pathname: string
): NextResponse {
  const location =
    pathname.startsWith("/login") ? "/dashboard" : "/login"
  // Use request.nextUrl as the base — Next.js middleware shims only
  // expose nextUrl on the request object, and tests typically construct
  // a stub request with the URL attached there rather than at the top
  // level. Clone nextUrl so the redirect can rewrite the path without
  // mutating the caller's URL.
  const target = request.nextUrl.clone()
  target.pathname = location
  target.search = ""
  target.hash = ""
  const redirect = NextResponse.redirect(target)
  for (const [name, value] of supabaseResponse.headers) {
    // Carry over only Set-Cookie headers — propagating e.g. Content-Type
    // or the original CSP would corrupt the redirect response.
    if (name.toLowerCase() === "set-cookie") {
      redirect.headers.append(name, value)
    }
  }
  return redirect
}

/**
 * Orchestrates the three middleware concerns in the order AGENTS.md
 * prescribes: domain-based routing → auth guard → security headers.
 *
 * `proxy.ts` (Next 16 entry point) delegates here. The function is
 * intentionally thin so each concern can be unit-tested in isolation.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const originRejection = rejectUntrustedOrigin(request)
  if (originRejection) return originRejection

  const { pathname } = request.nextUrl

  if (isPublicPath(pathname)) {
    return withSecurityHeaders(NextResponse.next({ request }))
  }

  const { supabaseResponse, claims } = await refreshSession(request)

  const needsRedirect =
    (pathname.startsWith("/login") && claims) ||
    (!claims && !pathname.startsWith("/login"))
  if (needsRedirect) {
    return withSecurityHeaders(redirectPreservingCookies(supabaseResponse, request, pathname))
  }

  return withSecurityHeaders(supabaseResponse)
}
