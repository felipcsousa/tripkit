import { type NextRequest, NextResponse } from "next/server"
import {
  rejectUntrustedOrigin,
  updateSession,
  withSecurityHeaders,
} from "@/integrations/supabase/middleware"

function isStaticPath(pathname: string): boolean {
  return (
    pathname.startsWith("/_next/static") ||
    pathname.startsWith("/_next/image") ||
    pathname === "/favicon.ico" ||
    /\.(?:svg|png|jpg|jpeg|gif|webp)$/.test(pathname)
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
