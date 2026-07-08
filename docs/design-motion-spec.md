# TripKit Design Motion Spec

> Date: 2026-06-26  
> Context: B2B SaaS for Brazilian travel agents  
> Source material: `docs/design.md`, `docs/design-audit-correction-plan.md`, current UI primitives, dashboard, trip detail layout, overview, form builder, settings, and submissions screens.

## 1. Motion Strategy

### Recommended Motion Intensity: 4/10

TripKit should feel alive, guided, and responsive, but never theatrical. The ideal motion amount is **4/10**: restrained micro-motion, clear feedback, modest entrance choreography, and almost no decorative animation.

Brazilian travel agents use TripKit as a daily operational tool: checking leads, sharing links, editing forms, following up, and closing sales. Their environment is practical and interruption-heavy. Motion should reduce cognitive load by clarifying what changed, where attention should go, and whether an action succeeded. It should not create a consumer-app feeling, slow down repeated workflows, or make the interface look playful in a context where agents are handling revenue and clients.

The target feeling is **warm-minimal, confident, and quietly polished**. Think Linear's speed, Notion's calm, Stripe Dashboard's clarity, and Attio/Folk's crisp CRM affordances, translated into TripKit's warm off-white palette, Manrope typography, rounded-xl surfaces, and yellow decision color.

### Motion Principles

1. **Motion explains hierarchy.** Use staggered reveals to make dashboards and dense lists read in order.
2. **Motion confirms action.** Copy, publish, save, reorder, and filter changes should provide immediate feedback.
3. **Motion preserves spatial memory.** Tabs, drawers, expanded cards, and drag/drop should show where content came from and where it went.
4. **Motion stays below the content.** The user should remember the trip, lead, or CTA, not the animation.
5. **Motion is fast enough for power use.** Most interaction feedback should finish in 120-220ms; only screen-level reveals may reach 360-420ms.

### Motion Vocabulary

| Interaction | Motion type | Duration | Easing | Trigger |
|---|---:|---:|---|---|
| Page or tab content appears | Fade + 8-12px y-rise, stagger children | 280-420ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Initial render after data is ready |
| KPI values appear | Number count + opacity settle | 700-1000ms | `cubic-bezier(0.22, 1, 0.36, 1)` | First viewport entry only |
| Button hover | Color/background transition only | 120-160ms | `ease-out` or `cubic-bezier(0.25, 1, 0.5, 1)` | Pointer hover |
| Button press | Translate y 1px + scale 0.98 | 80-120ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Pointer/touch down |
| Focus ring | Ring opacity/offset appearance | 120ms | `ease-out` | Keyboard focus-visible |
| Panel/card hover | Border color + subtle background shift | 140-180ms | `ease-out` | Hover/focus |
| Trip tab active indicator | Shared x-position slide | 180-240ms | Spring-like: stiffness 420, damping 34, or CSS cubic approximation | Route/tab active state changes |
| Drawer or bottom sheet opens | Slide from edge + backdrop fade | 220-320ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Open state true |
| Drawer or bottom sheet closes | Reverse slide + fade | 160-220ms | `cubic-bezier(0.7, 0, 0.84, 0)` | Open state false |
| Form builder card expands | Border highlight + content fade/height reveal | 180-260ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Card selected |
| Drag starts | Lift: scale 1.015, rotate 0.5deg, shadow overlay | 120ms | `ease-out` | Drag activation |
| Drop target active | Border/background highlight | 120-160ms | `ease-out` | Drag over droppable |
| Auto-save state changes | Text/icon fade swap | 120-180ms | `ease-out` | `idle` -> `saving` -> `saved` / `error` |
| Copy link success | Icon crossfade + brief status pulse | 140-220ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Copy completes |
| Lead filter changes | List rows fade/slide in, no exit drama | 140-220ms | `ease-out` | Filter/query changes |
| Empty state appears | Icon fade + 6px y-rise | 240-320ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Empty branch renders |

### Motion DON'Ts for TripKit

