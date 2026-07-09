import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AnonymousHome } from "@/views/landing/anonymous-home"
import { getMaybeUser } from "@/domains/_shared/get-maybe-user"

export const metadata: Metadata = {
  title: "TripKit — Pare de fechar grupo na planilha",
  description:
    "Formulário com a sua marca, pipeline de interessados e recebíveis com vencimento. Para agências de viagens em grupo. Sem cartão para começar.",
}

export default async function Home() {
  const user = await getMaybeUser()
  if (user) redirect("/dashboard")
  return <AnonymousHome />
}