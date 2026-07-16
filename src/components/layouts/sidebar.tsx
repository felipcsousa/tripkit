"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  Wallet,
  Contact,
  Building2,
  LogOut,
  ChevronsUpDown,
  MessageSquareText,
} from "lucide-react"

import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { logout } from "@/domains/_shared/actions"

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trips", label: "Viagens", icon: Users },
  { href: "/travelers", label: "Clientes", icon: Contact },
  { href: "/receivables", label: "Recebíveis", icon: Wallet },
  // Same primary entry as mobile bottom-nav so "Agência" is not a surprise
  // on small screens (settings also remains in the account menu).
  { href: "/settings/agency", label: "Agência", icon: Building2 },
]

interface SidebarProps {
  userName?: string
  agencyName?: string
  userInitials?: string
}

export function Sidebar({ userName, agencyName, userInitials }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-border bg-background md:flex">
      <Link
        href="/dashboard"
        className="flex h-[72px] items-center gap-2.5 px-6"
        aria-label="TripKit — ir para o dashboard"
      >
        <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <span className="text-[13px] font-bold leading-none">T</span>
        </div>
        <span className="text-[15px] font-semibold tracking-tight text-foreground">TripKit</span>
      </Link>

      <nav className="flex-1 space-y-0.5 p-3">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-primary" />
              )}
              <item.icon className="size-[17px] stroke-[1.75]" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="p-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Menu da conta"
            className="group/user flex w-full items-center gap-2.5 rounded-md p-2 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar size="sm">
              <AvatarFallback>{userInitials ?? "U"}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <span className="truncate text-[13px] font-medium text-foreground">
                {userName ?? "Usuário"}
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {agencyName ?? "TripKit"}
              </span>
            </div>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground/60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm">{userName ?? "Usuário"}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {agencyName ?? "TripKit"}
                  </span>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Link
                href="/settings/agency"
                className="flex w-full items-center gap-2 text-[13px]"
              >
                <Building2 className="size-3.5" />
                Agência
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Link
                href="/settings/messages"
                className="flex w-full items-center gap-2 text-[13px]"
              >
                <MessageSquareText className="size-3.5" />
                Mensagens
              </Link>
            </DropdownMenuItem>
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
    </aside>
  )
}