| Do not | Why |
|---|---|
| Do not use bounce, elastic, rubber-band, or confetti effects | They read as consumer/playful and undermine B2B trust. |
| Do not animate every card on every route change | Daily users will feel the app is slowing them down. |
| Do not animate layout properties like `height`, `width`, `top`, `left` where transforms can do the job | Layout animation risks jank on dense screens. |
| Do not add long page transitions between dashboard/trip routes | Navigation must feel instant. Use content reveal, not route theater. |
| Do not use parallax, floating illustrations, or ambient loops in authenticated UI | They distract from operational work. |
| Do not use decorative shadows as motion depth | `docs/design.md` reserves shadows for overlays and active/dragging affordances. |
| Do not make yellow pulse repeatedly | Yellow is TripKit's decision color. Repeated pulses create alarm fatigue. |
| Do not animate table row reflows with large movement | CRM/list work needs positional stability. |
| Do not hide content behind delayed choreography | The content must be readable immediately; reveal should be subtle. |

### Reduced-Motion Strategy

TripKit must treat reduced motion as a first-class accessibility mode, not just a global animation kill switch.

Rules:

1. Respect `prefers-reduced-motion: reduce` in every animated component.
2. Replace movement with **instant visibility plus static emphasis**.
3. Keep color/focus/state changes because they communicate affordance, but reduce duration to 0-50ms.
4. Disable number counters; render final values immediately.
5. Disable stagger delays; render children immediately.
6. Disable drag lift rotation/scale; keep drop target color and border changes.
7. Disable drawer travel distance where possible; use opacity-only or instant open.
8. Do not rely on motion alone to indicate success. Pair with icon/copy/state text.

