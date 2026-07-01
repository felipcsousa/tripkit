# Polish Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Apply design polish to the form builder (PR 1) and the public interest form (PR 2). Calmer copy, fewer eyebrows, denser hierarchy, no layout overhaul.

**Architecture:** Two sequential PRs from the same `feat/form-builder-public-refinement` branch. Each PR has a coherent theme and is independently revertable. No new state, no new tests for assertion selectors (all `data-testid`s preserved), no new dependencies.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, shadcn/ui primitives, lucide-react, Manrope font.

**Reference:** `docs/plans/2026-06-11-form-builder-public-form-polish-design.md` is the design doc — read it first.

---

# PR 1: Builder polish

Branch: `feat/polish-builder` (from `feat/form-builder-public-refinement`)

## Task 1.1: Sidebar (1-col action list, no eyebrows)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx`

### Step 1: Apply the new structure

The BEFORE/AFTER is in the design doc §1. The changes are:

1. **Width:** `md:w-[320px]` → `md:w-[300px]`.
2. **Header block:** replace the search-only section with a header + subheader + search:
   ```tsx
   <div className="space-y-3 border-b border-border p-4 pb-4">
     <p className="text-sm font-semibold">Adicionar campo</p>
     <p className="text-xs text-muted-foreground">Toque ou arraste para o canvas.</p>
     <div className="relative pt-1">
       <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
       <input
         type="search"
         aria-label="Buscar tipo de campo"
         placeholder="Buscar"
         className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-3 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
       />
     </div>
   </div>
   ```

3. **Category list:** replace `space-y-5` with `space-y-1 px-2 py-3` and demote eyebrows to plain `text-xs` labels. The eyebrow class goes away. Add a `border-t` between categories.
   ```tsx
   <div className="space-y-1 px-2 py-3">
     {filtered.map((cat, i) => (
       <div key={cat.label} className={cn(i > 0 && "pt-3 mt-3 border-t border-border")}>
         <p className="px-2 pb-1.5 text-xs font-medium text-muted-foreground">{cat.label}</p>
         <div className="grid grid-cols-1 gap-0.5">
           {cat.items.map(({ type, label, Icon }) => (
             <SidebarButton key={type} type={type} label={label} Icon={Icon} onAdd={onAdd} />
           ))}
         </div>
       </div>
     ))}
   </div>
   ```

4. **`SidebarButton` (the per-type row):** change from 2-col icon-tile to 1-col action-row. The exact new JSX is in design doc §1.

### Step 2: Run tests

Run: `npm test -- src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`

