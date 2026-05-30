"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Briefcase,
  LayoutDashboard,
  Users,
  UserCircle,
  DollarSign,
  Settings,
  Menu,
  LogOut,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { logout } from "@/app/(app)/actions"

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/grupos", label: "Grupos", icon: Users },
  { href: "/clientes", label: "Clientes", icon: UserCircle },
  { href: "/recebimentos", label: "Recebimentos", icon: DollarSign },
  { href: "/configuracoes", label: "Configuracoes", icon: Settings },
]

interface SidebarProps {
  userName?: string
  agencyName?: string
  userInitials?: string
}

function NavContent({ onLinkClick, userName, agencyName, userInitials }: SidebarProps & { onLinkClick?: () => void }) {
  const pathname = usePathname()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 px-4">
        <Briefcase className="size-5" />
        <span className="text-base font-semibold tracking-tight">TripKit</span>
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 p-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onLinkClick}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <Separator />

      <div className="flex items-center gap-3 p-4">
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex items-center gap-3 outline-none rounded-md focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar size="sm">
              <AvatarFallback>{userInitials ?? "U"}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col items-start text-left">
              <span className="text-sm font-medium">{agencyName ?? "TripKit"}</span>
              {userName && (
                <span className="text-xs text-muted-foreground">{userName}</span>
              )}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span>{userName ?? "Usuario"}</span>
                <span className="text-xs text-muted-foreground">{agencyName ?? "TripKit"}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <form action={logout}>
                <button type="submit" className="flex w-full items-center gap-2 text-sm">
                  <LogOut className="size-4" />
                  Sair
                </button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export function Sidebar({ userName, agencyName, userInitials }: SidebarProps) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-background md:block">
        <NavContent userName={userName} agencyName={agencyName} userInitials={userInitials} />
      </aside>

      <div className="fixed top-0 left-0 right-0 z-20 flex h-14 items-center border-b bg-background px-4 md:hidden">
        <Sheet>
          <SheetTrigger
            render={
              <Button variant="ghost" size="icon" className="min-h-11 min-w-11 md:h-10 md:w-10">
                <Menu />
                <span className="sr-only">Abrir menu</span>
              </Button>
            }
          />
          <SheetContent side="left" className="w-64 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Menu de navegacao</SheetTitle>
            </SheetHeader>
            <NavContent userName={userName} agencyName={agencyName} userInitials={userInitials} />
          </SheetContent>
        </Sheet>
        <div className="flex items-center gap-2 pl-2">
          <Briefcase className="size-4" />
          <span className="text-sm font-semibold">TripKit</span>
        </div>
      </div>
    </>
  )
}