Recommended global CSS baseline:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
```

Component-level behavior should still check `useReducedMotion()` when using `motion/react`, because reduced-motion fallbacks often need different rendered states rather than just shorter durations.

### Performance Budget

Target: **60fps on mid-range laptops and current mobile devices**. Motion must not increase perceived latency on key workflows.

Budget rules:

| Area | Budget |
|---|---:|
| Route/screen reveal | Max 420ms, no blocking interaction |
| Interaction feedback | 80-220ms |
| Drawer/sheet entrance | Max 320ms enter, 220ms exit |
| Stagger delay | 40-60ms per child, max total added delay 180ms |
| Animated properties | Prefer `transform`, `opacity`, `background-color`, `border-color`, `box-shadow` only for active drag/overlays |
| JS animation components above fold | Keep to essential wrappers only; avoid wrapping every tiny node |
| Number counters | Animate only important KPIs; do not animate every count in rows/tables |
| `will-change` | Use only during active drag or active animation, not permanently on all cards |

### CSS-Only vs JS Motion Split

Use CSS for default component states and `motion/react` only where CSS cannot express the interaction cleanly.

| Use CSS-only for | Use JS / `motion/react` for |
|---|---|
| Button hover/active/focus | Dashboard/card stagger reveal |
| Panel/card hover border/background | Number counters |
| Table row hover | Shared active tab indicator with `layoutId` |
| Empty state icon fade if static | Drawer/sheet enter/exit when unmounting is involved |
| Drop zone color highlight | Form builder expand/collapse if height/content transitions need coordination |
| Auto-save text/icon color transition | Drag overlay/lift when tied to `dnd-kit` state |
| Filter chip active state | List enter/exit when filtered rows change |

## 2. Visual Projection by Screen

### Dashboard

**Current problem**

The dashboard reads as a "ghost town" for low-data accounts: multiple panels and metrics appear at the same weight, empty states repeat, and the page does not answer "what should I do now?". Surface hierarchy is flat because metric cards, panels, and inner content all use `bg-card`. Motion is limited to basic hover transitions, so metrics and panels land simultaneously without temporal hierarchy.

**Projected visual state**

Dashboard should open with one confident guidance area followed by a crisp metrics row. For empty/new accounts, replace stacked empty panels with a single onboarding guidance panel: "Comece pela sua primeira viagem" and a primary `Criar viagem` CTA. For active accounts, add "Proximos passos" above secondary analytics: follow-ups, incomplete form, public link sharing, or pending receipts.

Visual rhythm should be:

1. PageHeader with date filter.
2. Next-step panel or compact guidance card.
3. KPI cards with stronger typography and `tabular-nums`.
4. Active groups and pipeline in a stable `lg:grid-cols-3` rhythm.
5. Receivables lower on the page.

Motion should be a soft top-down reveal: header immediate, guidance + KPI row staggered by 50ms, secondary panels by 60ms. Numbers count only once on first viewport entry. Hover on rows/cards should be visible but quiet.

**Implementation hints/classes**

| Target | Hints |
|---|---|
| Main wrapper | Keep `space-y-6 md:space-y-8`; use `StaggerReveal` around major sections. |
| KPI card | `rounded-2xl bg-card p-5 transition-colors duration-150 hover:bg-[color-mix(in_oklch,var(--card),var(--primary)_4%)]` |
| KPI number | `text-3xl font-semibold tracking-tight tabular-nums` |
| KPI label | `text-xs font-medium uppercase tracking-wider text-text-muted` |
| Secondary panels | Consider `bg-muted/30` or `bg-surface-secondary` while preserving `Panel` contract. |
| Empty dashboard | One `Panel` or `EmptyState` with `hidePrimaryAction` in `PageHeader` to avoid duplicate CTAs. |
| Motion | `opacity: 0, y: 10` -> `opacity: 1, y: 0`, 340ms, stagger 50ms. |

### Criar Viagem

**Current problem**

The create-trip page is functional but sparse. It uses a centered `max-w-2xl` form, a back link, a title, and simple helper copy. The layout does not yet communicate that creating a trip is a guided first step in a larger workflow. Motion opportunity is mostly entry guidance and form feedback, not decoration.

**Projected visual state**

The page should feel like a focused setup card, not an admin form dropped onto a blank canvas. Keep the narrow column, but make the form surface feel intentional: title and helper copy above a single `rounded-2xl bg-card` form shell, with grouped fields and one primary CTA. The form should say: "crie o minimo agora, refine depois".

Visual behavior should be calm and directional: the back link is low weight, the heading appears immediately, the form surface fades up once, and fields use crisp focus states. On submit, the button shows loading, then navigation or success should feel immediate. Avoid multi-step wizard motion unless the product actually becomes multi-step.

**Implementation hints/classes**

| Target | Hints |
|---|---|
| Page wrapper | `mx-auto max-w-2xl space-y-6` remains correct. |
| Back link | Add `transition-colors duration-150`; optional `hover:-translate-x-0.5` only if reduced-motion safe. |
| Form shell | `rounded-2xl bg-card p-5 md:p-6` with no decorative shadow. |
| Field groups | `space-y-4`; labels `text-sm font-medium`; helper `text-xs text-muted-foreground`. |
| Primary submit | Button default, `active:scale-[0.98] active:translate-y-px`. |
| Motion | Form shell `opacity 0 -> 1`, `y 8 -> 0`, 300ms; fields no stagger beyond 30ms. |

### Trip Detail / Resumo

**Current problem**

The overview tab uses custom `rounded-lg` cards rather than the locked shape system (`rounded-xl`/`rounded-2xl`). The right-side "Detalhes" card duplicates editable trip fields that belong in Configuracoes/Detalhes. The tab navigation has no active indicator and every route looks visually similar. Header actions appear/disappear by status without a spatial transition.

**Projected visual state**

The trip detail shell should feel like a compact command center for one trip. The sticky `TripHeader` remains practical, but its status and action cluster should feel stable across draft/capturing/closed states. Tabs should use a clear active indicator that slides across items, making the current area obvious.

The Resumo tab should prioritize operational status: next steps, lead/occupancy/revenue metrics, funnel/status distribution, and a right rail focused on progress rather than editable data. Replace duplicated destination/date/price details with: current status, occupancy progress, public link copy affordance, created/updated dates, and last activity.

Motion should be used to explain status changes: publishing a draft briefly pulses the status badge once; copy link crossfades Copy -> Check; tab indicator slides; tab content softly fades in.

**Implementation hints/classes**

| Target | Hints |
|---|---|
| Cards | Replace `rounded-lg` with `rounded-xl` for nested cards and `rounded-2xl` for outer shells. |
| Overview layout | Keep `grid gap-6 lg:grid-cols-3`; left `lg:col-span-2`, right status rail. |
| Next steps | `rounded-xl border border-border bg-card p-5`; optional left accent `border-l-4 border-l-primary`. |
| Metrics | `grid grid-cols-2 gap-4 sm:grid-cols-4`; values `text-2xl font-semibold tabular-nums`. |
| Status rail | `rounded-2xl bg-card p-5 sticky top-20` on desktop only if it does not conflict with sticky header. |
| Tabs | Active item `text-foreground`; inactive `text-muted-foreground hover:text-foreground`; active underline `bg-foreground` (matches `docs/design.md` §5 Navigation > Tabs — yellow is reserved for the single primary CTA). |
| Motion | Tab content `opacity 0 -> 1`, `y 8 -> 0`, 220ms; badge pulse scale `1 -> 1.08 -> 1`, 280ms once. |

### Form Builder

**Current problem**

The Form Builder has the right IA direction: right sidebar categories, dotted canvas, fixed cards, custom cards, archived section, mobile drawer/editor. Existing motion is partial: expanded card uses `animate-in`, drop zones color-change, dragging scales/rotates, and mobile uses drawers. The experience can still feel abrupt when adding, expanding, saving, or reordering fields.

**Projected visual state**

This should be TripKit's most tactile screen, but still restrained. It is the product's craft surface: the agent is building the public form travelers will see. The dotted canvas should remain warm and calm; cards should feel physical enough to drag, but not playful.

The ideal interaction model:

1. Sidebar field type hover subtly raises contrast and highlights the icon/container.
2. Drag starts with a small lift, not a dramatic tilt.
3. Drop zones become clear yellow guide rails.
4. Newly added fields appear at the insertion point with a short fade/slide.
5. Expanded editor opens in place on desktop; mobile opens as a bottom sheet.
6. Auto-save changes state with a small icon/text crossfade.

**Implementation hints/classes**

| Target | Hints |
|---|---|
| Canvas | Keep `bg-dotted px-4 py-6 md:px-8`; add content reveal only at section level. |
| Fixed cards | Static, no drag lift; use subtle `transition-colors`. |
| Collapsed custom card | Current `rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/40` is correct; add `duration-150`. |
| Expanded custom card | Keep `border-primary/50`; avoid `shadow-sm` unless defined as active affordance. Prefer `ring-2 ring-primary/15`. |
| Dragging | Current `opacity-50 rotate-1 scale-[1.02] shadow-lg` is slightly high. Projected: `opacity-90 rotate-[0.5deg] scale-[1.015] shadow-lg`. |
| Drop zone | Current `border-primary bg-primary/10` is good; use `transition-colors duration-150`. |
| Add zone | On hover, `border-primary/50 bg-primary/5`; on press, `scale-[0.99]`. |
| Motion | Add/expand `opacity 0 -> 1`, `y 6 -> 0`, 180-240ms; drag lift 120ms. |

### Configuracoes / Detalhes

**Current problem**

The Settings tab is actually the primary trip details editor. The name "Configuracoes" underplays its importance and makes the duplicated overview details more confusing. The danger zone appears directly after the main form, which gives destructive action too much prominence. Motion is mostly absent except button states.

**Projected visual state**

Rename the surface to **Detalhes** or **Editar** in product navigation. The screen should read as "official trip data" with calm grouped sections: basic info, dates/capacity/pricing, publishing details, and a quieter destructive area separated at the bottom.

Visual hierarchy should make save/update feel primary and deletion feel available but not visually dominant. Danger zone can remain visible but should be lower contrast and separated with more whitespace.

Motion should focus on form confidence: focus transitions, save feedback, validation/error reveal, and confirm-delete expansion. No page-level drama.

**Implementation hints/classes**

| Target | Hints |
|---|---|
| Wrapper | `space-y-8` remains correct; consider section shells `rounded-2xl bg-card p-5 md:p-6`. |
| Section title | `text-[15px] font-semibold tracking-tight`. |
| Inputs | `transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`. |
| Confirm delete branch | Reveal confirmation row with fade + 4px y-rise, 160ms. |
| Danger zone | Keep `border-destructive/30 bg-destructive/5`; place after generous `pt-2` or in collapsed/details pattern in future. |
| Motion | Validation/error `opacity 0 -> 1`, `y -2 -> 0`, 140ms; save success text/icon crossfade 160ms. |

### Interessados / Submissoes

**Current problem**

Terminology is inconsistent: tab says "Submissoes" while the content says "Leads". For travel agents, **Interessados** is clearer and more job-oriented. The list has functional filters and rows, but the visual system is dense and under-polished: input uses `rounded-md`, table wrapper `rounded-lg`, and hover is subtle. Row opening and drawer transitions are important because this is CRM-like daily work.

**Projected visual state**

The screen should become a lightweight lead desk for one trip: title "Interessados", a compact count/source summary, one clear "Adicionar interessado" action, a search/filter toolbar, then rows with clear scan anchors: name, status, contact, party size, submitted time, WhatsApp action, more actions.

Motion should make filtering and drawer opening feel crisp. Filter chip active changes should be immediate. Rows should not dance around; when filters change, newly visible rows can fade in quickly. The lead drawer should slide in predictably and preserve context.

**Implementation hints/classes**

| Target | Hints |
|---|---|
| Terminology | Tab: `Interessados`; title: `Interessados`; CTA: `Adicionar interessado`. |
| Toolbar input | Replace `rounded-md` with `rounded-lg`; `h-11 md:h-9`, `transition-colors duration-150`. |
| Filter chips | Use `Button variant="ghost" size="sm"`; active `bg-muted text-foreground`; add `transition-colors duration-150`. |
| List wrapper | Replace `rounded-lg` with `rounded-xl`; keep `overflow-hidden border border-border bg-card`. |
| Row hover | `hover:bg-row-hover transition-colors duration-150`; ensure `--row-hover` is visible enough. |
| Drawer | Use slide/fade 240-300ms; reduced motion opens instantly. |
| Motion | Filtered rows `opacity 0 -> 1`, `y 4 -> 0`, 140-180ms, no long stagger. |

## 3. Implementation-Ready Motion Spec Table

| Element | Property animated | From | To | Duration ms | Easing | Delay | Reduced-motion fallback |
|---|---|---|---|---:|---|---:|---|
| Dashboard section wrapper | `opacity`, `transform` | `0`, `translateY(10px)` | `1`, `translateY(0)` | 340 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0-180 stagger | Render visible immediately |
| Dashboard KPI card | `opacity`, `transform` | `0`, `translateY(8px)` | `1`, `translateY(0)` | 300 | `cubic-bezier(0.16, 1, 0.3, 1)` | 40 per card | Render visible immediately |
| KPI number | Numeric value, `opacity` | previous/0, `0.85` | final, `1` | 700-1000 | `cubic-bezier(0.22, 1, 0.36, 1)` | 80 | Render final value immediately |
| Button hover | `background-color`, `border-color`, `color` | base token | hover token | 120-160 | `ease-out` | 0 | Keep instant state color |
| Button press | `transform` | `translateY(0) scale(1)` | `translateY(1px) scale(0.98)` | 80-120 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | No scale; optional color only |
| Focus ring | `box-shadow`/ring opacity | transparent | `ring-ring` with offset | 120 | `ease-out` | 0 | Instant ring |
| Panel/card hover | `background-color`, `border-color` | base | hover/primary tint | 150 | `ease-out` | 0 | Instant color |
| Empty state container | `opacity`, `transform` | `0`, `translateY(6px)` | `1`, `translateY(0)` | 260 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Render visible immediately |
| Empty state icon | `opacity`, `transform` | `0`, `scale(0.96)` | `1`, `scale(1)` | 220 | `cubic-bezier(0.16, 1, 0.3, 1)` | 40 | Render visible immediately |
| Trip tabs active indicator | `transform`, `width` via layout | previous active tab | current active tab | 180-240 | spring 420/34 or `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Indicator jumps instantly |
| Trip tab content | `opacity`, `transform` | `0`, `translateY(8px)` | `1`, `translateY(0)` | 220 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Render visible immediately |
| Trip status badge success | `transform`, `background-color` | `scale(1)` | `scale(1.08) -> scale(1)` | 280 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Change badge text/color only |
| Copy link button icon | `opacity`, `transform` | Copy `1`, Check `0 scale(.9)` | Copy `0`, Check `1 scale(1)` | 140 | `ease-out` | 0 | Swap icon instantly |
| Header action cluster | `opacity`, `transform` | `0`, `translateY(-2px)` | `1`, `translateY(0)` | 160 | `ease-out` | 0 | Render instantly |
| Form shell on create trip | `opacity`, `transform` | `0`, `translateY(8px)` | `1`, `translateY(0)` | 300 | `cubic-bezier(0.16, 1, 0.3, 1)` | 40 | Render visible immediately |
| Input focus | `border-color`, `box-shadow` | `border-input`, no ring | `border-ring`, ring | 120-150 | `ease-out` | 0 | Instant focus ring |
| Field validation message | `opacity`, `transform` | `0`, `translateY(-2px)` | `1`, `translateY(0)` | 140 | `ease-out` | 0 | Render message instantly |
| Form builder card collapsed hover | `border-color`, `background-color` | `border-border`, `bg-card` | `border-primary/40`, subtle tint | 150 | `ease-out` | 0 | Instant border |
| Form builder card expand | `opacity`, `transform`, border/ring color | `0`, `translateY(6px)`, neutral border | `1`, `translateY(0)`, `border-primary/50` | 200-240 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Open instantly with border state |
| Form builder dragged card | `transform`, `opacity`, `box-shadow` | `scale(1) rotate(0) opacity(1)` | `scale(1.015) rotate(.5deg) opacity(.9)` | 120 | `ease-out` | 0 | Keep opacity only or no lift |
| Form builder drop zone | `border-color`, `background-color` | transparent | `border-primary bg-primary/10` | 120-150 | `ease-out` | 0 | Keep instant highlight |
| New field inserted | `opacity`, `transform` | `0`, `translateY(6px)` | `1`, `translateY(0)` | 180 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Render field immediately |
| Auto-save indicator | `opacity`, `transform` | `0`, `translateY(-1px)` | `1`, `translateY(0)` | 120-180 | `ease-out` | 0 | Swap text/icon instantly |
| Mobile add drawer | `opacity`, `transform` | `0`, `translateY(100%)` | `1`, `translateY(0)` | 260-320 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Open instantly or opacity-only |
| Mobile edit sheet | `opacity`, `transform` | `0`, `translateY(100%)` | `1`, `translateY(0)` | 260-320 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Open instantly or opacity-only |
| Manual lead drawer | `opacity`, `transform` | `0`, edge translate | `1`, `translate(0)` | 240-300 | `cubic-bezier(0.16, 1, 0.3, 1)` | 0 | Open instantly |
| Submissions row hover | `background-color` | `bg-card` | `bg-row-hover` | 150 | `ease-out` | 0 | Instant color |
| Filter chip active | `background-color`, `color` | inactive | `bg-muted text-foreground` | 120 | `ease-out` | 0 | Instant state |
| Filtered row enter | `opacity`, `transform` | `0`, `translateY(4px)` | `1`, `translateY(0)` | 140-180 | `ease-out` | 0-80 max | Render rows immediately |
| Confirm delete reveal | `opacity`, `transform` | `0`, `translateY(4px)` | `1`, `translateY(0)` | 160 | `ease-out` | 0 | Render confirmation immediately |
| Dropdown/popover | `opacity`, `transform` | `0`, `scale(.98)` | `1`, `scale(1)` | 120-180 | `ease-out` | 0 | Open instantly |
| Skeleton to content | `opacity` | skeleton `1`, content `0` | skeleton `0`, content `1` | 180-220 | `ease-out` | 0 | Swap instantly |

