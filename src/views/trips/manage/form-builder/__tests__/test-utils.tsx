import type { ReactElement } from "react"
import { vi } from "vitest"
import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

type TabProps = {
  tripId?: string
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
}

type Opts = { isMobile?: boolean }

/**
 * Render <FormBuilderTab> with a viewport override.
 *
 * IMPORTANT: this must set up the matchMedia override BEFORE the
 * FormBuilderTab's hook runs. Because React hooks run during render,
 * the spy is installed synchronously inside the factory, before the
 * returned JSX is mounted.
 *
 * The override uses `vi.spyOn(window, "matchMedia").mockImplementation(...)`
 * so that `vi.restoreAllMocks()` in the consumer's `afterEach` restores
 * the original polyfill from `vitest.setup.ts`. Without restoration, the
 * stub leaks across tests in the same worker.
 */
export function renderWithViewport(props: TabProps, opts: Opts = {}): ReactElement {
  if (opts.isMobile !== undefined) {
    const mql = {
      matches: opts.isMobile,
      media: "",
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }
    vi.spyOn(window, "matchMedia").mockImplementation(vi_mql(mql))
  }
  return (
    <FormBuilderTab
      tripId={props.tripId ?? "t-1"}
      active={props.active}
      archived={props.archived}
    />
  )
}

function vi_mql(mql: unknown) {
  return () => mql as MediaQueryList
}
