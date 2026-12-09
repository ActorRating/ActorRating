import { prisma } from "@/lib/prisma"
import FeedbackOrdersPanel from "@/components/admin/FeedbackOrdersPanel"

export const dynamic = "force-dynamic"

/**
 * Admin-only feedback pre-sell orders. Gated by /admin layout via ADMIN_EMAIL
 * (isAdminEmail) — same pattern as /admin/plus-reservations.
 */
async function loadFeedbackOrders() {
  try {
    const [totalCount, paidCount, pendingCount, entries] = await Promise.all([
      prisma.feedbackOrder.count(),
      prisma.feedbackOrder.count({ where: { status: "PAID" } }),
      prisma.feedbackOrder.count({ where: { status: "PENDING" } }),
      prisma.feedbackOrder.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          id: true,
          email: true,
          name: true,
          clipUrl: true,
          roleNotes: true,
          status: true,
          paidAt: true,
          createdAt: true,
          user: { select: { name: true, username: true } },
        },
      }),
    ])
    return { totalCount, paidCount, pendingCount, entries }
  } catch (error) {
    console.error("Admin query failed feedback orders", error)
    return {
      totalCount: 0,
      paidCount: 0,
      pendingCount: 0,
      entries: [] as Array<{
        id: string
        email: string
        name: string | null
        clipUrl: string
        roleNotes: string | null
        status: string
        paidAt: Date | null
        createdAt: Date
        user: { name: string | null; username: string | null } | null
      }>,
    }
  }
}

export default async function AdminFeedbackOrdersPage() {
  const { totalCount, paidCount, pendingCount, entries } = await loadFeedbackOrders()

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">Clip feedback</h1>
        <p className="text-sm text-muted-foreground">
          Pre-sell orders for paid self-tape feedback (€12). Checkout via configurable Payment
          Link; conversion = created vs paid rows.
        </p>
      </header>
      <FeedbackOrdersPanel
        entries={entries}
        totalCount={totalCount}
        paidCount={paidCount}
        pendingCount={pendingCount}
      />
    </div>
  )
}
