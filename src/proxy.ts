import { type NextRequest, NextResponse } from "next/server"
import {
  rejectUntrustedOrigin,
  updateSession,
  withSecurityHeaders,
} from "@/integrations/supabase/middleware"

const STATIC_METADATA_PATHS = new Set([
  "/favicon.ico",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sitemap.xml",
])

function isStaticPath(pathname: string): boolean {
  return (
    pathname.startsWith("/_next/") ||
    STATIC_METADATA_PATHS.has(pathname) ||
    /\.(?:avif|css|eot|gif|ico|jpe?g|map|mjs|otf|png|svg|ttf|webp|woff2?)$/.test(pathname)
  )
}

export async function proxy(request: NextRequest) {
  const originRejection = rejectUntrustedOrigin(request)
  if (originRejection) return originRejection

  if (isStaticPath(request.nextUrl.pathname)) {
    return withSecurityHeaders(NextResponse.next())
  }

  return await updateSession(request)
}

export const config = {
  matcher: ["/:path*"],
}
