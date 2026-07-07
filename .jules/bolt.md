## 2024-06-25 - ISO String Date Comparison
**Learning:** In measured hot loops with thousands of rows, calling `Date.parse()` on ISO-8601 strings causes measurable overhead. The project's documented guideline to use `.substring(0, 10)` string comparisons also extends to comparing full ISO dates for recency (e.g., `dateStr >= thirtyDaysAgoISO`). In local benchmarks, replacing `Date.parse` parsing inside loops showed a significant speedup for large arrays.
**Action:** When optimizing a measured hot path, consider pre-calculating the reference date as an ISO string outside the loop and using a simple lexicographical string comparison inside the loop when dealing with guaranteed ISO-8601 dates.

## 2024-11-20 - Intl.DateTimeFormat Instantiation Overhead
**Learning:** Instantiating `Intl.DateTimeFormat` inside utility functions like `formatLocalDate`, `formatDateTime`, and `formatMonthYear` introduces massive performance overhead when called iteratively (e.g., in a hot loop like `isSameMonthAsInstant`). In one benchmark, cached formatter lookups improved execution times by two orders of magnitude in a loop of 10,000 iterations (from ~2.4s to ~15ms).
**Action:** Always cache `Intl` formatters globally (or in a `Map` cache keyed by locale/timezone parameters) rather than creating them inline in frequently-invoked shared utility functions.

## 2025-02-12 - Single-Pass Aggregation on Large Collections
**Learning:** Using `.filter(predicate).length` on large arrays (e.g., thousands of database rows returned from `selectAgencyCurrentState`) iterates the entire array and allocates an intermediate array in memory just to get the length. In hot loops or large collections, this creates unnecessary memory pressure and overhead.
**Action:** When computing counts over a collection, always fold the logic into a single pass (like an existing loop or a single loop for multiple counters) rather than using chained `.filter().length` passes.
