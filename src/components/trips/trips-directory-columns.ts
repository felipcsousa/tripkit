/** Shared with DirectoryTableHeader and TripSummary list-row — keep in sync. */
export const TRIPS_DIRECTORY_GRID =
  "grid-cols-[1.5fr_1fr_1fr_auto_auto_auto]" as const

export const TRIPS_DIRECTORY_COLUMNS = [
  { key: "name", label: "Nome" },
  { key: "destination", label: "Destino" },
  { key: "dates", label: "Datas" },
  { key: "status", label: "Status" },
  { key: "spots", label: "Vagas", align: "right" as const },
  { key: "price", label: "Valor", align: "right" as const },
]
