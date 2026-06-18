import type { SubmissionStatus } from "@/domains/leads"

export function getStatusColor(status: SubmissionStatus): {
  bg: string
  fg: string
} {
  switch (status) {
    case "new":
      return { bg: "bg-muted-foreground", fg: "text-background" }
    case "contacted":
    case "negotiating":
      return { bg: "bg-primary", fg: "text-primary-foreground" }
    case "won":
      return { bg: "bg-success", fg: "text-white" }
    case "lost":
      return { bg: "bg-destructive", fg: "text-white" }
  }
}
