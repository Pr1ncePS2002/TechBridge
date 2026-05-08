import { api } from './api';
import type {
  PaginatedTransactions,
  Transaction,
  TransactionType,
} from '@/types';

export interface ListParams {
  cursor?: string;
  limit?: number;
  type?: TransactionType;
  categoryId?: string;
  search?: string;
  from?: string;
  to?: string;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  categoryId: string;
  description?: string;
  currency?: string;
  date: string; // ISO
}

export async function list(params: ListParams): Promise<PaginatedTransactions> {
  const { data } = await api.get<PaginatedTransactions>('/transactions', { params });
  return data;
}

export async function create(input: TransactionInput): Promise<Transaction> {
  const { data } = await api.post<Transaction>('/transactions', input);
  return data;
}

export async function update(id: string, input: Partial<TransactionInput>): Promise<Transaction> {
  const { data } = await api.patch<Transaction>(`/transactions/${id}`, input);
  return data;
}

export async function remove(id: string): Promise<void> {
  await api.delete(`/transactions/${id}`);
}
