"use client"

import { useState } from "react"
import Link from "next/link"
import { Search, ArrowRight } from "lucide-react"
import type { BlogPost } from "@/domains/blog"
import { cn } from "@/lib/utils"

const CATEGORIES = ["Todos", "Gestão", "Finanças", "Operações", "Vendas"] as const

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function BlogClientContainer({ posts }: { posts: BlogPost[] }) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos")

  const filteredPosts = posts.filter((post) => {
    const q = searchQuery.toLowerCase()
    const matchesSearch =
      post.title.toLowerCase().includes(q) ||
      post.description.toLowerCase().includes(q) ||
      post.targetKeyword.toLowerCase().includes(q)

    const matchesCategory =
      selectedCategory === "Todos" || post.category === selectedCategory

    return matchesSearch && matchesCategory
  })

  // Featured hero only on the unfiltered default list (latest post).
  // Filtered/search results stay a flat list so nothing is "promoted" by chance.
  const isDefaultBrowse =
    selectedCategory === "Todos" && searchQuery.trim() === ""
  const featured = isDefaultBrowse ? filteredPosts[0] : undefined
  const listPosts = isDefaultBrowse ? filteredPosts.slice(1) : filteredPosts

  return (
    <main className="flex-1 bg-background">
      {/* Editorial masthead */}
      <header className="border-b border-border-hairline">
        <div className="mx-auto max-w-6xl px-4 py-14 md:px-8 md:py-20">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            Blog · para quem opera grupo
          </p>
          <h1 className="mt-4 max-w-[14ch] font-display text-[clamp(2.75rem,6vw,4.5rem)] font-normal leading-[0.95] tracking-[-0.03em] text-foreground text-balance">
            Notas de operação
          </h1>
          <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
            Como captar, fechar e cobrar sem virar refém do WhatsApp e da
            planilha. Direto da mesa da agência.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-14">
        {/* Filters — toggle group, not WAI-ARIA tabs (no tabpanels) */}
        <div className="mb-12 flex flex-col gap-4 border-b border-border-hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label="Filtrar por categoria"
          >
            {CATEGORIES.map((category) => {
              const selected = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedCategory(category)}
                  className={cn(
                    "min-h-11 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-9",
                    selected
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {category}
                </button>
              )
            })}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              aria-label="Buscar artigos"
              placeholder="Buscar artigos…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-11 rounded-lg border border-border bg-background pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="border border-dashed border-border py-20 text-center">
            <p className="font-display text-xl font-normal text-foreground">
              Nada por aqui com esse filtro.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Limpe a busca ou escolha outra categoria.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("")
                setSelectedCategory("Todos")
              }}
              className="mt-6 min-h-11 rounded-lg border border-border bg-foreground px-5 text-sm font-semibold text-background"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div>
            {featured && (
              <article className="border-b border-border-hairline pb-14">
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="font-mono uppercase tracking-[0.14em] text-foreground">
                    Mais recente
                  </span>
                  <span className="font-mono uppercase tracking-[0.14em] text-muted-foreground">
                    {featured.category}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatDate(featured.publishedAt)}
                  </span>
                  <span className="font-mono tabular-nums">
                    {featured.readTime}
                  </span>
                </div>
                <h2 className="mt-4 max-w-4xl font-display text-[clamp(1.75rem,3.5vw,2.75rem)] font-normal leading-[1.1] tracking-[-0.02em] text-foreground text-balance">
                  <Link
                    href={`/blog/${featured.slug}`}
                    className="transition-colors hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {featured.title}
                  </Link>
                </h2>
                <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
                  {featured.description}
                </p>
                <Link
                  href={`/blog/${featured.slug}`}
                  className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline-offset-4 hover:underline md:min-h-9"
                >
                  Ler artigo
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </article>
            )}

            {listPosts.length > 0 && (
              <ul className={cn("grid gap-0 sm:grid-cols-2", featured && "mt-2")}>
                {listPosts.map((post, index) => (
                  <li
                    key={post.slug}
                    className={cn(
                      "border-b border-border-hairline py-10",
                      index % 2 === 0 ? "sm:pr-10" : "sm:border-l sm:pl-10",
                    )}
                  >
                    <article>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="font-mono uppercase tracking-[0.14em] text-foreground">
                          {post.category}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatDate(post.publishedAt)}
                        </span>
                      </div>
                      <h2 className="mt-3 font-display text-xl font-normal leading-snug tracking-tight text-foreground text-balance md:text-[1.35rem]">
                        <Link
                          href={`/blog/${post.slug}`}
                          className="transition-colors hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {post.title}
                        </Link>
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground text-pretty">
                        {post.description}
                      </p>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Close band — brand continuity */}
      <section className="border-t border-border-hairline bg-foreground text-background">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-16 md:flex-row md:items-center md:px-8 md:py-20">
          <div className="max-w-lg">
            <p className="font-display text-2xl font-normal leading-snug tracking-tight text-balance md:text-3xl">
              Chega de perder lead no chat e parcela no Excel.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-background/60 text-pretty">
              Monte o formulário com a marca da agência. Veja o primeiro
              interessado cair no pipeline. Sem cartão para começar.
            </p>
          </div>
          <Link
            href="/login?mode=signup"
            className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Montar meu formulário grátis
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  )
}