Expected: PASS (the test asserts `getByTestId("field-type-button")` and the categories' text — both are preserved).

### Step 3: Commit

```bash
git add src/views/trips/manage/form-builder/FormBuilderSidebar.tsx
git commit -m "polish(form-builder): sidebar 1-col action list, no eyebrows

Replaces 2-col icon-tile grid with 1-col action row (Notion-style).
Demotes 4 category eyebrows to hairline dividers + sentence-case
labels. Width 320px → 300px. Header gets title + subhead + tighter
search input. Drops one of seven eyebrows on the builder screen.

Issue: design-taste skill EYEBROW BAN."
```

## Task 1.2: Field cards (collapsed + expanded)

**Files:**
- Modify: `src/components/trips/form-builder-field-card.tsx`

### Step 1: Apply the new structure

Changes (from design doc §2):
- Collapsed card padding `p-5` → `px-4 py-3.5`.
- GripVertical: always visible at 60% opacity, full on hover. Drop the `opacity-0 group-hover:opacity-100`.
- "Obrigatório" red uppercase pill → `size-1.5 rounded-full bg-destructive` dot with `aria-label="Obrigatório"`.
- Type pill: drop `text-[10px] font-medium uppercase tracking-wide text-muted-foreground`, use `text-xs text-muted-foreground` sentence case.
- Response count: drop the `rounded bg-muted` chip, use plain `text-xs tabular-nums text-muted-foreground`.
- Remove the collapsed `PreviewInput` rendering (the preview is now visible only when expanded).
- Empty label fallback: `field.label` → `field.label || "Sem rótulo"`.

Expanded card (in the same file, the `if (expanded)` branch):
- Top of editor section: drop the duplicate TYPE_LABEL pill at line 84 (it's shown in the editor header now — see Task 1.3).
- Keep the editor section body as-is for now (Task 1.3 changes the body).

### Step 2: Run tests

Run: `npm test -- src/components/trips/__tests__/form-builder-field-card.test.tsx`

Expected: PASS (no testid or copy assertions affected).

### Step 3: Commit

```bash
git add src/components/trips/form-builder-field-card.tsx
git commit -m "polish(form-builder): field card denser, dot for required, sentence-case pill

Drops 'OBRIGATÓRIO' uppercase pill for a 1.5px destructive dot (Linear-style).
Type pill goes sentence case. Response count is plain text, not a chip.
Collapsed PreviewInput removed (only shown when expanded)."
```

## Task 1.3: Field editor (de-dupe Salvo, move Type down)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx`

### Step 1: Restructure the editor

The BEFORE/AFTER is in the design doc §3. The new structure:

1. **Section header** (above the Rótulo input): show the type label + an inline "Salvo" line (driven by the existing `autoSaveStatus === "saved"` from the parent — the parent already passes it down or it can be passed). For now, do not thread the status through — just remove the inline `Salvo ✓` from the Concluído button. The "Salvo" line can be added in a follow-up; this task only removes the redundant feedback from the button.

2. **Move Type down:** move the Type select from the 3rd position (above Obrigatório) to a bottom row alongside Obrigatório. Rename label to "Tipo de resposta" to disambiguate.

3. **Options editor:** keep the structure but tighten padding and show `opt.value` as a monospace hint below the input instead of a separate `valor` input. The exact new JSX is in design doc §3.

4. **Concluído button:** drop the `justSaved` state and the conditional "Salvo" / "Concluído" rendering. The button now just shows "Concluído". On click, the existing `onDone` fires, which calls `flush()` and collapses the card. The canvas `AutoSaveIndicator` already shows save status; the "Salvo" feedback in the header (added in step 1) is the single source of truth.

### Step 2: Remove unused state

In `form-builder-field-editor.tsx`, remove:
- `const [justSaved, setJustSaved] = useState(false)` (line 31)
- The `import { Check, ... }` line (line 3) — drop `Check` from the import
- The `setJustSaved(true); setTimeout(() => onDone(), 600)` logic in the Concluído button's onClick
- The conditional `{justSaved ? "..." : "Concluído"}` in the button

### Step 3: Update affected tests

In `src/components/trips/__tests__/form-builder-field-editor.test.tsx`, the test "calls onDone when Done is clicked" waits for onDone. With the change, it should still work (the onDone now fires synchronously instead of after 600ms). But check if the test needs to be updated.

### Step 4: Run tests

Run: `npm test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx`

Expected: PASS or fix the test to remove the `await waitFor` (since the 600ms delay is gone).

### Step 5: Commit

```bash
git add src/components/trips/form-builder-field-editor.tsx \
        src/components/trips/__tests__/form-builder-field-editor.test.tsx
git commit -m "polish(form-builder): de-dupe Salvo, move Type to bottom row

The 'Salvo ✓' feedback inside the Concluído button is now redundant
with the canvas AutoSaveIndicator. Removing it. The button just says
'Concluído' and fires onDone synchronously. Type select moves from
the 3rd position to a bottom row alongside Obrigatório, renamed to
'Tipo de resposta'."
```

## Task 1.4: Fixed fields (quieter bg, drop count footer, drop Fixo pill)

**Files:**
- Modify: `src/components/trips/form-builder-fixed-card.tsx`

### Step 1: Apply the new structure

From design doc §5:
- `bg-card` → `bg-muted/20`.
- Padding `p-5` → `px-4 py-3.5`.
- Lock icon container: `inline-flex size-6 ... rounded bg-muted ...` → `inline-flex size-7 ... rounded-md bg-background text-muted-foreground ring-1 ring-inset ring-border`. Add `shrink-0` and `aria-label="Campo fixo"`.
- "Fixo" pill: remove entirely.
- "Campo N de 5 fixos · incluído automaticamente" footer: remove the entire `<p className="mt-3 text-[11px]...">` block.
- Add `data-testid={`fixed-card-${field.id}`}` (already there, preserved).
- Required indicator: same `size-1.5 rounded-full bg-destructive` dot as the custom card.

### Step 2: Run tests

Run: `npm test -- src/components/trips/__tests__/form-builder-fixed-card.test.tsx`

Expected: PASS (no text assertions, just testid presence).

### Step 3: Commit

```bash
git add src/components/trips/form-builder-fixed-card.tsx
git commit -m "polish(form-builder): fixed fields quieter, drop Fixo pill and count footer

bg-muted/20 distinguishes the locked cards from the editable bg-card
custom fields. Lock icon gets a proper ring-1. 'Fixo' pill and the
'Campo N de 5 fixos · incluído automaticamente' footer are removed —
three signals for one state, cut to one."
```

## Task 1.5: Empty state (drop Sparkles, left-align, copy rewrite)

**Files:**
- Modify: `src/components/trips/form-builder-empty.tsx`

### Step 1: Apply the new structure

From design doc §6:
- Drop the `Sparkles` import and the centered layout.
- Left-aligned with a `Plus` icon in a dashed-border square (echo of add-zone).
- Copy: "Comece adicionando um campo" + "Os 5 campos fixos já estão prontos. Use a barra lateral para pedir documentos, restrições alimentares, contato de emergência ou qualquer outra informação."

### Step 2: Run tests

Run: `npm test -- src/components/trips/__tests__/form-builder-empty.test.tsx`

Expected: PASS (the test asserts on the "Nenhum campo personalizado" text — update the assertion to the new "Comece adicionando" text if needed).

### Step 3: Commit

```bash
git add src/components/trips/form-builder-empty.tsx \
        src/components/trips/__tests__/form-builder-empty.test.tsx
git commit -m "polish(form-builder): empty state left-aligned, copy rewrite

Drops the Sparkles icon and the centered layout. Replaces with a
left-aligned Plus-in-dashed-square + 2-line message that acknowledges
the 5 fixed fields already in place."
```

## Task 1.6: Add zone (icon + label + secondary, hover darken)

**Files:**
- Modify: `src/components/trips/form-builder-add-zone.tsx`

### Step 1: Apply the new structure

From design doc §4. The button keeps `data-testid="add-zone"` and dashed border but gets a Plus icon in a square, a label, a secondary line, and hover state that darkens the border to `foreground/30` (not `primary/40`).

### Step 2: Run tests

Run: `npm test -- src/components/trips/__tests__/form-builder-add-zone.test.tsx`

Expected: PASS (the test asserts on the "Adicionar campo" text — preserved).

### Step 3: Commit

```bash
git add src/components/trips/form-builder-add-zone.tsx
git commit -m "polish(form-builder): add zone gets icon + secondary line

Adds a Plus icon in a dashed-border square, a 'Adicionar campo' label,
and a secondary line that says 'Escolha um tipo na barra lateral ou
clique aqui para abrir.' Hover darkens the border to foreground/30
instead of the brand primary."
```

## Task 1.7: Mobile sticky button (Plus icon)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx`

### Step 1: Add the icon

In the mobile sticky bottom block (lines 238-242), the Button currently has `<Plus />` (already imported). Add `gap-2` to the Button and ensure the `data-testid="add-field-mobile"` is present. Strengthen the divider: `border-t border-border` → `border-t border-foreground/10`. Add `supports-[backdrop-filter]:bg-background/80` for devices with backdrop-filter.

The label "Adicionar campo" stays the same (consistency with sidebar and add zone).

### Step 2: Run tests

Run: `npm test -- src/views/trips/manage/form-builder/`

Expected: all green.

### Step 3: Commit

```bash
git add src/views/trips/manage/form-builder/FormBuilderTab.tsx
git commit -m "polish(form-builder): mobile sticky button gets Plus icon + stronger divider

The mobile sticky 'Adicionar campo' was icon-less. Adds a Plus icon
and tightens the border to foreground/10. Adds supports-backdrop-filter
fallback for the bg-background/95 so the blur is actually visible
on capable devices."
```

## Task 1.8: PR 1 quality gate

Run the full quality gate:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

All must pass. If any test fails due to a copy change (e.g., the empty-state test that asserts "Nenhum campo personalizado"), update the assertion to the new copy.

When green, open the PR:

```bash
git push -u origin feat/form-builder-public-refinement
gh pr create --base main --head feat/form-builder-public-refinement --title "polish(form-builder): apply anti-slop pass to builder UI" --body "..."
```

PR body should reference the design doc and list the workstreams (sidebar, field cards, editor, fixed fields, empty, add zone, mobile sticky). Include "Resolves the design-taste audit #1-30" or similar.

---

# PR 2: Public form polish

Branch: same `feat/form-builder-public-refinement` (no new branch — sequence of commits on the same branch).

## Task 2.1: Fixed field labels (in `lib/fixed-fields.ts`)

**Files:**
- Modify: `src/lib/fixed-fields.ts`
- Modify: `src/components/trips/public-interest-form.tsx` (uses these labels)

### Step 1: Rewrite the labels

Current:
```ts
{ id: "phone", label: "Telefone (com DDD)", ... }
{ id: "party_size", label: "Quantas pessoas vão com você?", ... }
```

New:
```ts
{ id: "phone", label: "Telefone", helpText: null, ... }
{ id: "party_size", label: "Acompanhantes", helpText: "Incluindo você. Mínimo 1.", ... }
```

Other fields (full_name, email, notes) stay.

### Step 2: Update the public form to use the new helper text for party_size

In `public-interest-form.tsx`, find the party_size input block and add a `<p className="text-xs text-muted-foreground mt-1">{field.helpText}</p>` if helpText is set. OR — simpler — just use a literal helper line:

```tsx
<label htmlFor="party_size" className="text-sm font-medium">Acompanhantes</label>
<input id="party_size" name="party_size" type="number" min={1} max={99} defaultValue={1} required disabled={pending} placeholder="Ex.: 2" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60" />
<p className="text-xs text-muted-foreground">Incluindo você. Mínimo 1.</p>
```

(Don't change `lib/fixed-fields.ts` to add helpText plumbing — too much surface for this polish. Just hardcode the helper line in the form.)

### Step 3: Run tests

Run: `npm test -- src/components/trips/__tests__/public-interest-form.a11y.test.tsx`

Expected: PASS. The test asserts on `getByLabelText(/Estilo de viagem/)` which is unaffected by the rename of the fixed-field labels. But the test does use `baseTrip` from the test fixture — verify nothing references "Telefone (com DDD)" or "Quantas pessoas vão com você?" in assertions.

### Step 4: Commit

```bash
git add src/lib/fixed-fields.ts \
        src/components/trips/public-interest-form.tsx
git commit -m "polish(public-form): calm fixed-field labels, party_size helper

Telefone (com DDD) → Telefone (placeholder shows format).
Quantas pessoas vão com você? → Acompanhantes.
Adds 'Incluindo você. Mínimo 1.' helper under party_size.
Adds 'Ex.: 2' placeholder to party_size."
```

## Task 2.2: Trip header (drop destination eyebrow, meta row)

**Files:**
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`

### Step 1: Replace the header

Current (lines 56-66):
```tsx
<header>
  <p className="text-xs uppercase tracking-wide text-muted-foreground">{trip.destination}</p>
  <h1 className="mt-1 text-2xl font-semibold tracking-tight">{trip.name}</h1>
  <p className="mt-1 text-sm text-muted-foreground">{fmt(trip.departure_date)} → {fmt(trip.return_date)}</p>
  {trip.public_description && (
    <p className="mt-4 whitespace-pre-line text-sm text-foreground/80">{trip.public_description}</p>
  )}
</header>
```

New:
```tsx
<header className="max-w-prose">
  <h1 className="text-2xl font-semibold tracking-tight">{trip.name}</h1>
  <p className="mt-1.5 text-sm text-muted-foreground">
    {fmt(trip.departure_date)} → {fmt(trip.return_date)}
    {trip.interest_deadline && ` · prazo ${fmt(trip.interest_deadline)}`}
  </p>
  {trip.public_description && (
    <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-foreground/75">
      {trip.public_description}
    </p>
  )}
</header>
```

Notes:
- Remove destination eyebrow entirely. The trip name + dates are enough.
- Add a soft "prazo DD/MM" line if `interest_deadline` is set.
- Bump description to `text-[15px]` (was `text-sm` = 14px) and `leading-relaxed` for better reading rhythm.
- Wrap in `max-w-prose` to keep line length comfortable.

### Step 2: Replace `fmt` with `Intl.DateTimeFormat`

The current `fmt(d: string)` (lines 5-7) uses `new Date(d + "T00:00:00").toLocaleDateString("pt-BR")` which produces `DD/MM/YYYY`. Replace with a function that uses `Intl.DateTimeFormat` for `12 de mar.` style:

```ts
const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" })
function fmt(d: string): string {
  return dateFmt.format(new Date(d + "T00:00:00"))
}
```

### Step 3: Run tests + commit

Run: `npm test` and `npm run typecheck`.

```bash
git add src/app/\(public\)/f/\[agencySlug\]/\[tripSlug\]/page.tsx
git commit -m "polish(public-form): trip header drops destination eyebrow, adds meta row

Removes the 'FERNANDO DE NORONHA' uppercase eyebrow. Replaces with a
single muted meta line under the h1 with dates (and deadline if set).
Bumps description typography to text-[15px] leading-relaxed for
better reading rhythm. Date format goes from DD/MM/AAAA to '12 de
mar.' via Intl.DateTimeFormat."
```

## Task 2.3: Form card (drop h2 noise, add subhead, switch submit)

**Files:**
- Modify: `src/components/trips/public-interest-form.tsx`

### Step 1: Drop the h2

Remove the `<h2 className="text-base font-semibold">Demonstrar interesse</h2>` (lines 192-193 in the current file).

### Step 2: Add a subhead

Insert a subhead where the h2 was:
```tsx
<p className="text-sm text-muted-foreground">Leva menos de 1 minuto.</p>
```

### Step 3: Switch submit button

Change `Quero participar` → `Enviar interesse`. Add `aria-live="polite"` on the label span:
```tsx
<button type="submit" disabled={pending} aria-live="polite" className="...">
  <span>{pending ? "Enviando…" : "Enviar interesse"}</span>
</button>
```

### Step 4: Card padding

Change `p-6` → `p-6 sm:p-7` on the form card.

### Step 5: Top error banner copy

Change `Preencha os campos obrigatórios e tente novamente.` → `Revise os campos marcados e envie novamente.`

### Step 6: Notes placeholder

Add `placeholder="Restrições alimentares, datas flexíveis, dúvidas…"` to the notes textarea.

### Step 7: Update affected tests

In `public-interest-form.a11y.test.tsx`, the tests assert on field labels. The label change for `party_size` is asserted indirectly through the form. Verify nothing breaks. Update the "É o que precisa" if a test asserts the literal "Quantas pessoas".

### Step 8: Run tests + commit

```bash
npm test -- src/components/trips/__tests__/public-interest-form.a11y.test.tsx
```

```bash
git add src/components/trips/public-interest-form.tsx \
        src/components/trips/__tests__/public-interest-form.a11y.test.tsx
git commit -m "polish(public-form): drop h2 noise, add subhead, switch submit to Enviar interesse

Removes the 'Demonstrar interesse' h2 (the trip name above is the h1).
Adds 'Leva menos de 1 minuto.' subhead. Submit button label goes from
casual 'Quero participar' to direct 'Enviar interesse'. Card padding
p-6 → p-6 sm:p-7 on desktop. Error banner rewrite. Notes placeholder
added."
```

## Task 2.4: Success state (specific to agency, trust line)

**Files:**
- Modify: `src/components/trips/public-interest-form.tsx`

### Step 1: Rewrite the success card

Current (lines 165-189):
```tsx
<div className="rounded-lg border border-success/30 bg-success/5 p-6 text-center" ...>
  <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15">
    <CheckCircle2 className="size-7 text-success" aria-hidden="true" />
  </div>
  <h2 className="mt-4 text-lg font-semibold">Recebemos seu interesse!</h2>
  <p className="mt-1 text-sm text-muted-foreground">
    A agência <span className="font-medium text-foreground">{trip.agencies?.name ?? "Agência"}</span> entrará em contato em breve.
  </p>
  <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
    <Link href="/" className="...">Voltar para o início</Link>
  </div>
</div>
```

New:
```tsx
<div
  className="rounded-lg border border-success/30 bg-success/5 p-6 text-center ring-1 ring-success/20"
  role="status"
  aria-live="polite"
  data-testid="public-form-success"
>
  <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15">
    <CheckCircle2 className="size-7 text-success" aria-hidden="true" />
  </div>
  <h2 className="mt-4 text-lg font-semibold">
    Interesse enviado para {trip.agencies?.name ?? "a agência"}.
  </h2>
  <p className="mt-1 text-sm text-muted-foreground">
    A agência recebe os dados agora e entra em contato pelo email ou telefone informados.
  </p>
  <div className="mt-6 border-t border-border/50 pt-4">
    <Link href="/" className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted">
      Voltar
    </Link>
  </div>
  <p className="mt-4 text-xs text-muted-foreground">Seus dados foram registrados.</p>
</div>
```

Changes:
- Headline becomes specific to the agency (replaces the generic "Recebemos seu interesse!").
- Body replaces "em breve" with a concrete next step.
- Link label `Voltar para o início` → `Voltar` (terser, link is to `/`).
- Add `ring-1 ring-success/20` to subtly differentiate from the form card.
- Add a `border-t` separator with the link in a contained box.
- Add a small "Seus dados foram registrados." trust line.

### Step 2: Run tests + commit

```bash
npm test -- src/components/trips/__tests__/public-interest-form.a11y.test.tsx
```

```bash
git add src/components/trips/public-interest-form.tsx
git commit -m "polish(public-form): success state specific to agency, trust line

Headline 'Recebemos seu interesse!' → 'Interesse enviado para {agency}.'
Body 'em breve' → concrete next step. Link 'Voltar para o início' →
'Voltar'. Adds 'Seus dados foram registrados.' trust line below.
Ring-1 ring-success/20 differentiates the success card from the
form card visually."
```

## Task 2.5: Header (avatar bump, hide Powered by on mobile)

**Files:**
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx`

### Step 1: Apply the changes

From design doc §1:
- `size-8` → `size-9` for the avatar.
- Initials `text-[12px]` → `text-[13px]`.
- `<p>Powered by TripKit</p>` → add `hidden sm:block` so it disappears on small screens.
- Add `aria-label={`Cabeçalho — ${agencyName}`}` on the `<header>`.

### Step 2: Run tests + commit

```bash
git add src/app/\(public\)/f/\[agencySlug\]/\[tripSlug\]/layout.tsx
git commit -m "polish(public-form): header avatar bump, hide Powered by on mobile

Avatar size-8 → size-9, initials 12px → 13px. 'Powered by TripKit'
subtitle hidden on mobile (< sm) — at 11px below an 8px gap it's
pure noise on narrow screens. Adds aria-label to the header."
```

## Task 2.6: Cover image border

**Files:**
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`

### Step 1: Add subtle border

The cover image div (line 51) and the skeleton (line 56):
```tsx
className="mb-6 aspect-[2/1] w-full rounded-lg bg-cover bg-center bg-muted border border-border/50"
```

Same border on both for parity.

### Step 2: Commit

```bash
git add src/app/\(public\)/f/\[agencySlug\]/\[tripSlug\]/page.tsx
git commit -m "polish(public-form): subtle border on cover image and skeleton

border-border/50 gives the cover image and its skeleton a hairline
definition against the page background."
```

## Task 2.7: PR 2 quality gate

Run the full quality gate:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

All must pass. Update any tests that fail due to copy changes (the empty state test from PR 1, any public-form test that asserts on old copy).

When green, push the new commits and comment on the PR:

```bash
git push
gh pr comment 12 --body "## Public form polish landed (commits <range>)

..."
```

PR body should reference the design doc and list the workstreams (fixed-field labels, trip header, form card, success state, header, cover image).

---

## Definition of Done

- [ ] All commits land cleanly on `feat/form-builder-public-refinement`
- [ ] `npm test` is green
- [ ] `npm run typecheck` is clean
- [ ] `npm run lint` has 0 errors
- [ ] `npm run build` succeeds
- [ ] Design doc `docs/plans/2026-06-11-form-builder-public-form-polish-design.md` matches what was built
- [ ] PR #12 has both PRs documented

## Out of scope (do not do)

- New design system (palette, typography)
- New icons (stick with lucide-react)
- New animations
- New functionality
- Visual redesign of any other view (Submissions, Settings, Overview, dashboard, etc.)
- Brand illustration, gradient overlays, 3-col equal cards
- Anti-spam (issue #22)
- i18n / multi-language
- A11y audit beyond existing tests
