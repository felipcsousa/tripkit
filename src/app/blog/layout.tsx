import type { Metadata } from "next"
import {
  MarketingHeader,
  MarketingFooter,
} from "@/components/marketing"

const origin = process.env.NEXT_PUBLIC_APP_ORIGIN || "https://tripkit.com.br"

export const metadata: Metadata = {
  metadataBase: new URL(origin),
}

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <MarketingHeader active="blog" />
      <div className="flex flex-1 flex-col">{children}</div>
      <MarketingFooter tagline="Operação de viagens sem planilhas." />
    </div>
  )
}
