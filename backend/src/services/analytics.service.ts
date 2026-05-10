import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

/**
 * All aggregations run as a single SQL each — Prisma's groupBy/raw is the
 * right tool here, not "fetch all and reduce in JS". A user with 10 years
 * of data still answers in <50ms because the (userId, *, date) indexes
 * cover every grouping we need.
 */

// All ranges are computed in UTC. `new Date(y, m, 1)` (no Date.UTC) anchors
// the boundary at the *server's* local midnight, which on a non-UTC host
// silently shifts the boundary by hours and mis-attributes end-of-month
// transactions. Railway runs UTC by default — but anyone deploying
// elsewhere (or running tests in a developer's local TZ) inherited the
// bug. UTC math everywhere makes the math host-independent.
const monthRange = (year: number, month: number) => {
  // month is 1-12 in the API surface; Date is 0-11 internally
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1)); // first day of next month, exclusive
  return { start, end };
};

const yearRange = (year: number) => ({
  start: new Date(Date.UTC(year, 0, 1)),
  end: new Date(Date.UTC(year + 1, 0, 1)),
});

const toNumber = (d: Prisma.Decimal | null | undefined) => (d ? Number(d.toFixed(2)) : 0);

/**
 * Top-line numbers for the current month (or any month/year you pass).
 * Used by the dashboard StatCards.
 */
export async function summary(userId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);

  const grouped = await prisma.transaction.groupBy({
    by: ['type'],
    where: { userId, deletedAt: null, date: { gte: start, lt: end } },
    _sum: { amount: true },
    _count: { _all: true },
  });

  let income = 0;
  let expense = 0;
  let countIncome = 0;
  let countExpense = 0;

  for (const g of grouped) {
    if (g.type === 'INCOME') {
      income = toNumber(g._sum.amount);
      countIncome = g._count._all;
    } else {
      expense = toNumber(g._sum.amount);
      countExpense = g._count._all;
    }
  }

  const net = Math.round((income - expense) * 100) / 100;
  // savings rate is meaningless when income is zero — return null instead of NaN
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : null;

  return {
    period: { year, month },
    income,
    expense,
    net,
    savingsRate,
    counts: { income: countIncome, expense: countExpense },
  };
}

/**
 * Spend per category for the given month — feeds the pie chart.
 * Income categories are excluded; the chart only shows where money went.
 */
export async function byCategory(userId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);

  const grouped = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: {
      userId,
      deletedAt: null,
      type: 'EXPENSE',
      date: { gte: start, lt: end },
    },
    _sum: { amount: true },
  });

  if (grouped.length === 0) return { period: { year, month }, items: [] };

  // groupBy can't include the related row, so a follow-up query fetches the
  // category metadata. one query, not N+1.
  const categories = await prisma.category.findMany({
    where: { id: { in: grouped.map((g) => g.categoryId) } },
    select: { id: true, name: true, icon: true, color: true },
  });
  const byId = new Map(categories.map((c) => [c.id, c]));

  const items = grouped
    .map((g) => ({
      categoryId: g.categoryId,
      name: byId.get(g.categoryId)?.name ?? 'Unknown',
      icon: byId.get(g.categoryId)?.icon ?? null,
      color: byId.get(g.categoryId)?.color ?? null,
      amount: toNumber(g._sum.amount),
    }))
    .sort((a, b) => b.amount - a.amount);

  return { period: { year, month }, items };
}

/**
 * 12 months of income and expense, oldest-first. Single SQL via raw —
 * groupBy doesn't support date_trunc and a JS reduce would scan the year.
 */
export async function monthlyTrend(userId: string, year: number) {
  const { start, end } = yearRange(year);

  // postgres-flavoured raw: date_trunc + filter aggregates produce the
  // pivot in one round trip. parameterised, no SQL injection risk.
  const rows = await prisma.$queryRaw<
    Array<{ bucket: Date; income: string | null; expense: string | null }>
  >`
    SELECT
      date_trunc('month', "date") AS bucket,
      SUM(CASE WHEN "type" = 'INCOME'  THEN "amount" ELSE 0 END) AS income,
      SUM(CASE WHEN "type" = 'EXPENSE' THEN "amount" ELSE 0 END) AS expense
    FROM "Transaction"
    WHERE "userId" = ${userId}
      AND "deletedAt" IS NULL
      AND "date" >= ${start}
      AND "date" <  ${end}
    GROUP BY bucket
    ORDER BY bucket ASC;
  `;

  // fill empty months so the line chart has a continuous x-axis.
  // bucket comes back from postgres `date_trunc('month', date)` as the
  // first day of the month at 00:00 UTC; using `getUTCMonth/getUTCFullYear`
  // (not their local-tz cousins) keeps the match correct regardless of
  // host TZ.
  const filled: Array<{ year: number; month: number; income: number; expense: number }> = [];
  for (let m = 1; m <= 12; m++) {
    const found = rows.find(
      (r) => r.bucket.getUTCMonth() + 1 === m && r.bucket.getUTCFullYear() === year,
    );
    filled.push({
      year,
      month: m,
      income: found ? Math.round(Number(found.income) * 100) / 100 : 0,
      expense: found ? Math.round(Number(found.expense) * 100) / 100 : 0,
    });
  }

  return { year, items: filled };
}

/**
 * Same shape as monthly-trend but the FE renders it as a stacked bar.
 * We could compute on the FE, but two endpoints means each can be cached
 * and invalidated independently if we add an "include refunds" toggle later.
 */
export async function incomeVsExpense(userId: string, year: number) {
  const trend = await monthlyTrend(userId, year);
  return {
    year,
    items: trend.items.map((i) => ({
      month: i.month,
      income: i.income,
      expense: i.expense,
      net: Math.round((i.income - i.expense) * 100) / 100,
    })),
  };
}
