import { MockPublicForm } from "@/components/settings/mock-public-form"
import type { PublicBranding } from "@/domains/agencies"
import type { PreviewMode } from "@/components/settings/preview-mode"

type DeviceFrameMockProps = {
  agencyName: string
  branding: PublicBranding | null
  tripName: string
  tripDestination: string
  tripDate: string
  coverImageUrl?: string | null
  previewMode?: PreviewMode
}

/**
 * Quiet paper-scale preview of the public form. Flat surface (no product
 * shadow, no iOS chrome) — depth comes from tonal layering per design.md.
 * Lives in the right column of the agency settings page so the operator
 * sees branding choices without demo-device theater.
 */
export function DeviceFrameMock({
  agencyName,
  branding,
  tripName,
  tripDestination,
  tripDate,
  coverImageUrl,
  previewMode = "form",
}: DeviceFrameMockProps) {
  return (
    <div className="flex justify-center">
      <div
        className="relative w-full max-w-[280px] overflow-hidden rounded-xl border border-border bg-card"
        data-testid="device-frame"
      >
        <div className="h-[560px] w-full sm:h-[600px]">
          <MockPublicForm
            agencyName={agencyName}
            branding={branding}
            tripName={tripName}
            tripDestination={tripDestination}
            tripDate={tripDate}
            coverImageUrl={coverImageUrl}
            previewMode={previewMode}
          />
        </div>
      </div>
    </div>
  )
}
