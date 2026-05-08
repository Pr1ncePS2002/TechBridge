import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as txService from '@/services/transactions.service';
import type { ListParams, TransactionInput } from '@/services/transactions.service';
import { apiErrorMessage } from '@/services/api';

// queryKey factory keeps params normalised so two screens with the same
// filters share a cache entry, and changing one filter doesn't refetch
// every other variant
const txKey = (params: ListParams) => ['transactions', params] as const;

export const useTransactions = (params: ListParams) =>
  useInfiniteQuery({
    queryKey: txKey(params),
    queryFn: ({ pageParam }) =>
      txService.list({ ...params, cursor: pageParam as string | undefined }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

const invalidate = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['transactions'], exact: false });
  // analytics on the dashboard depends on the same data
  qc.invalidateQueries({ queryKey: ['analytics'], exact: false });
};

export const useCreateTransaction = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TransactionInput) => txService.create(input),
    onSuccess: () => {
      invalidate(qc);
      toast.success('Transaction added');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });
};

export const useUpdateTransaction = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<TransactionInput> }) =>
      txService.update(id, input),
    onSuccess: () => {
      invalidate(qc);
      toast.success('Transaction updated');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });
};

export const useDeleteTransaction = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => txService.remove(id),
    onSuccess: () => {
      invalidate(qc);
      toast.success('Transaction deleted');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });
};
