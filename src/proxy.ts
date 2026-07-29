import { type NextRequest, NextResponse } from "next/server"
import {
  rejectUntrustedOrigin,
  updateSession,
  withSecurityHeaders,
} from "@/integrations/supabase/middleware"

const STATIC_PATHS = new Set([
  "/favicon.ico",
  "/file.svg",
  "/globe.svg",
  "/manifest.webmanifest",
  "/next.svg",
  "/robots.txt",
  "/sitemap.xml",
  "/vercel.svg",
  "/window.svg",
])

function isStaticPath(pathname: string): boolean {
  return pathname.startsWith("/_next/") || STATIC_PATHS.has(pathname)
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
