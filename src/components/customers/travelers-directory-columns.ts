/** Shared with DirectoryTableHeader and CustomerSummary list-row — keep in sync. */
export const TRAVELERS_DIRECTORY_GRID =
  "grid-cols-[1.5fr_1.4fr_auto_auto_auto]" as const

export const TRAVELERS_DIRECTORY_COLUMNS = [
  { key: "name", label: "Cliente" },
  { key: "email", label: "Email" },
  { key: "trips", label: "Inscrições", align: "right" as const },
  { key: "last", label: "Última atividade", align: "right" as const },
  { key: "status", label: "Status" },
]
