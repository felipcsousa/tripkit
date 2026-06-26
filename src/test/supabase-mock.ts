/**
 * Shared shape for the recorded method-call entries produced by the
 * Supabase query-builder chain mocks used across repository specs.
 *
 * Extracted so the repository test files stop each redeclaring an
 * identical `interface Call`. Each spec still owns its own chain-builder
 * factory (they differ in terminating methods and staged results), but
 * the call-record type is identical everywhere.
 */
export interface Call {
  method: string
  args: unknown[]
  /**
   * Set by staged mocks (e.g. upsert-then-select) to disambiguate the
   * query pass a call was recorded on. Unused by single-pass mocks.
   */
  stage?: number
}
