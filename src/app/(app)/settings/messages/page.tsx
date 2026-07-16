import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { PageHeader } from "@/components/layouts/page-header"
import { MessageTemplateLibrary } from "@/components/settings/message-template-library"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { listManageableTemplatesAction } from "@/domains/messaging/actions"

export const metadata: Metadata = {
  title: "Mensagens · TripKit",
}

export default async function SettingsMessagesPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    redirect("/login")
  }

  const result = await listManageableTemplatesAction()

  if (!result.ok) {
    return <MessageTemplateLibrary templates={[]} loadError />
  }

  return <MessageTemplateLibrary templates={result.data} />
}