## 4. Anti-Patterns to Avoid

### Visual Anti-Patterns

| Anti-pattern | Avoidance rule |
|---|---|
| Generic SaaS blue/purple gradients | Keep TripKit's warm off-white, white surfaces, warm neutrals, and yellow decision color. |
| Glassmorphism panels | Use surface color, border, and shape scale, not frosted decoration. |
| Multiple competing yellow CTAs | Yellow remains the single decision action in a context. |
| Rounded-radius drift | Use `rounded-lg` controls, `rounded-xl` nested cards, `rounded-2xl` top-level shells, `rounded-full` pills. |
| Shadow-based hierarchy | Keep shadows for overlays and active/dragging affordances only. |
| Empty-state repetition | Do not stack multiple identical dashed empty states on the dashboard. Use one guidance panel. |
| Mixed terminology | Use "Interessados" consistently instead of mixing "Submissoes" and "Leads". |
| Metrics without hierarchy | KPI labels should be small/structured; values should carry visual weight and `tabular-nums`. |

### Motion Anti-Patterns

| Anti-pattern | Avoidance rule |
|---|---|
| Animated everything | Animate hierarchy and feedback only. Static is correct for stable data. |
| Slow dashboard reveal | Never let reveal choreography delay content by more than 180ms total. |
| Decorative loops | No floating icons, pulsing empty illustrations, or ambient movement in authenticated UI. |
| Bounce/spring excess | Use refined ease-out curves; if using spring, high damping and no bounce. |
| Route transition theater | Use tab/content reveal; do not fade the entire app shell on navigation. |
| Number counters in tables | Animate top KPIs only; row counts should be stable. |
| Motion-only feedback | Always pair success/error with text, icon, color, or state. |
| Ignoring reduced motion | Every motion component must provide reduced-motion behavior. |

