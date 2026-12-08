import { prisma } from "@/lib/prisma"
import PlusReservationsPanel from "@/components/admin/PlusReservationsPanel"

export const dynamic = "force-dynamic"

/**
 * Admin-only ActorRating Plus waitlist. Gated by /admin layout via ADMIN_EMAIL
 * (isAdminEmail) — same pattern as every other /admin/* page.
 */
async function loadPlusReservations() {
  try {
    const [totalCount, entries] = await Promise.all([
      prisma.plusReservation.count(),
      prisma.plusReservation.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          id: true,
          email: true,
          sourcePath: true,
          createdAt: true,
          user: { select: { name: true, username: true } },
        },
      }),
    ])
    return { totalCount, entries }
  } catch (error) {
    console.error("Admin query failed plus reservations", error)
    return {
      totalCount: 0,
      entries: [] as Array<{
        id: string
        email: string
        sourcePath: string | null
        createdAt: Date
        user: { name: string | null; username: string | null } | null
      }>,
    }
  }
}

export default async function AdminPlusReservationsPage() {
  const { totalCount, entries } = await loadPlusReservations()

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">ActorRating Plus</h1>
        <p className="text-sm text-muted-foreground">
          Demand-test waitlist for the €19/yr tier. No payment or billing integration.
        </p>
      </header>
      <PlusReservationsPanel entries={entries} totalCount={totalCount} />
    </div>
  )
}
