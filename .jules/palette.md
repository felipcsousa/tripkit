## 2024-07-01 - Proper linking for expandable sections
**Learning:** Adding `aria-expanded` alone is not enough for fully accessible expandable sections. Screen readers benefit significantly when the toggle button is explicitly linked to the section it reveals using `aria-controls`.
**Action:** Use React's `useId()` hook to generate stable IDs and pair `aria-expanded` on the trigger with `aria-controls={id}` pointing to the `id={id}` on the expandable container. Also, always add `aria-hidden="true"` to decorative icons inside interactive elements like `<button>`.

## 2026-07-07 - Decorative Icons Accessibility
**Learning:** Purely decorative icons inside interactive elements (buttons, links with visible text) should be hidden from screen readers.
**Action:** Add `aria-hidden="true"` to decorative lucide-react icons, especially inside buttons. Icon-only buttons must keep an `aria-label` to remain accessible.
