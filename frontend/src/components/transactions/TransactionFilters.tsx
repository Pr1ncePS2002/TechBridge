import { useCallback } from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCategories } from '@/hooks/useCategories';
import type { TransactionType } from '@/types';

const ANY = '__any__';

export interface Filters {
  search: string;
  type?: TransactionType;
  categoryId?: string;
}

interface Props {
  value: Filters;
  onChange: (next: Filters) => void;
}

export function TransactionFilters({ value, onChange }: Props) {
  const { data: categories = [] } = useCategories();

  const onSearch = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, search: e.target.value }),
    [value, onChange],
  );

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Input placeholder="Search description…" value={value.search} onChange={onSearch} />

      <Select
        value={value.type ?? ANY}
        onValueChange={(v) => onChange({ ...value, type: v === ANY ? undefined : (v as TransactionType) })}
      >
        <SelectTrigger>
          <SelectValue placeholder="All types" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>All types</SelectItem>
          <SelectItem value="EXPENSE">Expenses</SelectItem>
          <SelectItem value="INCOME">Income</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={value.categoryId ?? ANY}
        onValueChange={(v) => onChange({ ...value, categoryId: v === ANY ? undefined : v })}
      >
        <SelectTrigger>
          <SelectValue placeholder="All categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>All categories</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
