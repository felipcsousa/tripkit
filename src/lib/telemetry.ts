/**
 * Minimal structured event logger (server-side). Swappable for a real
 * analytics sink later.
 *
 * SECURITY: payloads must contain ONLY identifiers (template ids, agency
 * ids, actor ids, channels). NEVER log message bodies, phones, names, or
 * other PII — callers are responsible for constructing the payload.
 */
export interface TelemetryEvent {
  name: string
  // Identifiers only (no PII, no message bodies). The structural type
  // forbids `undefined` so a missing field cannot silently vanish from
  // the JSON log line.
  payload: Record<string, string | number | boolean | null>
}

export function trackEvent(event: TelemetryEvent): void {
  console.info(
    JSON.stringify({ type: "telemetry", event: event.name, ...event.payload })
  )
}
