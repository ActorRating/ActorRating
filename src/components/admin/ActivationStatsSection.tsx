import Link from "next/link"
import StatCard from "@/components/admin/StatCard"
import type { ActivationStats } from "@/lib/admin/getActivationStats"

type Props = {
  data: ActivationStats
  hrefForDays: (days: number) => string
}

const WINDOWS = [
  { days: 7, label: "7 days" },
  { days: 14, label: "14 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
]

export default function ActivationStatsSection({ data, hrefForDays }: Props) {
  return (
    <section className="space-y-4 rounded-2xl border border-border/70 bg-secondary/30 p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Activation by first-touch source
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            New signups in the window who submitted their first rating within{" "}
            {data.activationWindowHours} hours. Source = utm_source, else
            referral code, else referrer domain, else direct/unknown.
            Pre-tracking accounts (no capture) show as unknown/pre-tracking.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {WINDOWS.map((w) => (
            <Link
              key={w.days}
              href={hrefForDays(w.days)}
              className={`rounded-lg border px-3 py-2 ${
                data.lookbackDays === w.days
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border text-muted-foreground hover:bg-background"
              }`}
            >
              {w.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={`Signups (last ${data.lookbackDays}d)`}
          value={data.totalSignups}
        />
        <StatCard
          title={`Activated ≤${data.activationWindowHours}h`}
          value={data.totalActivated}
        />
        <StatCard
          title="Overall activation"
          value={`${data.overallActivationRate.toFixed(1)}%`}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-muted-foreground">
              <th className="border-b border-border px-3 py-3 font-medium">
                Source
              </th>
              <th className="border-b border-border px-3 py-3 font-medium text-right">
                Signups
              </th>
              <th className="border-b border-border px-3 py-3 font-medium text-right">
                Activated
              </th>
              <th className="border-b border-border px-3 py-3 font-medium text-right">
                Rate
              </th>
            </tr>
          </thead>
          <tbody>
            {data.bySource.map((row) => (
              <tr key={row.source} className="text-sm text-foreground/95">
                <td className="border-b border-border/60 px-3 py-3 font-medium">
                  {row.source}
                </td>
                <td className="border-b border-border/60 px-3 py-3 text-right">
                  {row.signups}
                </td>
                <td className="border-b border-border/60 px-3 py-3 text-right">
                  {row.activated}
                </td>
                <td className="border-b border-border/60 px-3 py-3 text-right">
                  {row.activationRate.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
