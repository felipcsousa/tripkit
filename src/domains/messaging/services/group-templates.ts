import type { MessageTemplate } from "../types"

export interface TemplateGroup {
  category: string
  templates: MessageTemplate[]
}

/**
 * Groups templates by category, preserving first-seen category order and
 * the templates' own ordering (the repository already sorts by
 * sort_order then name). `Map` iteration order is insertion order, so
 * a single structure is enough — no parallel `order: string[]` array.
 */
export function groupTemplatesByCategory(
  templates: MessageTemplate[]
): TemplateGroup[] {
  const map = new Map<string, MessageTemplate[]>()
  for (const t of templates) {
    const bucket = map.get(t.category)
    if (bucket) bucket.push(t)
    else map.set(t.category, [t])
  }
  return Array.from(map, ([category, bucket]) => ({
    category,
    templates: bucket,
  }))
}
