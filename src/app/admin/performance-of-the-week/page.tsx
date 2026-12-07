import PerformanceOfTheWeekAdminPanel from "@/components/admin/PerformanceOfTheWeekAdminPanel"

export const dynamic = "force-dynamic"

export default function AdminPerformanceOfTheWeekPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">
          Performance of the Week
        </h1>
        <p className="text-sm text-muted-foreground">
          Pin a featured performance for an Istanbul calendar week (Mon–Sun). When
          nothing is pinned, the site auto-picks a most-rated recent performance and
          keeps it stable for the week.
        </p>
      </header>
      <PerformanceOfTheWeekAdminPanel />
    </div>
  )
}
