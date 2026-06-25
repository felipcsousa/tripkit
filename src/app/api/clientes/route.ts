import { NextResponse } from "next/server"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { loadCustomersDirectory, customerPageOptionsSchema } from "@/domains/travelers/server"

export async function GET(req: Request) {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const url = new URL(req.url)
  const offsetRaw = url.searchParams.get("offset")
  const pageSizeRaw = url.searchParams.get("pageSize")
  const parsed = customerPageOptionsSchema.safeParse({
    search: url.searchParams.get("search") ?? undefined,
    offset: offsetRaw ? Number(offsetRaw) : undefined,
    pageSize: pageSizeRaw ? Number(pageSizeRaw) : undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_options" }, { status: 400 })
  }

  const result = await loadCustomersDirectory({ agencyId, options: parsed.data })
  return NextResponse.json(result)
}
