import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AnonymousHome } from "@/views/landing/anonymous-home"
import { getMaybeUser } from "@/domains/_shared/get-maybe-user"

export const metadata: Metadata = {
  title: "TripKit — Da captação ao recebimento, sem planilha",
  description:
    "Formulário público com a sua marca, pipeline de interessados e controle de recebíveis para agências de viagem.",
}

export default async function Home() {
  const user = await getMaybeUser()
  if (user) redirect("/dashboard")
  return <AnonymousHome />
}