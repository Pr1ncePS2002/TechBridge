import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as categoriesService from '@/services/categories.service';
import { apiErrorMessage } from '@/services/api';
import type { CategoryInput } from '@/services/categories.service';

const QK = ['categories'] as const;

export const useCategories = () =>
  useQuery({
    queryKey: QK,
    queryFn: categoriesService.list,
    // categories rarely change; 5min keeps the dropdown snappy
    staleTime: 5 * 60_000,
  });

export const useCreateCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CategoryInput) => categoriesService.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK });
      toast.success('Category created');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });
};

export const useUpdateCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CategoryInput> }) =>
      categoriesService.update(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK });
      toast.success('Category updated');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });
};

export const useDeleteCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => categoriesService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK });
      toast.success('Category deleted');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });
};
