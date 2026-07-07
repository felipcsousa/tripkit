import { ImageResponse } from "next/og";

export const alt = "Blog TripKit";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
          background: "#0c2a3a",
          color: "#ffffff",
          padding: "80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "#f97316",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            T
          </div>
          <div style={{ fontSize: 32, fontWeight: 600, opacity: 0.9 }}>
            TripKit
          </div>
        </div>
        <div
          style={{
            fontSize: 72,
            fontWeight: 800,
            lineHeight: 1.1,
            display: "flex",
            flexWrap: "wrap",
          }}
        >
          Central de Conhecimento
        </div>
        <div style={{ fontSize: 28, opacity: 0.75 }}>
          Gestão e captação para agências de viagem
        </div>
      </div>
    ),
    { ...size }
  );
}
