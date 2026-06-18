"use client"

export async function extractDominantColor(
  imageUrl: string
): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        const size = 64
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0, size, size)
        const data = ctx.getImageData(0, 0, size, size).data
        const buckets = new Map<number, { count: number; r: number; g: number; b: number }>()
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] ?? 0
          const g = data[i + 1] ?? 0
          const b = data[i + 2] ?? 0
          const a = data[i + 3] ?? 0
          if (a < 128) continue
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          if (max > 240) continue
          if (max < 25) continue
          const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
          const existing = buckets.get(key)
          if (existing) {
            existing.count++
            existing.r += r
            existing.g += g
            existing.b += b
          } else {
            buckets.set(key, { count: 1, r, g, b })
          }
        }
        let best: { count: number; r: number; g: number; b: number } | null = null
        for (const entry of buckets.values()) {
          if (!best || entry.count > best.count) best = entry
        }
        if (!best) {
          resolve(null)
          return
        }
        const r = Math.round(best.r / best.count)
        const g = Math.round(best.g / best.count)
        const b = Math.round(best.b / best.count)
        const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase()}`
        resolve(/^#[0-9A-F]{6}$/.test(hex) ? hex : null)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = imageUrl
  })
}