## 5. Competitive References

### Linear

**Borrow:** speed, keyboard-friendly density, crisp active states, restrained transitions, and the feeling that every interaction is immediate.

**Do not copy:** dark-first severity, monochrome austerity, or issue-tracker coldness. TripKit should stay warmer and more approachable for travel agents.

### Notion

**Borrow:** calm surface rhythm, progressive disclosure, low-friction editing, and the feeling that users can build/shape content without fear.

**Do not copy:** overly blank pages, weak primary actions, or motion so quiet that state changes are hard to notice.

### Stripe Dashboard

**Borrow:** clear financial/data hierarchy, precise typography, trustworthy spacing, strong table/list affordances, and production-grade forms.

**Do not copy:** enterprise density where every screen becomes a finance console. TripKit needs operational warmth and lower intimidation.

### Attio / Folk

**Borrow:** CRM-like lead rows, fast filters, drawer detail patterns, status transitions, and people/contact-first scanning.

**Do not copy:** heavy customization chrome, excessive pill/filter density, or overly neutral palettes that erase TripKit's travel category personality.

## 6. Recommended Implementation Order

1. **Motion foundation:** add shared motion tokens, reduced-motion helpers, and CSS transition refinements for Button, rows, inputs, panels.
2. **Dashboard perception lift:** one guidance panel for low-data state, staggered section reveal, KPI hierarchy, optional animated top KPI numbers.
3. **Trip detail clarity:** active tab indicator, tab content reveal, terminology cleanup, right rail refactor to status/progress.
4. **Form Builder tactile polish:** refined drag lift, drop target highlight, added-field reveal, auto-save crossfade, drawer timing.
5. **Interessados CRM polish:** terminology, row hover, filter chip transitions, drawer entrance, row enter after filtering.
6. **Details form confidence:** section shells, save/error feedback, confirm-delete reveal, danger zone de-emphasis.

## 7. Final Target Score Projection

If applied consistently, the expected audit movement is:

| Criterion | Current | Projected |
|---|---:|---:|
| Modernist/minimalist | 6/10 | 8/10 |
| Consistency | 5/10 | 8/10 |
| Information architecture | 6/10 | 8/10 |
| Delight/motion | 3/10 | 7/10 |
| UI quality | 6/10 | 8/10 |

The goal is not to maximize motion. The goal is to make TripKit feel like a polished, trustworthy, daily-use operating system for travel agents: calm by default, responsive under the hand, and clear when something changes.
