/**
 * Shared with DirectoryTableHeader and ReceivableRow table variant.
 *
 * Status and Ação are separate columns so badge + "Registrar pagamento"
 * never share one cell (wrap/stack). Fixed rem tracks keep columns aligned
 * across independent per-row CSS grids.
 */
export const RECEIVABLES_DIRECTORY_GRID =
  "grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_6.5rem_6.5rem_2.75rem]" as const

export const RECEIVABLES_DIRECTORY_COLUMNS = [
  { key: "due", label: "Vencimento" },
  { key: "client", label: "Cliente" },
  { key: "trip", label: "Viagem" },
  { key: "amount", label: "Valor", align: "right" as const },
  { key: "status", label: "Status", align: "right" as const },
  // Visually empty; screen-reader only so the action column stays a toolbar
  { key: "actions", label: "Ações", align: "right" as const, className: "sr-only" },
]
