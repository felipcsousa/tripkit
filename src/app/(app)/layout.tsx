import { Sidebar } from "@/components/layouts/sidebar"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar />
      <main className="flex-1 md:ml-64">
        <div className="mx-auto max-w-7xl p-4 pt-18 md:p-6 md:pt-6">
          {children}
        </div>
      </main>
    </>
  )
}
