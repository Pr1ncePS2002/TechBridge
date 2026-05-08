import { api } from './api';
import type { Role, User } from '@/types';

export interface UserUpdate {
  role?: Role;
  isActive?: boolean;
}

export async function list(search?: string): Promise<User[]> {
  const { data } = await api.get<{ items: User[] }>('/users', { params: search ? { search } : {} });
  return data.items;
}

export async function update(id: string, input: UserUpdate): Promise<User> {
  const { data } = await api.patch<User>(`/users/${id}`, input);
  return data;
}
