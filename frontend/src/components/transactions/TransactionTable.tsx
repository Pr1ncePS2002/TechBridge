import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Transaction } from '@/types';

interface Props {
  rows: Transaction[];
  hasMore: boolean;
  isFetchingMore: boolean;
  onLoadMore: () => void;
  canEdit: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

const ROW_HEIGHT = 56; // matches the .h-14 row class

export function TransactionTable({
  rows,
  hasMore,
  isFetchingMore,
  onLoadMore,
  canEdit,
  onEdit,
  onDelete,
}: Props) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  });

  // infinite-scroll trigger: when the last virtual row is visible and
  // there's more on the server, fetch the next page
  const items = virtualizer.getVirtualItems();
  const lastIndex = items.length ? items[items.length - 1].index : -1;
  useEffect(() => {
    if (hasMore && !isFetchingMore && lastIndex >= rows.length - 1) {
      onLoadMore();
    }
  }, [hasMore, isFetchingMore, lastIndex, rows.length, onLoadMore]);

  const handleEdit = useCallback((tx: Transaction) => onEdit(tx), [onEdit]);
  const handleDelete = useCallback((tx: Transaction) => onDelete(tx), [onDelete]);

  // memoise the header colours so we don't allocate them per render
  const headerCols = useMemo(
    () => [
      { label: 'Date',     w: 'w-32' },
      { label: 'Category', w: 'w-40' },
      { label: 'Description' },
      { label: 'Amount',   w: 'w-32 text-right' },
      { label: '',         w: 'w-24' },
    ],
    [],
  );

  if (rows.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
        No transactions match the current filters.
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="overflow-hidden rounded-md border">
        <div className="grid grid-cols-[8rem_10rem_1fr_8rem_6rem] items-center bg-muted px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {headerCols.map((c) => (
            <div key={c.label} className={cn('px-2', c.w)}>
              {c.label}
            </div>
          ))}
        </div>

        <div ref={parentRef} className="relative max-h-[60vh] overflow-auto">
          <div style={{ height: virtualizer.getTotalSize() }} className="relative">
            {items.map((vi) => {
              const tx = rows[vi.index];
              return (
                <div
                  key={tx.id}
                  data-index={vi.index}
                  className="absolute inset-x-0 grid h-14 grid-cols-[8rem_10rem_1fr_8rem_6rem] items-center border-b px-3 text-sm hover:bg-muted/40"
                  style={{ transform: `translateY(${vi.start}px)` }}
                >
                  <div className="px-2 text-muted-foreground">{formatDate(tx.date)}</div>
                  <div className="flex items-center gap-2 px-2">
                    {tx.category.color && (
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ background: tx.category.color }}
                      />
                    )}
                    <span className="truncate">{tx.category.name}</span>
                  </div>
                  <div className="truncate px-2">{tx.description || <em className="text-muted-foreground">—</em>}</div>
                  <div
                    className={cn(
                      'px-2 text-right tabular-nums',
                      tx.type === 'INCOME' ? 'text-income' : 'text-expense',
                    )}
                  >
                    {tx.type === 'INCOME' ? '+' : '−'}
                    {formatCurrency(tx.amount, tx.currency)}
                  </div>
                  <div className="flex items-center justify-end gap-1 px-2">
                    {canEdit ? (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(tx)} aria-label="Edit">
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(tx)}
                          aria-label="Delete"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </>
                    ) : (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-xs text-muted-foreground">read-only</span>
                        </TooltipTrigger>
                        <TooltipContent>Your account can view but not edit</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {isFetchingMore && (
          <div className="border-t px-3 py-2 text-center text-xs text-muted-foreground">
            Loading more…
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
