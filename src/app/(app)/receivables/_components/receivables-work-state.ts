/**
 * Whether the receivables page has operational work to show below the hero.
 *
 * Paid-this-month alone is NOT work: the hero already surfaces "Recebido",
 * and the global empty state should remain `no-work` (E1).
 */
export function hasReceivablesWork(input: {
  collectionCount: number
  pendingWonCount: number
}): boolean {
  return input.collectionCount > 0 || input.pendingWonCount > 0
}
