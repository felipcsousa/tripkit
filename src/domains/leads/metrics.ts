// Domain-level metric helpers. Extracted so the contract between the
// action's `console.info` and `scripts/aggregate-bulk-transitions.mjs`
// lives in one place. The aggregator expects a single string prefixed by
// `[tripkit.metrics.bulk] ` followed by a JSON object — keep these in
// sync. Node's util.inspect would format objects with single quotes and
// unquoted keys, so we explicitly stringify.

export interface BulkMetricPayload {
  ts: string
  count: number
  toStatus: string
  tripId: string
  agencyId: string
}

export const BULK_METRIC_PREFIX = "[tripkit.metrics.bulk] "

export function emitBulkMetric(payload: BulkMetricPayload): void {
  console.info(`${BULK_METRIC_PREFIX}${JSON.stringify(payload)}`)
}
