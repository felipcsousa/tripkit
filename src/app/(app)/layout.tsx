import { Sidebar } from "@/components/layouts/sidebar"
import { createClient } from "@/integrations/supabase/server"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let userName: string | undefined
  let agencyName: string | undefined
  let userInitials: string | undefined

  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()

  if (data?.claims) {
    const userId = data.claims.sub as string

    const [profileResult, membershipResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .single(),
      supabase
        .from("agency_members")
        .select("agency_id, agencies(name)")
        .eq("user_id", userId)
        .limit(1)
        .single(),
    ])

    const profile = profileResult.data
    const membership = membershipResult.data

    if (profile?.full_name) {
      userName = profile.full_name
      const parts = profile.full_name.trim().split(/\s+/)
      if (parts.length >= 2) {
        userInitials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      } else {
        userInitials = parts[0][0].toUpperCase()
      }
    }

    if (membership) {
      const agencies = membership.agencies as unknown as { name: string }[] | { name: string } | null
      const agencyNameFromDb = Array.isArray(agencies) ? agencies[0]?.name : agencies?.name
      if (agencyNameFromDb) {
        agencyName = agencyNameFromDb
      }
    }
  }

  return (
    <>
      <Sidebar userName={userName} agencyName={agencyName} userInitials={userInitials} />
      <main className="flex-1 md:ml-64">
        <div className="mx-auto max-w-7xl p-4 pt-18 md:p-6 md:pt-6">
          {children}
        </div>
      </main>
    </>
  )
}
