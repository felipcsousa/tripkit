import Link from "next/link"
import { Sidebar } from "@/components/layouts/sidebar"
import { BottomNavigation } from "@/components/layouts/bottom-navigation"
import { createClient } from "@/integrations/supabase/server"
import { Bell, LogOut } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { logout } from "@/app/(app)/actions"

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

      <header className="fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2" aria-label="TripKit">
          <div className="flex size-6 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
            <span className="text-[11px] font-bold leading-none">T</span>
          </div>
          <span className="text-[13px] font-semibold tracking-tight text-foreground">TripKit</span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Notificações"
          >
            <Bell className="size-[18px] stroke-[1.75]" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Conta"
            >
              <Avatar size="sm">
                <AvatarFallback>{userInitials ?? "U"}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm">{userName ?? "Usuario"}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {agencyName ?? "TripKit"}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <form action={logout} className="w-full">
                  <button type="submit" className="flex w-full items-center gap-2 text-[13px]">
                    <LogOut className="size-3.5" />
                    Sair da conta
                  </button>
                </form>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="flex-1 pb-20 md:ml-[248px] md:pb-0">
        <div className="mx-auto max-w-[1280px] px-4 pb-6 pt-4 md:px-8 md:py-8">
          {children}
        </div>
      </main>

      <BottomNavigation />
    </>
  )
}
