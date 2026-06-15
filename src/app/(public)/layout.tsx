export default function PublicLayout({ children }: { children: React.ReactNode }) {
  // Intentionally minimal. Route-specific layouts (e.g. /f/[agencySlug]/[tripSlug]/)
  // render their own header with agency branding (Workstream F, issue #17).
  return <>{children}</>
}
