import type { Metadata } from "next";
import { getAllBlogPosts } from "@/domains/blog";
import { BlogClientContainer } from "@/views/blog/blog-client-container";

export const metadata: Metadata = {
  title: "Blog TripKit — Gestão e Captação para Agências de Viagem",
  description:
    "Artigos, guias e dicas práticas sobre como organizar viagens em grupo, controle financeiro de agências de turismo e captação de clientes.",
  alternates: {
    canonical: "/blog",
  },
  openGraph: {
    title: "Blog TripKit — Gestão e Captação para Agências de Viagem",
    description:
      "Artigos, guias e dicas práticas sobre como organizar viagens em grupo, controle financeiro de agências de turismo e captação de clientes.",
    url: "/blog",
    siteName: "TripKit",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog TripKit — Gestão e Captação para Agências de Viagem",
    description:
      "Artigos, guias e dicas práticas sobre como organizar viagens em grupo, controle financeiro de agências de turismo e captação de clientes.",
  },
};

export default async function BlogPage() {
  const posts = getAllBlogPosts();
  return <BlogClientContainer posts={posts} />;
}
