import { useMemo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/formatters';
import { useByCategory } from '@/hooks/useAnalytics';

// fallback palette when a category doesn't define its own colour
const FALLBACK = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7', '#ec4899', '#14b8a6'];

export function CategoryPieChart({ year, month }: { year: number; month: number }) {
  const { data, isLoading } = useByCategory(year, month);

  // Recharts cares about referential stability — useMemo prevents churn
  // and keeps the slice animation from replaying on every parent re-render
  const chartData = useMemo(
    () =>
      (data?.items ?? []).map((i, idx) => ({
        name: i.name,
        value: i.amount,
        fill: i.color ?? FALLBACK[idx % FALLBACK.length],
      })),
    [data],
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Spending by category</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">Loading…</div>
        ) : chartData.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
            No expenses for this period.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={56} outerRadius={96} paddingAngle={2}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} stroke="none" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid hsl(var(--border))', background: 'hsl(var(--popover))' }}
                formatter={(value: number) => formatCurrency(value)}
              />
            </PieChart>
          </ResponsiveContainer>
        )}

        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
          {chartData.map((entry) => (
            <li key={entry.name} className="flex items-center justify-between gap-2 truncate">
              <span className="flex items-center gap-1.5 truncate">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: entry.fill }} />
                <span className="truncate">{entry.name}</span>
              </span>
              <span className="tabular-nums text-muted-foreground">{formatCurrency(entry.value)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
