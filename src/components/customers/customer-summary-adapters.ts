import type { CustomerListView, CustomerView } from "@/domains/travelers"

export type { CustomerListView }

export function toCustomerListViewFromCustomerView(view: CustomerView): CustomerListView {
  const firstName = view.fullName.split(" ")[0] ?? view.fullName
  return {
    id: view.id,
    fullName: view.fullName,
    email: view.email,
    phone: view.phone,
    submissionsCount: view.submissionsCount,
    wonCount: view.wonCount,
    lastActivityAt: view.lastActivityAt,
    status: view.status,
    href: `/travelers/${view.id}`,
    firstName,
    avatarInitial: firstName.charAt(0).toUpperCase(),
  }
}
