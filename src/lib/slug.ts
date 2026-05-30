function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export function generateSlug(name: string): string {
  const base = normalize(name)
  const suffix = Math.random().toString(36).substring(2, 6)
  return `${base}-${suffix}`
}
