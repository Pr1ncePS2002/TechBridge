// DTOs duplicated from the backend API. ~30 lines on purpose — sharing
// types via a workspace would need extra tooling for marginal value.

export type Role = 'ADMIN' | 'USER' | 'READ_ONLY';
export type TransactionType = 'INCOME' | 'EXPENSE';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive?: boolean;
  createdAt?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  isSystem: boolean;
  userId: string | null;
}

export interface Transaction {
  id: string;
  userId: string;
  categoryId: string;
  type: TransactionType;
  amount: string; // Prisma Decimal serialises as string — keep precision
  currency: string;
  description: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  category: Pick<Category, 'id' | 'name' | 'icon' | 'color' | 'isSystem'>;
}

export interface PaginatedTransactions {
  items: Transaction[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface SummaryStats {
  period: { year: number; month: number };
  income: number;
  expense: number;
  net: number;
  savingsRate: number | null;
  counts: { income: number; expense: number };
}

export interface CategoryBreakdown {
  period: { year: number; month: number };
  items: Array<{
    categoryId: string;
    name: string;
    icon: string | null;
    color: string | null;
    amount: number;
  }>;
}

export interface MonthlyTrend {
  year: number;
  items: Array<{ year: number; month: number; income: number; expense: number }>;
}

export interface IncomeVsExpense {
  year: number;
  items: Array<{ month: number; income: number; expense: number; net: number }>;
}

export interface ApiError {
  error: { code: string; message: string; details?: unknown };
}
