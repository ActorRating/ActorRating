import { formatAdminDateTime, formatRelativeTime } from "@/lib/admin/time"

export type FeedbackOrderRow = {
  id: string
  email: string
  name: string | null
  clipUrl: string
  roleNotes: string | null
  status: string
  paidAt: Date | string | null
  createdAt: Date | string
  user: { name: string | null; username: string | null } | null
}

function toDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value)
}

function displayName(user: FeedbackOrderRow["user"], fallbackName: string | null) {
  if (fallbackName?.trim()) return fallbackName.trim()
  if (!user) return "—"
  const name = user.name?.trim()
  if (name) return name
  const username = user.username?.trim()
  if (username) return `@${username}`
  return "Signed in"
}

function statusClass(status: string) {
  switch (status) {
    case "PAID":
      return "text-emerald-400"
    case "REFUNDED":
      return "text-amber-400"
    case "CANCELLED":
      return "text-red-400"
    default:
      return "text-muted-foreground"
  }
}

export default function FeedbackOrdersPanel({
  entries,
  totalCount,
  paidCount,
  pendingCount,
}: {
  entries: FeedbackOrderRow[]
  totalCount: number
  paidCount: number
  pendingCount: number
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-secondary/30 p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Feedback orders</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {totalCount} total · {paidCount} paid · {pendingCount} pending (created vs paid for
          conversion).
        </p>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">No feedback orders yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="min-w-full text-sm">
            <thead className="bg-background/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Clip</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => {
                const createdAt = toDate(row.createdAt)
                return (
                  <tr key={row.id} className="border-t border-border/50 align-top">
                    <td className="break-all px-4 py-3 font-medium text-foreground">
                      {row.email}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {displayName(row.user, row.name)}
                    </td>
                    <td className="max-w-[220px] break-all px-4 py-3 text-muted-foreground">
                      <a
                        href={row.clipUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#FFD700]/80 underline-offset-2 hover:underline"
                      >
                        {row.clipUrl}
                      </a>
                      {row.roleNotes ? (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground/80">
                          {row.roleNotes}
                        </p>
                      ) : null}
                    </td>
                    <td className={`whitespace-nowrap px-4 py-3 font-medium ${statusClass(row.status)}`}>
                      {row.status}
                      {row.paidAt ? (
                        <span
                          className="mt-1 block text-xs font-normal text-muted-foreground"
                          title={formatAdminDateTime(toDate(row.paidAt))}
                        >
                          paid {formatRelativeTime(toDate(row.paidAt))}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      <span title={formatAdminDateTime(createdAt)}>
                        {formatRelativeTime(createdAt)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
