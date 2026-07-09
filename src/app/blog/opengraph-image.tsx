import { ImageResponse } from "next/og"

export const alt = "Blog TripKit"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/** Brand tokens from docs/design.md — ImageResponse requires inline hex. */
const CREAM = "#FCFAF4"
const INK = "#111111"
const YELLOW = "#FFCC24"
const MUTED = "#5F5F5F"

export default async function Image() {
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
              fontSize: 32,
              fontWeight: 600,
              fontFamily: "sans-serif",
            }}
          >
            TripKit
          </div>
        </div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 400,
            lineHeight: 1.1,
            display: "flex",
            flexWrap: "wrap",
          }}
        >
          Notas de operação
        </div>
        <div style={{ fontSize: 28, color: MUTED, fontFamily: "sans-serif" }}>
          Captação, pipeline e recebíveis para agências de grupos
        </div>
      </div>
    ),
    { ...size },
  )
}
