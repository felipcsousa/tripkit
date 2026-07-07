import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Tag, Calendar, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { getBlogPostBySlug, getAllBlogPosts } from "@/domains/blog";

const origin = process.env.NEXT_PUBLIC_APP_ORIGIN || "https://tripkit.com.br";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const posts = getAllBlogPosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    return {
      title: "Artigo Não Encontrado — Blog TripKit",
    };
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
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": post.description,
    "datePublished": post.publishedAt,
    "image": `${origin}/blog/${post.slug}/opengraph-image`,
    "author": {
      "@type": "Organization",
      "name": "TripKit",
      "url": origin,
    },
    "publisher": {
      "@type": "Organization",
      "name": "TripKit",
      "logo": {
        "@type": "ImageObject",
        "url": `${origin}/favicon.ico`,
      },
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": `${origin}/blog/${post.slug}`,
    },
  };

  return (
    <>
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <main className="flex-1 bg-background py-10 md:py-16">
        <div className="mx-auto max-w-3xl px-4 md:px-8">
          {/* Back button */}
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 group min-h-10"
          >
            <ArrowLeft className="size-4 group-hover:-translate-x-1 transition-transform" />
            Voltar para o blog
          </Link>

          {/* Article Header */}
          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-4">
              <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-foreground">
                <Tag className="size-3 text-primary-active" />
                {post.category}
              </span>
              <span className="size-1 rounded-full bg-border" />
              <span className="flex items-center gap-1">
                <Calendar className="size-3" />
                {new Date(post.publishedAt).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <span className="size-1 rounded-full bg-border" />
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                {post.readTime}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl md:text-5xl leading-[1.15] mb-4">
              {post.title}
            </h1>

            <p className="text-lg text-muted-foreground leading-relaxed italic border-l-2 border-border-subtle pl-4">
              {post.description}
            </p>
          </header>

          <hr className="border-border-subtle my-8" />

          {/* Article Content */}
          <article className="max-w-none">
            {post.sections.map((section, idx) => {
              switch (section.type) {
                case "p":
                  return (
                    <p
                      key={idx}
                      className="text-base md:text-lg leading-relaxed text-muted-foreground mb-6"
                    >
                      {section.text}
                    </p>
                  );
                case "h2":
                  return (
                    <h2
                      key={idx}
                      className="text-2xl font-bold tracking-tight text-foreground mt-10 mb-4"
                    >
                      {section.text}
                    </h2>
                  );
                case "h3":
                  return (
                    <h3
                      key={idx}
                      className="text-xl font-bold tracking-tight text-foreground mt-8 mb-3"
                    >
                      {section.text}
                    </h3>
                  );
                case "ul":
                  return (
                    <ul
                      key={idx}
                      className="list-disc pl-6 mb-6 space-y-3 text-base md:text-lg leading-relaxed text-muted-foreground"
                    >
                      {section.items?.map((item, itemIdx) => (
                        <li key={itemIdx}>{item}</li>
                      ))}
                    </ul>
                  );
                case "quote":
                  return (
                    <blockquote
                      key={idx}
                      className="border-l-4 border-primary bg-card/60 p-5 rounded-r-xl my-8 italic text-base md:text-lg leading-relaxed text-foreground font-medium"
                    >
                      {section.text}
                    </blockquote>
                  );
                default:
                  return null;
              }
            })}
          </article>

          <hr className="border-border-subtle my-10" />

          {/* Call to Action (CTA) */}
          <section className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm">
            <h3 className="text-xl font-bold tracking-tight text-foreground">
              Sua agência de viagens ainda depende de planilhas?
            </h3>
            <p className="mt-2 text-sm md:text-base text-muted-foreground leading-relaxed">
              O TripKit ajuda você a criar formulários de captação elegantes com a sua marca, gerenciar passageiros e controlar recebíveis em um único painel profissional.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link
                href="/login"
                className={cn(buttonVariants({ size: "lg" }), "min-h-12 w-full sm:w-auto justify-center")}
              >
                Comece agora grátis
                <ArrowRight className="ml-1 size-4" />
              </Link>
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-12 w-full sm:w-auto justify-center"
                )}
              >
                Conhecer a plataforma
              </Link>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
