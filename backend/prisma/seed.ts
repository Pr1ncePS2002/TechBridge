/**
 * Idempotent seed. Safe to re-run — every insert is an upsert keyed on a
 * stable identifier (email for users, name for system categories, a synthetic
 * "seed:..." cuid for transactions). Re-running the seed will neither
 * duplicate rows nor wipe user-added data.
 *
 * Run via:  npx prisma db seed
 */

import { Prisma, PrismaClient, Role, TransactionType } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Demo@1234';
const BCRYPT_COST = 12;

const SYSTEM_CATEGORIES = [
  { name: 'Salary', icon: 'briefcase', color: '#22c55e' },
  { name: 'Freelance', icon: 'laptop', color: '#10b981' },
  { name: 'Investments', icon: 'trending-up', color: '#06b6d4' },
  { name: 'Groceries', icon: 'shopping-cart', color: '#f59e0b' },
  { name: 'Food', icon: 'utensils', color: '#ef4444' },
  { name: 'Transport', icon: 'car', color: '#3b82f6' },
  { name: 'Entertainment', icon: 'film', color: '#a855f7' },
  { name: 'Utilities', icon: 'plug', color: '#64748b' },
  { name: 'Rent', icon: 'home', color: '#7c3aed' },
  { name: 'Healthcare', icon: 'heart-pulse', color: '#ec4899' },
  { name: 'Shopping', icon: 'shopping-bag', color: '#f97316' },
  { name: 'Other', icon: 'circle', color: '#94a3b8' },
];

// realistic-ish fake transactions over the past 6 months. Numbers are picked
// to make the dashboard charts look "alive" rather than uniform.
const SAMPLE_PATTERNS: Array<{
  category: string;
  type: TransactionType;
  description: string;
  // amount range [min, max], picked uniformly
  range: [number, number];
  // approx times per month
  perMonth: number;
}> = [
  { category: 'Salary',       type: 'INCOME',  description: 'Monthly salary',          range: [4800, 5200], perMonth: 1 },
  { category: 'Freelance',    type: 'INCOME',  description: 'Side project invoice',    range: [200, 900],   perMonth: 2 },
  { category: 'Rent',         type: 'EXPENSE', description: 'Apartment rent',          range: [1450, 1500], perMonth: 1 },
  { category: 'Groceries',    type: 'EXPENSE', description: 'Weekly groceries',        range: [60, 180],    perMonth: 4 },
  { category: 'Food',         type: 'EXPENSE', description: 'Lunch / dinner out',      range: [12, 65],     perMonth: 8 },
  { category: 'Transport',    type: 'EXPENSE', description: 'Uber / metro',            range: [4, 30],      perMonth: 10 },
  { category: 'Utilities',    type: 'EXPENSE', description: 'Electricity / internet',  range: [70, 180],    perMonth: 2 },
  { category: 'Entertainment',type: 'EXPENSE', description: 'Streaming / cinema',      range: [10, 60],     perMonth: 3 },
  { category: 'Shopping',     type: 'EXPENSE', description: 'Clothes / gadgets',       range: [25, 250],    perMonth: 2 },
  { category: 'Healthcare',   type: 'EXPENSE', description: 'Pharmacy',                range: [10, 90],     perMonth: 1 },
];

// Mulberry32 — small, deterministic PRNG so re-running the seed produces
// the same numbers (otherwise charts shift every time the DB resets).
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = makeRng(0xdeadbeef);
const pickAmount = ([min, max]: [number, number]) =>
  Math.round((min + rand() * (max - min)) * 100) / 100;

async function upsertDemoUsers() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_COST);

  const users = [
    { email: 'admin@demo.com',    name: 'Demo Admin',     role: Role.ADMIN },
    { email: 'user@demo.com',     name: 'Demo User',      role: Role.USER },
    { email: 'readonly@demo.com', name: 'Demo Read-only', role: Role.READ_ONLY },
  ];

  return Promise.all(
    users.map((u) =>
      prisma.user.upsert({
        where: { email: u.email },
        update: { name: u.name, role: u.role, isActive: true },
        create: { ...u, passwordHash },
      }),
    ),
  );
}

async function upsertSystemCategories() {
  // prisma's upsert can't key on a compound unique that includes a nullable
  // side (system rows have userId: null), so we find-or-create manually.
  // findFirst handles the lookup; if missing, create with the metadata
  for (const c of SYSTEM_CATEGORIES) {
    const existing = await prisma.category.findFirst({
      where: { isSystem: true, name: c.name },
    });
    if (existing) {
      await prisma.category.update({
        where: { id: existing.id },
        data: { icon: c.icon, color: c.color },
      });
    } else {
      await prisma.category.create({
        data: { ...c, isSystem: true },
      });
    }
  }
}

async function seedTransactionsFor(userEmail: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: userEmail } });

  // wipe previously-seeded transactions for this user so re-running doesn't pile up.
  // we tag seed rows with a description prefix; user-added rows survive.
  await prisma.transaction.deleteMany({
    where: { userId: user.id, description: { startsWith: '[seed]' } },
  });

  const categories = await prisma.category.findMany({
    where: { OR: [{ isSystem: true }, { userId: user.id }] },
  });
  const byName = new Map(categories.map((c) => [c.name, c]));

  const now = new Date();
  // createMany takes a flat shape (FKs as scalar fields, no nested connect),
  // which is a different type from create()'s input
  const rows: Prisma.TransactionCreateManyInput[] = [];

  for (let monthsBack = 5; monthsBack >= 0; monthsBack--) {
    for (const pattern of SAMPLE_PATTERNS) {
      const cat = byName.get(pattern.category);
      if (!cat) continue;
      for (let i = 0; i < pattern.perMonth; i++) {
        // spread the entries across the month — picks a day in [1, 28] to dodge
        // any leap-year/short-month edge cases without a real calendar lookup
        const day = 1 + Math.floor(rand() * 28);
        const date = new Date(now.getFullYear(), now.getMonth() - monthsBack, day);
        rows.push({
          userId: user.id,
          categoryId: cat.id,
          type: pattern.type,
          amount: pickAmount(pattern.range),
          description: `[seed] ${pattern.description}`,
          date,
        });
      }
    }
  }

  // createMany is one round-trip vs N — matters when seeding ~80 rows on a
  // cold DB that's a continent away
  await prisma.transaction.createMany({ data: rows });
  return rows.length;
}

async function main() {
  console.log('seeding demo users...');
  const users = await upsertDemoUsers();
  console.log(`  ${users.length} users ready (${users.map((u) => u.email).join(', ')})`);

  console.log('seeding system categories...');
  await upsertSystemCategories();
  console.log(`  ${SYSTEM_CATEGORIES.length} categories ready`);

  console.log('seeding transactions for user@demo.com...');
  const count = await seedTransactionsFor('user@demo.com');
  console.log(`  ${count} transactions seeded across the past 6 months`);

  console.log('done.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
