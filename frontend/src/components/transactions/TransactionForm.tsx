import { useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCategories } from '@/hooks/useCategories';
import { useCreateTransaction, useUpdateTransaction } from '@/hooks/useTransactions';
import type { Transaction, TransactionType } from '@/types';

const schema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.coerce.number().positive('Must be > 0'),
  categoryId: z.string().min(1, 'Pick a category'),
  description: z.string().max(500).optional(),
  date: z.string().min(1, 'Required'),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  // when editing, the form pre-populates and PATCHes; otherwise POSTs
  initial?: Transaction;
  onClose: () => void;
}

const todayISO = () => new Date().toISOString().slice(0, 10);

export function TransactionForm({ initial, onClose }: Props) {
  const { data: categories = [] } = useCategories();
  const createMut = useCreateTransaction();
  const updateMut = useUpdateTransaction();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    // `initial.date` is the ISO string returned by the API. Slice the date
    // portion directly — the noon-UTC anchor we write at submit time
    // means the first 10 chars are always the user's intended calendar
    // day in every timezone, no Date construction needed.
    defaultValues: initial
      ? {
          type: initial.type,
          amount: Number(initial.amount),
          categoryId: initial.categoryId,
          description: initial.description,
          date: initial.date.slice(0, 10),
        }
      : { type: 'EXPENSE', amount: 0, categoryId: '', description: '', date: todayISO() },
  });

  // reset whenever the editee changes — protects against stale form state
  // when the same dialog is reopened against a different row
  useEffect(() => {
    if (initial) {
      reset({
        type: initial.type,
        amount: Number(initial.amount),
        categoryId: initial.categoryId,
        description: initial.description,
        date: initial.date.slice(0, 10),
      });
    }
  }, [initial, reset]);

  const onSubmit = useCallback(
    async (values: FormValues) => {
      const payload = {
        type: values.type as TransactionType,
        amount: values.amount,
        categoryId: values.categoryId,
        description: values.description ?? '',
        // <input type="date"> gives us a calendar date string like
        // "2026-05-09" — a date-only concept with no time-of-day. The
        // previous code wrapped it in `new Date(...)`, which the JS spec
        // parses as UTC midnight; combined with browser-local rendering
        // that pushed PST users back to "May 8" on read. Anchoring at
        // noon UTC instead means every reader, regardless of TZ, formats
        // back to the same calendar day so long as `formatDate` also
        // formats in UTC (see lib/formatters.ts).
        date: `${values.date}T12:00:00.000Z`,
      };
      if (initial) {
        await updateMut.mutateAsync({ id: initial.id, input: payload });
      } else {
        await createMut.mutateAsync(payload);
      }
      onClose();
    },
    [createMut, updateMut, initial, onClose],
  );

  const type = watch('type');
  const categoryId = watch('categoryId');

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={type} onValueChange={(v) => setValue('type', v as TransactionType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="EXPENSE">Expense</SelectItem>
              <SelectItem value="INCOME">Income</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="amount">Amount</Label>
          <Input id="amount" type="number" step="0.01" min="0" {...register('amount')} />
          {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Category</Label>
        <Select value={categoryId} onValueChange={(v) => setValue('categoryId', v)}>
          <SelectTrigger>
            <SelectValue placeholder="Pick a category" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
                {c.isSystem ? '' : ' (custom)'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.categoryId && <p className="text-xs text-destructive">{errors.categoryId.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Input id="description" placeholder="Optional" {...register('description')} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="date">Date</Label>
        <Input id="date" type="date" {...register('date')} />
        {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : initial ? 'Update' : 'Add'}
        </Button>
      </div>
    </form>
  );
}
