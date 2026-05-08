import { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, PiggyBank, Wallet } from 'lucide-react';

import { StatCard } from '@/components/analytics/StatCard';
import { CategoryPieChart } from '@/components/analytics/CategoryPieChart';
import { MonthlyTrendLine } from '@/components/analytics/MonthlyTrendLine';
import { IncomeExpenseBar } from '@/components/analytics/IncomeExpenseBar';
import { useSummary } from '@/hooks/useAnalytics';
import { formatCurrency, formatPercent, monthLabel } from '@/lib/formatters';
import { useAuth } from '@/hooks/useAuth';

export default function DashboardPage() {
  const { user } = useAuth();

  // pin to "today's" period at first render — useMemo on Date.now() so we
  // don't recompute every paint and shift the cards across midnight
  const { year, month } = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, []);

  const { data: summary, isLoading } = useSummary(year, month);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back, {user?.name?.split(' ')[0] ?? 'there'}.
        </h1>
        <p className="text-sm text-muted-foreground">
          {monthLabel(month)} {year} at a glance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Income"
          value={isLoading ? '…' : formatCurrency(summary?.income ?? 0)}
          icon={ArrowUpRight}
          tone="income"
          subtle={summary ? `${summary.counts.income} entries` : undefined}
        />
        <StatCard
          label="Expense"
          value={isLoading ? '…' : formatCurrency(summary?.expense ?? 0)}
          icon={ArrowDownRight}
          tone="expense"
          subtle={summary ? `${summary.counts.expense} entries` : undefined}
        />
        <StatCard
          label="Net"
          value={isLoading ? '…' : formatCurrency(summary?.net ?? 0)}
          icon={Wallet}
          tone={summary && summary.net < 0 ? 'expense' : 'income'}
        />
        <StatCard
          label="Savings rate"
          value={isLoading ? '…' : formatPercent(summary?.savingsRate)}
          icon={PiggyBank}
          subtle="(net / income)"
        />
      </div>

      <MonthlyTrendLine year={year} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CategoryPieChart year={year} month={month} />
        <IncomeExpenseBar year={year} />
      </div>
    </div>
  );
}
