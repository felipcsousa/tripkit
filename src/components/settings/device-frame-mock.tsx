import { MockPublicForm } from "@/components/settings/mock-public-form"
import type { PublicBranding } from "@/domains/agencies"

type DeviceFrameMockProps = {
  agencyName: string
  branding: PublicBranding | null
  tripName: string
  tripDestination: string
  tripDate: string
  coverImageUrl?: string | null
}

/**
 * Phone-shaped device frame containing a mock of the public form page.
 * Renders as a tall, narrow device (aspect ~9:16) with rounded corners and
 * a small status-bar notch. Lives in the right column of the settings page
 * so the user can see exactly what their branding choices produce.
 */
export function DeviceFrameMock({
  agencyName,
  branding,
  tripName,
  tripDestination,
  tripDate,
  coverImageUrl,
}: DeviceFrameMockProps) {
  return (
    <div className="flex justify-center">
      <div
        className="relative w-full max-w-[280px] overflow-hidden rounded-[40px] border border-border bg-card shadow-[0_8px_30px_rgba(0,0,0,0.04)] ring-1 ring-foreground/5"
        data-testid="device-frame"
      >
        <div className="absolute left-1/2 top-2 z-10 flex h-[22px] w-[80px] -translate-x-1/2 items-center justify-center rounded-full bg-foreground/90 px-3 text-[9px] font-medium text-background">
          <span className="opacity-70">9:41</span>
        </div>

        <div className="h-[640px] w-full pt-7">
          <MockPublicForm
            agencyName={agencyName}
            branding={branding}
            tripName={tripName}
            tripDestination={tripDestination}
            tripDate={tripDate}
            coverImageUrl={coverImageUrl}
          />
        </div>

        <div className="absolute bottom-1.5 left-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-foreground/20" />
      </div>
    </div>
  )
}
