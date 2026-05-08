import { api } from './api';
import type { Category } from '@/types';

export interface CategoryInput {
  name: string;
  icon?: string;
  color?: string;
}

export async function list(): Promise<Category[]> {
  const { data } = await api.get<{ items: Category[] }>('/categories');
  return data.items;
}

export async function create(input: CategoryInput): Promise<Category> {
  const { data } = await api.post<Category>('/categories', input);
  return data;
}

export async function update(id: string, input: Partial<CategoryInput>): Promise<Category> {
  const { data } = await api.patch<Category>(`/categories/${id}`, input);
  return data;
}

export async function remove(id: string): Promise<void> {
  await api.delete(`/categories/${id}`);
}
