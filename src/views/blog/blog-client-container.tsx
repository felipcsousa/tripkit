"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, BookOpen, Clock, Tag, ChevronRight } from "lucide-react";
import type { BlogPost } from "@/domains/blog";

const CATEGORIES = ["Todos", "Gestão", "Finanças", "Operações", "Vendas"];

export function BlogClientContainer({ posts }: { posts: BlogPost[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todos");

  const filteredPosts = posts.filter((post) => {
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.targetKeyword.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      selectedCategory === "Todos" || post.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <main className="flex-1 bg-background py-10 md:py-16">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {/* Hero Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-foreground mb-4">
            <BookOpen className="size-3 text-primary-active" />
            Central de Conhecimento
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl">
            Blog do <span className="text-primary-active">TripKit</span>
          </h1>
          <p className="mt-4 text-base md:text-lg text-muted-foreground leading-relaxed">
            Dicas práticas, guias operacionais e estratégias de captação e controle financeiro para transformar a gestão da sua agência de turismo.
          </p>
        </div>

        {/* Filters and Search Bar */}
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border-subtle shadow-sm">
          {/* Categories Tab-like filter */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`min-h-10 px-4 rounded-lg text-xs font-semibold transition-all ${
                  selectedCategory === category
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-background border border-border hover:bg-muted text-muted-foreground"
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {/* Search input with minimal 44x44px container footprint on mobile */}
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              aria-label="Buscar artigos"
              placeholder="Buscar artigos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-11 pl-10 pr-4 rounded-lg border border-border bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        {/* Articles Grid */}
        {filteredPosts.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPosts.map((post) => (
              <article
                key={post.slug}
                className="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <div>
                  {/* Category and Read Time row */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
                    <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-foreground">
                      <Tag className="size-3 text-primary-active" />
                      {post.category}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="size-3" />
                      {post.readTime}
                    </span>
                  </div>

                  {/* Title */}
                  <h2 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary-active transition-colors line-clamp-2">
                    <Link href={`/blog/${post.slug}`} className="focus:outline-none">
                      <span className="absolute inset-0" aria-hidden="true" />
                      {post.title}
                    </Link>
                  </h2>

                  {/* Description */}
                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed line-clamp-3">
                    {post.description}
                  </p>
                </div>

                {/* Read more footer */}
                <div className="mt-6 pt-4 border-t border-border-subtle flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">
                    {new Date(post.publishedAt).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span className="flex items-center gap-1 text-primary-active group-hover:translate-x-1 transition-transform">
                    Ler artigo
                    <ChevronRight className="size-3" />
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-muted/20 border border-dashed border-border rounded-xl">
            <p className="text-muted-foreground text-sm">
              Nenhum artigo encontrado para a busca selecionada.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("Todos");
              }}
              className="mt-4 min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
