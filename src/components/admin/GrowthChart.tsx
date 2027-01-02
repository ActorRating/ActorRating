import type { AdminGrowthPoint } from "@/lib/admin/getAdminData";

type GrowthChartProps = {
  data: AdminGrowthPoint[];
  title?: string;
};

export default function GrowthChart({
  data,
  title = "Ratings Growth (Last 7 Days)",
}: GrowthChartProps) {
  const maxValue = Math.max(...data.map((item) => item.count), 1);

  const sum = data.reduce((total, row) => total + row.count, 0);
  return (
    <section className="ar-activity">
      <div>
        <h2>{title}</h2>
        <strong>{sum.toLocaleString("en-US")} total</strong>
      </div>
      <ol aria-label={title}>
        {data.map(({ date, count }) => (
          <li key={date}>
            <div>
              <span style={{ height: (count / maxValue) * 100 + "%" }}>
                <b>{count.toLocaleString("en-US")}</b>
              </span>
            </div>
            <small>{date}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}
