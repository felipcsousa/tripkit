import Link from "next/link"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Viagem não encontrada</h1>
      <p className="mt-2 text-sm text-muted-foreground">Esta viagem não está disponível ou o link está incorreto.</p>
      <Link href="/" className="mt-4 inline-block text-sm text-primary hover:underline">Voltar para o início</Link>
    </div>
  )
}
