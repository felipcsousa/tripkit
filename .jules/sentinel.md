## 2024-06-12 - [Zod String Validation ReDoS Prevention]
**Vulnerability:** Several Zod schemas for strings (.email() and .url()) did not use `.max()` before `.email()` or `.url()`, leading to a risk of Regular Expression Denial of Service (ReDoS).
**Learning:** `AGENTS.md` mentions that all `.string()` and `.array()` fields must chain `.max()` before `.regex()` to prevent ReDoS, but this same logic applies to other regex-based string validators like `.email()` and `.url()`. In this codebase, the pattern `.email().max(255)` was prevalent, bypassing the ReDoS protection for long strings.
**Prevention:** Always place `.max()` constraints before any format validations like `.regex()`, `.email()`, or `.url()` when building Zod schemas (e.g. `z.string().max(255).email()`).
