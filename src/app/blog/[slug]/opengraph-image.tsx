import { ImageResponse } from "next/og"
import { getBlogPostBySlug } from "@/domains/blog"

export const alt = "Artigo no Blog TripKit"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const CREAM = "#FCFAF4"
const INK = "#111111"
const YELLOW = "#FFCC24"
const MUTED = "#5F5F5F"

interface ImageProps {
  params: Promise<{ slug: string }>
}

export default async function Image({ params }: ImageProps) {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)
  const title = post?.title ?? "Blog TripKit"

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: CREAM,
          color: INK,
          padding: "80px",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: YELLOW,
              color: INK,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 30,
              fontWeight: 700,
              fontFamily: "sans-serif",
            }}
          >
            T
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 600,
              fontFamily: "sans-serif",
              opacity: 0.9,
            }}
          >
            TripKit · Blog
          </div>
        </div>
        <div
          style={{
            fontSize: title.length > 60 ? 48 : 56,
            fontWeight: 400,
            lineHeight: 1.15,
            display: "flex",
            flexWrap: "wrap",
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: 24, color: MUTED, fontFamily: "sans-serif" }}>
          Gestão e captação para agências de viagem
        </div>
      </div>
    ),
    { ...size },
  )
}
