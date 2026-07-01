// Aggregador op-tool para a métrica de transições em lote (feature F).
// Uso: node scripts/aggregate-bulk-transitions.mjs --days=30 < server.log
// Lê stdin, filtra linhas com `[tripkit.metrics.bulk] { json }`, parseia o
// JSON direto (o lado da action já emite como uma única string JSON via
// `JSON.stringify`), filtra por janela temporal via `ts` no payload, e
// imprime o resumo. Sem deps externas, sem PII.
import { readFileSync } from "node:fs"

const PREFIX = "[tripkit.metrics.bulk] "

const args = process.argv.slice(2)
const daysArg = args.find((a) => a.startsWith("--days="))
const parsedDays = daysArg ? Number(daysArg.split("=")[1]) : 30
// Guard against NaN/negative windowDays. Without this, `NaN` would
// set cutoff to NaN, and `ts < NaN` is always false → every event
// would be in-window regardless of `--days`. A bad flag thus silently
// accepts everything instead of failing loud.
const windowDays = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : 30
const cutoff = Date.now() - windowDays * 86400000

const input = process.stdin.isTTY ? "" : readFileSync(0, "utf8")
const acc = { total: 0, lote: 0, byStatus: {} }

for (const line of input.split("\n")) {
  const start = line.indexOf(PREFIX)
  if (start === -1) continue
  let payload
  try {
    payload = JSON.parse(line.slice(start + PREFIX.length))
  } catch {
    continue
  }
  // Require a finite numeric timestamp. Skip events with missing or
  // unparseable `ts` — counting them would skew aggregations across the
  // requested window.
  const ts = new Date(payload.ts).getTime()
  if (!Number.isFinite(ts)) continue
  if (ts < cutoff) continue
  acc.total += 1
  if (payload.count >= 2) acc.lote += 1
  const st = String(payload.toStatus ?? "unknown")
  acc.byStatus[st] = (acc.byStatus[st] ?? 0) + 1
}

const lotePct = acc.total ? (acc.lote / acc.total) * 100 : 0
console.log(JSON.stringify({
  total: acc.total,
  lote_count: acc.lote,
  lote_pct: Number(lotePct.toFixed(2)),
  by_status: acc.byStatus,
  window_days: windowDays,
}, null, 2))
