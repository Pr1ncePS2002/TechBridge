import { useCallback, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { TransactionFilters, type Filters } from '@/components/transactions/TransactionFilters';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import { TransactionTable } from '@/components/transactions/TransactionTable';

import { useDebounce } from '@/hooks/useDebounce';
import { useAuth } from '@/hooks/useAuth';
import {
  useDeleteTransaction,
  useTransactions,
} from '@/hooks/useTransactions';
import type { Transaction } from '@/types';

export default function TransactionsPage() {
  const { canEdit } = useAuth();
  const [filters, setFilters] = useState<Filters>({ search: '', type: undefined, categoryId: undefined });
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [creating, setCreating] = useState(false);

  // debounce the search box so we don't fire a request per keystroke
  const debouncedSearch = useDebounce(filters.search, 300);

  // useMemo here serves a real purpose — without it, every render of the
  // search input would create a new `params` object and React Query would
  // see a fresh queryKey (referential equality on the object inside the key)
  const params = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      type: filters.type,
      categoryId: filters.categoryId,
      limit: 50,
    }),
    [debouncedSearch, filters.type, filters.categoryId],
  );

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useTransactions(params);
  const deleteMut = useDeleteTransaction();

  const rows = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);

  const onDelete = useCallback(
    (tx: Transaction) => {
      // confirm() is fine for an internal-facing tool; a custom dialog
      // would be nicer for a consumer product
      if (window.confirm(`Delete this ${tx.type.toLowerCase()}?`)) {
        deleteMut.mutate(tx.id);
      }
    },
    [deleteMut],
  );

  const onLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Transactions</CardTitle>
          </div>
          <Button disabled={!canEdit} onClick={() => setCreating(true)} title={canEdit ? '' : 'Read-only access'}>
            <Plus className="mr-1.5 size-4" /> Add transaction
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <TransactionFilters value={filters} onChange={setFilters} />

          {isLoading ? (
            <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
              Loading…
            </div>
          ) : (
            <TransactionTable
              rows={rows}
              hasMore={!!hasNextPage}
              isFetchingMore={isFetchingNextPage}
              onLoadMore={onLoadMore}
              canEdit={canEdit}
              onEdit={(tx) => setEditing(tx)}
              onDelete={onDelete}
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={creating} onOpenChange={(o) => !o && setCreating(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add transaction</DialogTitle>
            <DialogDescription>Record an income or expense.</DialogDescription>
          </DialogHeader>
          {creating && <TransactionForm onClose={() => setCreating(false)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit transaction</DialogTitle>
          </DialogHeader>
          {editing && <TransactionForm initial={editing} onClose={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
