import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { getBlogPostBySlug, getAllBlogPosts } from "@/domains/blog"

const origin = process.env.NEXT_PUBLIC_APP_ORIGIN || "https://tripkit.com.br"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  const posts = getAllBlogPosts()
  return posts.map((post) => ({
    slug: post.slug,
  }))
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)

  if (!post) {
    return {
      title: "Artigo Não Encontrado — Blog TripKit",
    }
  }

  return {
    title: `${post.title} — Blog TripKit`,
    description: post.description,
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      title: `${post.title} — Blog TripKit`,
      description: post.description,
      url: `/blog/${post.slug}`,
      siteName: "TripKit",
      locale: "pt_BR",
      type: "article",
      publishedTime: post.publishedAt,
      authors: ["TripKit"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${post.title} — Blog TripKit`,
      description: post.description,
    },
  }
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)

  if (!post) {
    notFound()
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    image: `${origin}/blog/${post.slug}/opengraph-image`,
    author: {
      "@type": "Organization",
      name: "TripKit",
      url: origin,
    },
    publisher: {
      "@type": "Organization",
      name: "TripKit",
      logo: {
        "@type": "ImageObject",
        url: `${origin}/favicon.ico`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${origin}/blog/${post.slug}`,
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <main className="flex-1 bg-background py-10 md:py-16">
        <div className="mx-auto max-w-3xl px-4 md:px-8">
          <Link
            href="/blog"
            className="group mb-8 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft
              className="size-4 transition-transform group-hover:-translate-x-1"
              aria-hidden
            />
            Voltar para o blog
          </Link>

          <header className="mb-8">
            <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-foreground">
                {post.category}
              </span>
              <span className="size-1 rounded-full bg-border" aria-hidden />
              <time
                dateTime={post.publishedAt}
                className="font-mono tabular-nums"
              >
                {new Date(post.publishedAt).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </time>
              <span className="size-1 rounded-full bg-border" aria-hidden />
              <span className="font-mono tabular-nums">{post.readTime}</span>
            </div>

            <h1 className="mb-4 font-display text-3xl font-normal leading-[1.15] tracking-[-0.02em] text-foreground text-balance sm:text-4xl md:text-5xl">
              {post.title}
            </h1>

            <p className="border-t border-border-hairline pt-4 text-lg leading-relaxed text-muted-foreground text-pretty">
              {post.description}
            </p>
          </header>

          <hr className="my-8 border-border-hairline" aria-hidden />

          <article className="max-w-none">
            {post.sections.map((section, idx) => {
              switch (section.type) {
                case "p":
                  return (
                    <p
                      key={idx}
                      className="mb-6 text-base leading-relaxed text-muted-foreground text-pretty md:text-lg"
                    >
                      {section.text}
                    </p>
                  )
                case "h2":
                  return (
                    <h2
                      key={idx}
                      className="mb-4 mt-10 font-display text-2xl font-normal tracking-tight text-foreground text-balance"
                    >
                      {section.text}
                    </h2>
                  )
                case "h3":
                  return (
                    <h3
                      key={idx}
                      className="mb-3 mt-8 font-display text-xl font-normal tracking-tight text-foreground text-balance"
                    >
                      {section.text}
                    </h3>
                  )
                case "ul":
                  return (
                    <ul
                      key={idx}
                      className="mb-6 list-disc space-y-3 pl-6 text-base leading-relaxed text-muted-foreground md:text-lg"
                    >
                      {section.items?.map((item, itemIdx) => (
                        <li key={itemIdx}>{item}</li>
                      ))}
                    </ul>
                  )
                case "quote":
                  return (
                    <blockquote
                      key={idx}
                      className="my-8 rounded-xl border border-border bg-card px-5 py-5 font-display text-base font-normal italic leading-relaxed text-foreground md:text-lg"
                    >
                      {section.text}
                    </blockquote>
                  )
                default:
                  return null
              }
            })}
          </article>

          <hr className="my-10 border-border-hairline" aria-hidden />

          <section className="border border-border-hairline bg-card/60 px-6 py-8 md:px-8">
            <h3 className="font-display text-xl font-normal tracking-tight text-foreground text-balance">
              Ainda fecha grupo no WhatsApp e na planilha?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">
              Monte o formulário com a marca da agência, veja cada interessado
              no pipeline e acompanhe as parcelas. Sem cartão para começar.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/login?mode=signup"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "min-h-12 w-full justify-center sm:w-auto",
                )}
              >
                Montar meu formulário grátis
                <ArrowRight className="ml-1 size-4" aria-hidden />
              </Link>
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-12 w-full justify-center sm:w-auto",
                )}
              >
                Ver como funciona
              </Link>
            </div>
          </section>
        </div>
      </main>
    </>
  )
}
