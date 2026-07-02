## 2024-06-12 - [Zod String Validation ReDoS Prevention]
**Vulnerability:** Several Zod schemas for strings (.email() and .url()) did not use `.max()` before `.email()` or `.url()`, leading to a risk of Regular Expression Denial of Service (ReDoS).
**Learning:** `AGENTS.md` mentions that all `.string()` and `.array()` fields must chain `.max()` before `.regex()` to prevent ReDoS, but this same logic applies to other regex-based string validators like `.email()` and `.url()`. In this codebase, the pattern `.email().max(255)` was prevalent, bypassing the ReDoS protection for long strings.
**Prevention:** Always place `.max()` constraints before any format validations like `.regex()`, `.email()`, or `.url()` when building Zod schemas (e.g. `z.string().max(255).email()`).

## 2026-07-01 - [Missing rel="noopener" on target="_blank" links]
**Vulnerability:** Several `<a>` tags with `target="_blank"` only had `rel="noreferrer"` and were missing `noopener`. This creates a vulnerability to reverse tabnabbing where the newly opened window could potentially access the `window.opener` object to hijack the original tab.
**Learning:** While Next/Link automatically handles `noopener noreferrer` for `target="_blank"`, raw HTML `<a>` tags still require manual addition. It's easy to miss `noopener` if developers assume `noreferrer` is enough, or if they assume modern browser defaults are a sufficient defense layer.
**Prevention:** Always verify that raw HTML `<a>` tags using `target="_blank"` include both `noopener` and `noreferrer` within the `rel` attribute for comprehensive defense-in-depth security.
