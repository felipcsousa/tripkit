import { describe, it, expect } from "vitest";
import { generateMetadata } from "../page";

const KNOWN_SLUG = "ferramentas-organizar-viagens-em-grupo";

describe("blog post generateMetadata", () => {
  it("returns the expected title, canonical, and openGraph title for a known slug", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: KNOWN_SLUG }),
    });

    expect(metadata.title).toBe(
      "5 Ferramentas Essenciais para Organizar Viagens em Grupo sem Planilhas — Blog Sherdb"
    );
    expect(metadata.alternates?.canonical).toBe(`/blog/${KNOWN_SLUG}`);
    expect(metadata.openGraph?.title).toBe(
      "5 Ferramentas Essenciais para Organizar Viagens em Grupo sem Planilhas — Blog Sherdb"
    );
  });

  it("returns a not-found title for an unknown slug", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "slug-que-nao-existe" }),
    });
    expect(metadata.title).toBe("Artigo Não Encontrado — Blog Sherdb");
  });
});
