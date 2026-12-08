import { formatAdminDateTime, formatRelativeTime } from "@/lib/admin/time"

export type PlusReservationRow = {
  id: string
  email: string
  sourcePath: string | null
  createdAt: Date | string
  user: { name: string | null; username: string | null } | null
}

function toDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value)
}

function displayName(user: PlusReservationRow["user"]) {
  if (!user) return "—"
  const name = user.name?.trim()
  if (name) return name
  const username = user.username?.trim()
  if (username) return `@${username}`
  return "Signed in"
}

export default function PlusReservationsPanel({
  entries,
  totalCount,
}: {
  entries: PlusReservationRow[]
  totalCount: number
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-secondary/30 p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Plus reservations</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {totalCount} {totalCount === 1 ? "email" : "emails"} reserved for ActorRating Plus
          (€19/yr demand test — no billing).
        </p>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">No Plus reservations yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="min-w-full text-sm">
            <thead className="bg-background/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Source page</th>
                <th className="px-4 py-3 font-medium">Reserved</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => {
                const createdAt = toDate(row.createdAt)
                return (
                  <tr key={row.id} className="border-t border-border/50">
                    <td className="break-all px-4 py-3 font-medium text-foreground">
                      {row.email}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{displayName(row.user)}</td>
                    <td className="break-all px-4 py-3 text-muted-foreground">
                      {row.sourcePath ?? "—"}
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
