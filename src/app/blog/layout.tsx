import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

const origin = process.env.NEXT_PUBLIC_APP_ORIGIN || "https://tripkit.com.br";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
};

function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <span className="text-[13px] font-bold leading-none">T</span>
      </span>
      <span className="text-[15px] font-semibold tracking-tight">TripKit</span>
    </Link>
  );
}

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Blog Nav Header */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-6">
            <BrandMark />
            <span className="h-4 w-px bg-border-subtle" />
            <Link
              href="/blog"
              className="text-sm font-medium text-foreground hover:text-muted-foreground transition-colors"
            >
              Blog
            </Link>
          </div>
          <nav className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "hidden sm:inline-flex"
              )}
            >
              Entrar
            </Link>
            <Link
              href="/login"
              className={cn(buttonVariants({ size: "sm" }), "min-h-10")}
            >
              Criar conta grátis
              <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">{children}</div>

      {/* Blog Footer */}
      <footer className="border-t border-border-subtle bg-card/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground md:flex-row md:px-8">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="text-[13px]">· Operação de viagens sem planilhas.</span>
          </div>
          <p className="text-xs">
            © {new Date().getFullYear()} TripKit. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
